import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import {
    getMinecraftRegistrationStatus,
    getRegistrationVerificationMethods,
    registerAccount,
    startMinecraftRegistration,
    startRegistrationQuiz,
    submitRegistrationQuiz,
} from '../services/registration.ts'
import { markOnboardingPromptPending } from './useOnboardingGuide.ts'
import { loadTermsDocument, saveTermsAcceptance } from '../services/terms.ts'

export interface RegistrationStepItem {
    id: number
    labelKey: string
}

export interface VerificationMethodOption {
    id: string
    available: boolean
    displayName?: string
    description?: string
    state?: string
    serverAddress?: string
    questionCount?: number
    passingScore?: number
    [key: string]: unknown
}

export interface QuizQuestion {
    text?: string
    question?: string
    options: string[]
    timeLimitSeconds?: number
    [key: string]: unknown
}

export interface QuizResult {
    passed: boolean
    score: number
    questionCount?: number
    passingScore?: number
    verificationToken?: string
    [key: string]: unknown
}

export const stepItems: RegistrationStepItem[] = [
    { id: 1, labelKey: 'register.stepUsername' },
    { id: 2, labelKey: 'register.stepQq' },
    { id: 3, labelKey: 'register.stepPassword' },
    { id: 4, labelKey: 'register.stepVerify' },
]

export function useRegistrationForm() {
    const [step, setStep] = useState<number>(1)
    const [username, setUsername] = useState<string>('')
    const [qq, setQq] = useState<string>('')
    const [password, setPassword] = useState<string>('')
    const [confirmPassword, setConfirmPassword] = useState<string>('')
    const [isDialogVisible, setIsDialogVisible] = useState<boolean>(false)
    const [message, setMessage] = useState<string>('')
    const [isLoading, setIsLoading] = useState<boolean>(false)
    const [verificationMethodsLoading, setVerificationMethodsLoading] = useState<boolean>(true)
    const [verificationMethods, setVerificationMethods] = useState<VerificationMethodOption[]>([])
    const [selectedVerificationMethod, setSelectedVerificationMethod] = useState<string>('')
    const [quizQuestionCount, setQuizQuestionCount] = useState<number | null>(null)
    const [quizPassingScore, setQuizPassingScore] = useState<number | null>(null)
    const [verificationToken, setVerificationToken] = useState<string>('')
    const [acceptedTerms, setAcceptedTerms] = useState<boolean>(false)
    const [termsLoading, setTermsLoading] = useState<boolean>(true)
    const [termsLoadError, setTermsLoadError] = useState<boolean>(false)
    const [termsVersion, setTermsVersion] = useState<string>('')

    // Quiz state
    const [quizSeq, setQuizSeq] = useState<number>(-1)
    const [isSubmittingQuiz, setIsSubmittingQuiz] = useState<boolean>(false)
    const [countdown, setCountdown] = useState<number>(0)
    const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([])
    const [quizResult, setQuizResult] = useState<QuizResult | null>(null)
    const quizSessionIdRef = useRef<string>('')
    const quizAnswersRef = useRef<number[]>([])
    const quizSeqRef = useRef<number>(-1)
    const quizQuestionsRef = useRef<QuizQuestion[]>([])
    const isSubmittingQuizRef = useRef<boolean>(false)
    const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

    // Minecraft verification state
    const [minecraftSessionId, setMinecraftSessionId] = useState<string>('')
    const [minecraftState, setMinecraftState] = useState<string>('')
    const [minecraftExpiresAt, setMinecraftExpiresAt] = useState<number>(0)
    const [minecraftPassed, setMinecraftPassed] = useState<boolean | null>(null)
    const minecraftSessionIdRef = useRef<string>('')
    const minecraftPollingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
    const minecraftStatusInFlightRef = useRef<boolean>(false)

    // Live field refs for timer callbacks
    const latestStateRef = useRef({
        username,
        qq,
        password,
        verificationToken,
        selectedVerificationMethod,
        acceptedTerms,
        termsVersion,
        isLoading,
    })

    useEffect(() => {
        latestStateRef.current = {
            username,
            qq,
            password,
            verificationToken,
            selectedVerificationMethod,
            acceptedTerms,
            termsVersion,
            isLoading,
        }
    }, [
        username,
        qq,
        password,
        verificationToken,
        selectedVerificationMethod,
        acceptedTerms,
        termsVersion,
        isLoading,
    ])

    const navigate = useNavigate()
    const { t, i18n } = useTranslation()
    const isDevMode = Boolean(import.meta.env.DEV)

    const clearCountdown = useCallback(() => {
        if (countdownTimerRef.current) {
            clearInterval(countdownTimerRef.current)
            countdownTimerRef.current = null
        }
    }, [])

    const clearMinecraftPolling = useCallback(() => {
        if (minecraftPollingTimerRef.current) {
            clearInterval(minecraftPollingTimerRef.current)
            minecraftPollingTimerRef.current = null
        }
    }, [])

    const submitFormWithToken = useCallback(
        async (overrideToken?: string) => {
            const snap = latestStateRef.current
            const activeToken = overrideToken ?? snap.verificationToken
            if (!activeToken || snap.isLoading) return
            if (!snap.acceptedTerms || !snap.termsVersion) {
                setMessage(t('register.termsMustAccept'))
                return
            }
            if (isDevMode) {
                setIsDialogVisible(true)
                return
            }
            setIsLoading(true)
            try {
                const latestTerms = await loadTermsDocument()
                if (latestTerms.version !== snap.termsVersion) {
                    setTermsVersion(latestTerms.version)
                    setAcceptedTerms(false)
                    setMessage(t('register.termsUpdated'))
                    return
                }
                const result = (await registerAccount(
                    snap.username,
                    Number(snap.qq),
                    snap.password,
                    activeToken,
                    snap.selectedVerificationMethod
                )) as { code?: number; message?: string }
                if (result.code === 0) {
                    saveTermsAcceptance(snap.username, snap.termsVersion)
                    markOnboardingPromptPending()
                    setIsDialogVisible(true)
                } else {
                    setMessage(result.message || t('register.registerFailed'))
                }
            } catch (error) {
                const err = error as Error
                setMessage(err.message)
            } finally {
                setIsLoading(false)
            }
        },
        [isDevMode, t]
    )

    const submitForm = useCallback(() => submitFormWithToken(), [submitFormWithToken])

    const finishQuiz = useCallback(async () => {
        clearCountdown()
        const questions = quizQuestionsRef.current
        quizSeqRef.current = questions.length
        setQuizSeq(questions.length)
        isSubmittingQuizRef.current = true
        setIsSubmittingQuiz(true)
        setMessage('')
        const snap = latestStateRef.current
        try {
            const result = (await submitRegistrationQuiz(
                quizSessionIdRef.current,
                snap.username,
                Number(snap.qq),
                quizAnswersRef.current
            )) as QuizResult
            setQuizResult(result)
            if (Number.isInteger(result.questionCount)) {
                setQuizQuestionCount(result.questionCount ?? null)
            }
            if (Number.isInteger(result.passingScore)) {
                setQuizPassingScore(result.passingScore ?? null)
            }
            if (result.passed && result.verificationToken) {
                const nextToken = result.verificationToken
                setVerificationToken(nextToken)
                latestStateRef.current.verificationToken = nextToken
                let secs = 5
                setCountdown(secs)
                countdownTimerRef.current = setInterval(() => {
                    secs -= 1
                    setCountdown(secs)
                    if (secs <= 0) {
                        clearCountdown()
                        void submitFormWithToken(nextToken)
                    }
                }, 1000)
            }
        } catch (error) {
            const err = error as Error
            setMessage(err.message)
        } finally {
            isSubmittingQuizRef.current = false
            setIsSubmittingQuiz(false)
        }
    }, [clearCountdown, submitFormWithToken])

    const startQuestionCountdownRef = useRef<
        (seqIndex: number, questions: QuizQuestion[]) => void
    >(() => {})

    const startQuestionCountdown = useCallback(
        (seqIndex: number, questions: QuizQuestion[]) => {
            clearCountdown()
            let secs = questions[seqIndex]?.timeLimitSeconds || 0
            setCountdown(secs)
            countdownTimerRef.current = setInterval(() => {
                secs -= 1
                setCountdown(secs)
                if (secs <= 0) {
                    if (isSubmittingQuizRef.current) return
                    const current = quizSeqRef.current
                    if (current + 1 < quizQuestionsRef.current.length) {
                        const nextSeq = current + 1
                        quizSeqRef.current = nextSeq
                        setQuizSeq(nextSeq)
                        startQuestionCountdownRef.current(nextSeq, quizQuestionsRef.current)
                    } else {
                        void finishQuiz()
                    }
                }
            }, 1000)
        },
        [clearCountdown, finishQuiz]
    )

    useEffect(() => {
        startQuestionCountdownRef.current = startQuestionCountdown
    }, [startQuestionCountdown])

    const advanceQuiz = useCallback(() => {
        if (isSubmittingQuizRef.current) return
        const current = quizSeqRef.current
        if (current + 1 < quizQuestionsRef.current.length) {
            const nextSeq = current + 1
            quizSeqRef.current = nextSeq
            setQuizSeq(nextSeq)
            startQuestionCountdown(nextSeq, quizQuestionsRef.current)
            return
        }
        void finishQuiz()
    }, [startQuestionCountdown, finishQuiz])

    const selectAnswer = useCallback(
        (optionIndex: number) => {
            const current = quizSeqRef.current
            if (current >= 0 && current < quizAnswersRef.current.length) {
                quizAnswersRef.current[current] = optionIndex
            }
            advanceQuiz()
        },
        [advanceQuiz]
    )

    const beginQuiz = useCallback(async () => {
        const snap = latestStateRef.current
        if (snap.selectedVerificationMethod !== 'quiz') return
        setIsLoading(true)
        try {
            const session = (await startRegistrationQuiz(snap.username, Number(snap.qq))) as {
                sessionId: string
                questions: QuizQuestion[]
                questionCount: number
                passingScore: number
            }
            if (!Array.isArray(session.questions) || session.questions.length === 0) {
                throw new Error(t('register.invalidQuiz'))
            }
            if (
                !Number.isInteger(session.questionCount) ||
                !Number.isInteger(session.passingScore)
            ) {
                throw new Error(t('register.invalidQuizConfig'))
            }
            if (session.questionCount !== session.questions.length) {
                throw new Error(t('register.quizCountMismatch'))
            }
            quizSessionIdRef.current = session.sessionId
            quizQuestionsRef.current = session.questions
            setQuizQuestions(session.questions)
            quizAnswersRef.current = Array(session.questions.length).fill(-1)
            setQuizQuestionCount(session.questionCount)
            setQuizPassingScore(session.passingScore)
            setQuizResult(null)
            setVerificationToken('')
            quizSeqRef.current = 0
            setQuizSeq(0)
            startQuestionCountdown(0, session.questions)
        } catch (error) {
            const err = error as Error & {
                code?: string
                field?: string
                data?: {
                    code?: string
                    field?: string
                    message?: string
                    activeSessions?: number
                    limit?: number
                    sessionTtlSeconds?: number
                }
            }
            const data = err.data || {}
            const code = err.code || data.code
            const baseMessage = data.message || err.message || t('register.quizSessionUnavailable')
            if (code === 'quiz_session_capacity_reached') {
                const details: string[] = []
                if (Number.isInteger(data.activeSessions) && Number.isInteger(data.limit)) {
                    details.push(
                        t('register.activeSessions', {
                            active: data.activeSessions,
                            limit: data.limit,
                        })
                    )
                }
                if (Number.isFinite(data.sessionTtlSeconds) && (data.sessionTtlSeconds ?? 0) > 0) {
                    const ttlMinutes = Math.ceil((data.sessionTtlSeconds ?? 0) / 60)
                    details.push(t('register.sessionTtl', { minutes: ttlMinutes }))
                }
                setMessage([baseMessage, ...details].join(' '))
            } else {
                setMessage(baseMessage)
            }
            const field = err.field || data.field
            if (field === 'name') setStep(1)
            if (field === 'uid') setStep(2)
        } finally {
            setIsLoading(false)
        }
    }, [startQuestionCountdown, t])

    const syncMinecraftStatus = useCallback(async () => {
        const sessionId = minecraftSessionIdRef.current
        if (!sessionId || minecraftStatusInFlightRef.current) return
        minecraftStatusInFlightRef.current = true
        const snap = latestStateRef.current
        try {
            const result = (await getMinecraftRegistrationStatus(
                sessionId,
                snap.username,
                Number(snap.qq)
            )) as {
                state?: string
                expiresAt?: number
                passed?: boolean
                verificationToken?: string
            }
            if (result.state) setMinecraftState(result.state)
            if (result.expiresAt) setMinecraftExpiresAt(Number(result.expiresAt))
            if (result.state !== 'completed') return

            clearMinecraftPolling()
            const passed = result.passed === true
            setMinecraftPassed(passed)
            if (!passed || !result.verificationToken) {
                setMessage(t('register.minecraftFailed'))
                minecraftSessionIdRef.current = ''
                setMinecraftSessionId('')
                return
            }
            setVerificationToken(result.verificationToken)
            latestStateRef.current.verificationToken = result.verificationToken
            await submitFormWithToken(result.verificationToken)
        } catch (error) {
            const err = error as Error & { status?: number }
            if (err.status === 410) {
                clearMinecraftPolling()
                minecraftSessionIdRef.current = ''
                setMinecraftSessionId('')
                setMinecraftState('')
            }
            setMessage(err.message)
        } finally {
            minecraftStatusInFlightRef.current = false
        }
    }, [clearMinecraftPolling, submitFormWithToken, t])

    const beginMinecraftTest = useCallback(async () => {
        if (minecraftSessionIdRef.current || latestStateRef.current.isLoading) return
        setIsLoading(true)
        setMessage('')
        setVerificationToken('')
        const snap = latestStateRef.current
        try {
            const session = (await startMinecraftRegistration(
                snap.username,
                Number(snap.qq)
            )) as {
                sessionId?: string
                state?: string
                expiresAt?: number
            }
            if (!session.sessionId || session.state !== 'pending') {
                throw new Error(t('register.invalidMinecraftSession'))
            }
            minecraftSessionIdRef.current = session.sessionId
            setMinecraftSessionId(session.sessionId)
            setMinecraftState(session.state)
            setMinecraftExpiresAt(Number(session.expiresAt || 0))
            setMinecraftPassed(null)
            clearMinecraftPolling()
            minecraftPollingTimerRef.current = setInterval(() => void syncMinecraftStatus(), 2000)
        } catch (error) {
            const err = error as Error
            setMessage(err.message)
            minecraftSessionIdRef.current = ''
            setMinecraftSessionId('')
            setMinecraftState('')
        } finally {
            setIsLoading(false)
        }
    }, [clearMinecraftPolling, syncMinecraftStatus, t])

    const currentStepTitle = useMemo(() => {
        if (step === 1) return t('register.stepUsernameTitle')
        if (step === 2) return t('register.stepQqTitle')
        if (step === 3) return t('register.stepPasswordTitle')
        return t('register.stepVerifyTitle')
    }, [step, t])

    const currentStepDescription = useMemo(() => {
        if (step === 1) return t('register.stepUsernameDescription')
        if (step === 2) return t('register.stepQqDescription')
        if (step === 3) return t('register.stepPasswordDescription')
        return t('register.stepVerifyDescription')
    }, [step, t])

    const selectedMinecraftMethod = useMemo(
        () => verificationMethods.find((method) => method.id === 'minecraft'),
        [verificationMethods]
    )

    const minecraftServerAddress = selectedMinecraftMethod?.serverAddress || 'qoriginal.vip'

    const minecraftStateLabel = useMemo(() => {
        if (minecraftState === 'pending') return t('register.statePending')
        if (minecraftState === 'claimed') return t('register.stateClaimed')
        if (minecraftState === 'completed' && minecraftPassed) {
            return t('register.statePassed')
        }
        if (minecraftState === 'completed') return t('register.stateFailed')
        return t('register.stateCreating')
    }, [minecraftState, minecraftPassed, t])

    const minecraftExpiryText = useMemo(() => {
        if (!minecraftExpiresAt) return ''
        return new Date(minecraftExpiresAt).toLocaleTimeString(
            i18n.language === 'zh' ? 'zh-CN' : 'en-US',
            { hour: '2-digit', minute: '2-digit', second: '2-digit' }
        )
    }, [minecraftExpiresAt, i18n.language])

    const primaryActionLabel = useMemo(() => {
        if (step <= 3) return isDevMode ? t('register.nextDev') : t('register.next')
        if (verificationToken) {
            return isLoading ? t('register.registering') : t('register.completeRegistration')
        }
        if (selectedVerificationMethod === 'minecraft') {
            if (minecraftSessionId) return t('register.waitMinecraft')
            return isLoading ? t('register.creatingMinecraft') : t('register.createMinecraft')
        }
        return isLoading ? t('register.creatingQuiz') : t('register.joinQuiz')
    }, [step, isDevMode, verificationToken, isLoading, selectedVerificationMethod, minecraftSessionId, t])

    const canStartVerification = useMemo(() => {
        if (step < 4) return true
        if (termsLoading || termsLoadError || !termsVersion || !acceptedTerms) return false
        if (verificationToken) return true
        if (verificationMethodsLoading) return false
        const selected = verificationMethods.find(
            (method) => method.id === selectedVerificationMethod
        )
        if (!selected?.available) return false
        if (selected.id === 'minecraft') return !minecraftSessionId
        return (
            selected.id !== 'quiz' ||
            (Number.isInteger(quizQuestionCount) && Number.isInteger(quizPassingScore))
        )
    }, [
        step,
        termsLoading,
        termsLoadError,
        termsVersion,
        acceptedTerms,
        verificationToken,
        verificationMethodsLoading,
        verificationMethods,
        selectedVerificationMethod,
        minecraftSessionId,
        quizQuestionCount,
        quizPassingScore,
    ])

    const validateQQ = useCallback((): boolean => {
        const cleaned = qq.replace(/\D/g, '')
        setQq(cleaned)
        return /^\d{5,12}$/.test(cleaned)
    }, [qq])

    const validateMinecraftUsername = useCallback(
        (): boolean => /^[A-Za-z0-9_]{3,16}$/.test(username),
        [username]
    )

    const validateUsernameAvailable = useCallback(async (): Promise<boolean> => {
        const url = `https://api.qoriginal.vip/qo/download/registry?name=${encodeURIComponent(username)}`
        const res = await fetch(url)
            .then((response) => response.json())
            .catch(() => null)
        return res?.code === 0
    }, [username])

    const loadVerificationMethods = useCallback(async () => {
        setVerificationMethodsLoading(true)
        try {
            const catalog = (await getRegistrationVerificationMethods()) as {
                methods?: VerificationMethodOption[]
                defaultMethod?: string
            }
            const methods = Array.isArray(catalog.methods) ? catalog.methods : []
            setVerificationMethods(methods)
            const quizMethod = methods.find((method) => method.id === 'quiz')
            setQuizQuestionCount(
                Number.isInteger(quizMethod?.questionCount)
                    ? (quizMethod?.questionCount ?? null)
                    : null
            )
            setQuizPassingScore(
                Number.isInteger(quizMethod?.passingScore)
                    ? (quizMethod?.passingScore ?? null)
                    : null
            )
            const requestedDefault = methods.find(
                (method) => method.id === catalog.defaultMethod && method.available
            )
            const nextMethod =
                requestedDefault?.id || methods.find((method) => method.available)?.id || ''
            setSelectedVerificationMethod(nextMethod)
            if (!nextMethod) {
                setMessage(t('register.noVerificationMethod'))
            }
        } catch (error) {
            const err = error as Error
            setVerificationMethods([])
            setSelectedVerificationMethod('')
            setQuizQuestionCount(null)
            setQuizPassingScore(null)
            setMessage(err.message)
        } finally {
            setVerificationMethodsLoading(false)
        }
    }, [t])

    const loadRegistrationTerms = useCallback(async () => {
        setTermsLoading(true)
        setTermsLoadError(false)
        try {
            const doc = await loadTermsDocument()
            setTermsVersion(doc.version)
        } catch (error) {
            console.error('Failed to load registration user notice:', error)
            setTermsVersion('')
            setTermsLoadError(true)
        } finally {
            setTermsLoading(false)
        }
    }, [])

    const handleNext = useCallback(async () => {
        setMessage('')
        if (step === 1) {
            if (!isDevMode && !validateMinecraftUsername()) {
                setMessage(t('register.invalidUsername'))
                return
            }
            if (!isDevMode && (await validateUsernameAvailable())) {
                setMessage(t('register.usernameTaken'))
                return
            }
            setStep(2)
        } else if (step === 2) {
            if (!isDevMode && !validateQQ()) {
                setMessage(t('register.invalidQq'))
                return
            }
            setStep(3)
        } else if (step === 3) {
            if (!isDevMode && password.length < 8) {
                setMessage(t('register.shortPassword'))
                return
            }
            if (!isDevMode && password !== confirmPassword) {
                setMessage(t('register.passwordMismatch'))
                return
            }
            setStep(4)
        } else if (step === 4) {
            if (!acceptedTerms || !termsVersion) {
                setMessage(t('register.termsMustAccept'))
                return
            }
            if (verificationToken) {
                await submitForm()
                return
            }
            if (selectedVerificationMethod === 'minecraft') {
                await beginMinecraftTest()
            } else {
                await beginQuiz()
            }
        }
    }, [
        step,
        isDevMode,
        validateMinecraftUsername,
        validateUsernameAvailable,
        validateQQ,
        password,
        confirmPassword,
        acceptedTerms,
        termsVersion,
        verificationToken,
        submitForm,
        selectedVerificationMethod,
        beginMinecraftTest,
        beginQuiz,
        t,
    ])

    const closeDialog = useCallback(() => {
        setIsDialogVisible(false)
        navigate('/')
    }, [navigate])

    useEffect(() => {
        let cancelled = false
        void Promise.resolve().then(() => {
            if (cancelled) return
            void loadVerificationMethods()
            void loadRegistrationTerms()
        })
        return () => {
            cancelled = true
            clearCountdown()
            clearMinecraftPolling()
        }
    }, [loadVerificationMethods, loadRegistrationTerms, clearCountdown, clearMinecraftPolling])

    return {
        step,
        setStep,
        username,
        setUsername,
        qq,
        setQq,
        password,
        setPassword,
        confirmPassword,
        setConfirmPassword,
        isDialogVisible,
        message,
        isLoading,
        isSubmittingQuiz,
        countdown,
        verificationMethodsLoading,
        verificationMethods,
        selectedVerificationMethod,
        setSelectedVerificationMethod,
        quizSeq,
        quizQuestions,
        quizResult,
        quizQuestionCount,
        quizPassingScore,
        minecraftSessionId,
        minecraftStateLabel,
        minecraftExpiryText,
        minecraftServerAddress,
        primaryActionLabel,
        canStartVerification,
        verificationToken,
        acceptedTerms,
        setAcceptedTerms,
        termsLoading,
        termsLoadError,
        termsVersion,
        reloadTerms: loadRegistrationTerms,
        isDevMode,
        stepItems,
        currentStepTitle,
        currentStepDescription,
        validateQQ,
        handleNext,
        switchPage: advanceQuiz,
        selectAnswer,
        closeDialog,
    }
}
