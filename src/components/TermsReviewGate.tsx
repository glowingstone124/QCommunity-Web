import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import {
    clearQhubSession,
    redirectInvalidSession,
    SessionExpiredError,
} from '../utils/authSession.js'
import { useUiPreferences } from '../composables/useUiPreferences.ts'
import {
    getTermsAcceptanceKey,
    hasAcceptedTerms,
    loadTermsDocument,
    resolveAuthenticatedUsername,
    saveTermsAcceptance,
} from '../services/terms.ts'
import './TermsReviewGate.css'

export function TermsReviewGate() {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()
    const location = useLocation()

    const [isRequired, setIsRequired] = useState<boolean>(false)
    const [isChecking, setIsChecking] = useState<boolean>(false)
    const [isChecked, setIsChecked] = useState<boolean>(false)
    const [hasReadToEnd, setHasReadToEnd] = useState<boolean>(false)
    const [isSaving, setIsSaving] = useState<boolean>(false)
    const [termsHtml, setTermsHtml] = useState<string>('')
    const [termsVersion, setTermsVersion] = useState<string>('')
    const [username, setUsername] = useState<string>('')
    const [errorMessage, setErrorMessage] = useState<string>('')

    const dialogRef = useRef<HTMLDialogElement>(null)
    const termsContentRef = useRef<HTMLDivElement>(null)
    const lastIdentityRef = useRef<string>('')
    const checkSequenceRef = useRef<number>(0)
    const termsVersionRef = useRef<string>('')
    const errorMessageRef = useRef<string>('')
    const usernameRef = useRef<string>('')

    useEffect(() => {
        termsVersionRef.current = termsVersion
        errorMessageRef.current = errorMessage
        usernameRef.current = username
    }, [termsVersion, errorMessage, username])

    const updateReadState = useCallback(() => {
        const content = termsContentRef.current
        if (!content) return
        setHasReadToEnd(content.scrollTop + content.clientHeight >= content.scrollHeight - 8)
    }, [])

    const checkCurrentAgreement = useCallback(
        async (force = false) => {
            const token = localStorage.getItem('token') || ''
            const savedUsername = localStorage.getItem('username')?.trim() || ''
            const identity = token ? `${token}:${savedUsername}` : ''

            if (!token) {
                checkSequenceRef.current += 1
                lastIdentityRef.current = ''
                setIsChecking(false)
                setIsRequired(false)
                setUsername('')
                setTermsHtml('')
                setTermsVersion('')
                setErrorMessage('')
                return
            }

            if (
                !force &&
                identity === lastIdentityRef.current &&
                (termsVersionRef.current || errorMessageRef.current)
            ) {
                return
            }

            const identityChanged = identity !== lastIdentityRef.current
            if (identityChanged) {
                setIsRequired(false)
                setTermsHtml('')
                setTermsVersion('')
                setUsername('')
                setIsChecked(false)
                setHasReadToEnd(false)
            }
            lastIdentityRef.current = identity
            const sequence = ++checkSequenceRef.current
            setIsChecking(true)
            setErrorMessage('')

            try {
                // Authenticate session before loading or presenting terms.
                const accountName = await resolveAuthenticatedUsername(token)
                if (sequence !== checkSequenceRef.current || localStorage.getItem('token') !== token) {
                    return
                }
                lastIdentityRef.current = `${token}:${accountName}`
                setUsername(accountName)
                usernameRef.current = accountName

                const doc = await loadTermsDocument()
                if (sequence !== checkSequenceRef.current || localStorage.getItem('token') !== token) {
                    return
                }
                const versionChanged = doc.version !== termsVersionRef.current
                setTermsHtml(doc.html)
                setTermsVersion(doc.version)
                if (versionChanged) {
                    setIsChecked(false)
                    setHasReadToEnd(false)
                }
                const required = !hasAcceptedTerms(accountName, doc.version)
                setIsRequired(required)
                if (versionChanged && required) {
                    window.requestAnimationFrame(() => {
                        if (termsContentRef.current) {
                            termsContentRef.current.scrollTop = 0
                        }
                        updateReadState()
                    })
                }
            } catch (error) {
                if (sequence !== checkSequenceRef.current || localStorage.getItem('token') !== token) {
                    return
                }
                if (error instanceof SessionExpiredError) {
                    setIsRequired(false)
                    lastIdentityRef.current = ''
                    redirectInvalidSession(token)
                    return
                }
                console.error('Failed to check user notice acceptance:', error)
                setErrorMessage(t('termsPage.loadFailed'))
                setIsRequired(Boolean(usernameRef.current))
            } finally {
                if (sequence === checkSequenceRef.current) {
                    setIsChecking(false)
                }
            }
        },
        [t, updateReadState]
    )

    const acceptCurrentTerms = async () => {
        if (!isChecked || !hasReadToEnd || isSaving) return
        const token = localStorage.getItem('token')
        if (!token) {
            setIsRequired(false)
            return
        }
        setIsSaving(true)
        setErrorMessage('')
        const reviewedVersion = termsVersion
        const sequence = checkSequenceRef.current

        try {
            await resolveAuthenticatedUsername(token)
            if (sequence !== checkSequenceRef.current || localStorage.getItem('token') !== token) {
                return
            }
            const latestDocument = await loadTermsDocument()
            if (sequence !== checkSequenceRef.current || localStorage.getItem('token') !== token) {
                return
            }
            if (latestDocument.version !== reviewedVersion) {
                setTermsHtml(latestDocument.html)
                setTermsVersion(latestDocument.version)
                setIsChecked(false)
                setHasReadToEnd(false)
                setErrorMessage(t('termsPage.reviewUpdated'))
                window.requestAnimationFrame(() => {
                    if (termsContentRef.current) {
                        termsContentRef.current.scrollTop = 0
                    }
                    updateReadState()
                })
                return
            }
            if (!saveTermsAcceptance(username, reviewedVersion)) {
                setErrorMessage(t('termsPage.saveFailed'))
                return
            }
            setIsRequired(false)
        } catch (error) {
            if (sequence !== checkSequenceRef.current || localStorage.getItem('token') !== token) {
                return
            }
            if (error instanceof SessionExpiredError) {
                setIsRequired(false)
                redirectInvalidSession(token)
                return
            }
            console.error('Failed to refresh user notice before acceptance:', error)
            setErrorMessage(t('termsPage.loadFailed'))
        } finally {
            setIsSaving(false)
        }
    }

    const signOut = () => {
        clearQhubSession()
        setIsRequired(false)
        lastIdentityRef.current = ''
        window.location.assign('/login')
    }

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (isRequired && !dialog.open) {
            dialog.showModal()
            window.requestAnimationFrame(updateReadState)
        } else if (!isRequired && dialog.open) {
            dialog.close()
        }
    }, [isRequired, termsHtml, updateReadState])

    useEffect(() => {
        let cancelled = false
        void Promise.resolve().then(() => {
            if (!cancelled) {
                void checkCurrentAgreement(true)
            }
        })
        return () => {
            cancelled = true
        }
    }, [location.pathname, location.search, location.hash, checkCurrentAgreement])

    useEffect(() => {
        const handleStorageChange = (event: StorageEvent) => {
            if (
                !event.key ||
                event.key === 'token' ||
                event.key === 'username' ||
                event.key === getTermsAcceptanceKey(usernameRef.current)
            ) {
                void checkCurrentAgreement(true)
            }
        }
        const handleWindowFocus = () => {
            void checkCurrentAgreement(true)
        }

        window.addEventListener('storage', handleStorageChange)
        window.addEventListener('focus', handleWindowFocus)
        return () => {
            checkSequenceRef.current += 1
            window.removeEventListener('storage', handleStorageChange)
            window.removeEventListener('focus', handleWindowFocus)
        }
    }, [checkCurrentAgreement])

    if (!isRequired) {
        return null
    }

    return (
        <dialog
            ref={dialogRef}
            className="terms-review-dialog"
            aria-labelledby="terms-review-title"
            onCancel={(event) => event.preventDefault()}
        >
            <header className="terms-review-header">
                <h1 id="terms-review-title">{t('termsPage.reviewTitle')}</h1>
                <p>{t('termsPage.reviewDescription')}</p>
            </header>

            {isChecking && !termsHtml ? (
                <div className="terms-review-loading" aria-live="polite">
                    {t('termsPage.loading')}
                </div>
            ) : termsHtml ? (
                <div
                    ref={termsContentRef}
                    className="terms-review-content terms-document"
                    data-selectable=""
                    onScroll={updateReadState}
                    dangerouslySetInnerHTML={{ __html: termsHtml }}
                />
            ) : (
                <div className="terms-review-error" role="alert">
                    <p>{t('termsPage.loadFailed')}</p>
                    <button type="button" onClick={() => void checkCurrentAgreement(true)}>
                        {isModernUi ? <md-ripple /> : null}
                        <span>{t('termsPage.retry')}</span>
                    </button>
                </div>
            )}

            <footer className="terms-review-footer">
                {!hasReadToEnd && termsHtml ? (
                    <p className="terms-review-hint">{t('termsPage.readToEnd')}</p>
                ) : null}
                <label className="terms-review-checkbox">
                    <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={!hasReadToEnd || !termsVersion}
                        onChange={(event) => setIsChecked(event.target.checked)}
                    />
                    <span>{t('termsPage.agreementLabel')}</span>
                </label>
                {errorMessage && termsHtml ? (
                    <p className="terms-review-error-text" role="alert">
                        {errorMessage}
                    </p>
                ) : null}
                <div className="terms-review-actions">
                    <button type="button" className="terms-logout-button" onClick={signOut}>
                        {isModernUi ? <md-ripple /> : null}
                        <span>{t('termsPage.signOut')}</span>
                    </button>
                    <button
                        type="button"
                        className="terms-accept-button"
                        disabled={!isChecked || !username || !termsVersion || isSaving}
                        onClick={() => void acceptCurrentTerms()}
                    >
                        {isModernUi ? <md-ripple /> : null}
                        <span>{isSaving ? t('termsPage.saving') : t('termsPage.accept')}</span>
                    </button>
                </div>
            </footer>
        </dialog>
    )
}

export default TermsReviewGate
