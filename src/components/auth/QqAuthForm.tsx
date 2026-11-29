import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import './QqAuthForm.css'

interface QqLoginChallenge {
    request_id: string
    code: string
    expires_in: number
}

export interface QqAuthFormProps {
    onAuthorized: (token: string) => Promise<void>
}

export function QqAuthForm({ onAuthorized }: QqAuthFormProps) {
    const { t } = useTranslation()
    const qqInputId = useId()
    const apiBase: string = import.meta.env.VITE_API_BASE_URL || 'https://api.qoriginal.vip'

    const [qq, setQq] = useState<string>('')
    const [challenge, setChallenge] = useState<QqLoginChallenge | null>(null)
    const [authorizedToken, setAuthorizedToken] = useState<string>('')
    const [errorMessage, setErrorMessage] = useState<string>('')
    const [busy, setBusy] = useState<boolean>(false)

    const timerRef = useRef<number | undefined>(undefined)
    const generationRef = useRef<number>(0)
    const expiresAtRef = useRef<number>(0)
    const controllerRef = useRef<AbortController>(new AbortController())

    const reset = useCallback(() => {
        generationRef.current += 1
        if (timerRef.current !== undefined) {
            window.clearTimeout(timerRef.current)
            timerRef.current = undefined
        }
        controllerRef.current.abort()
        controllerRef.current = new AbortController()
        setChallenge(null)
        setAuthorizedToken('')
        setErrorMessage('')
    }, [])

    useEffect(() => {
        return () => {
            generationRef.current += 1
            if (timerRef.current !== undefined) {
                window.clearTimeout(timerRef.current)
            }
            controllerRef.current.abort()
        }
    }, [])

    const finish = useCallback(
        async (tokenToUse: string) => {
            setBusy(true)
            try {
                await onAuthorized(tokenToUse)
            } catch {
                setErrorMessage(t('casAuth.qqGrantFailed'))
            } finally {
                setBusy(false)
            }
        },
        [onAuthorized, t]
    )

    const pollRef = useRef<(run: number, requestId: string) => Promise<void>>(async () => {})

    const poll = useCallback(
        async (run: number, requestId: string) => {
            if (run !== generationRef.current) return
            if (Date.now() >= expiresAtRef.current) {
                setChallenge(null)
                setErrorMessage(t('casAuth.qqExpired'))
                return
            }
            try {
                const response = await fetch(
                    `${apiBase}/qo/game/qq-login/${encodeURIComponent(requestId)}`,
                    { signal: controllerRef.current.signal }
                )
                if (run !== generationRef.current) return
                if (response.status === 404 || response.status === 410) {
                    setChallenge(null)
                    setErrorMessage(t('casAuth.qqExpired'))
                    return
                }
                if (!response.ok) throw new Error('QQ poll failed')
                const data = (await response.json()) as { status?: string; token?: string }
                if (run !== generationRef.current) return
                if (data.status === 'authorized' && typeof data.token === 'string' && data.token.trim()) {
                    setAuthorizedToken(data.token)
                    await finish(data.token)
                    return
                }
                setErrorMessage('')
            } catch (error: unknown) {
                const err = error as { name?: string } | null
                if (run !== generationRef.current || err?.name === 'AbortError') return
                setErrorMessage(t('loginPage.err_network'))
            }
            timerRef.current = window.setTimeout(() => {
                void pollRef.current(run, requestId)
            }, 3000)
        },
        [apiBase, finish, t]
    )

    useEffect(() => {
        pollRef.current = poll
    }, [poll])

    async function handleStart(event: FormEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault()
        if (busy || !/^\d{5,12}$/.test(qq.trim())) return
        reset()
        const run = generationRef.current
        setBusy(true)
        try {
            const response = await fetch(`${apiBase}/qo/game/qq-login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ qq: qq.trim() }),
                signal: controllerRef.current.signal,
            })
            const data = (await response.json()) as Partial<QqLoginChallenge>
            if (run !== generationRef.current) return
            if (
                !response.ok ||
                !data.request_id ||
                !data.code ||
                !/^[A-Z0-9]{8}$/.test(data.code) ||
                !(typeof data.expires_in === 'number' && data.expires_in > 0)
            ) {
                throw new Error('Invalid QQ login challenge response')
            }
            const nextChallenge: QqLoginChallenge = {
                request_id: data.request_id,
                code: data.code,
                expires_in: data.expires_in,
            }
            setChallenge(nextChallenge)
            expiresAtRef.current = Date.now() + Math.min(nextChallenge.expires_in, 900) * 1000
            timerRef.current = window.setTimeout(() => {
                void poll(run, nextChallenge.request_id)
            }, 1000)
        } catch (error: unknown) {
            const err = error as { name?: string } | null
            if (err?.name !== 'AbortError') {
                setErrorMessage(t('loginPage.err_network'))
            }
        } finally {
            setBusy(false)
        }
    }

    return (
        <form className="qq-auth" onSubmit={handleStart}>
            <label htmlFor={qqInputId}>
                {t('casAuth.qqLabel')}
                <input
                    id={qqInputId}
                    value={qq}
                    onChange={event => setQq(event.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                    pattern="[0-9]{5,12}"
                    required
                    disabled={busy || Boolean(challenge)}
                />
            </label>
            {challenge && (
                <div className="qq-challenge" aria-live="polite">
                    <p>{t('casAuth.qqInstruction')}</p>
                    <code>.auth {challenge.code}</code>
                    <p>{t('casAuth.qqWaiting')}</p>
                </div>
            )}
            {errorMessage && <UiStatePanel state="error" compact role="alert" message={errorMessage} />}
            {authorizedToken ? (
                <UiButton type="button" variant="filled" fullWidth disabled={busy} onClick={() => void finish(authorizedToken)}>
                    {t('loginPage.cas_link')}
                </UiButton>
            ) : !challenge ? (
                <UiButton type="submit" variant="filled" fullWidth disabled={busy}>
                    {t('casAuth.qqStart')}
                </UiButton>
            ) : (
                <UiButton type="button" variant="tonal" fullWidth disabled={busy} onClick={reset}>
                    {t('casAuth.qqRestart')}
                </UiButton>
            )}
        </form>
    )
}

export default QqAuthForm
