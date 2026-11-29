import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
    LocalStorageTokenStorage,
    QoAuthClient,
    extractTicketFromUrl,
    stripTicketFromUrl,
} from '@quantumoriginal/login-sdk'
import i18n from '@/i18n.ts'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { consumeQhubCallback, prepareQhubCallback } from '@/utils/casCallback.js'
import { postLoginRedirect } from '@/utils/loginRedirect.js'
import './CasLoginPage.css'

const API_BASE_URL: string =
    (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'https://api.qoriginal.vip'
const CAS_PORTAL_URL: string =
    (import.meta.env.VITE_CAS_PORTAL_URL as string | undefined) || 'https://qoriginal.vip/cas'

const auth = new QoAuthClient({
    apiBaseUrl: API_BASE_URL,
    authPortalUrl: CAS_PORTAL_URL,
    clientId: 'qcommunity',
    storage: new LocalStorageTokenStorage(''),
})

export function CasLoginPage() {
    const [searchParams] = useSearchParams()
    const navigate = useNavigate()
    const { t } = useTranslation()
    const [errorMessage, setErrorMessage] = useState<string>('')

    const redirectParam = searchParams.get('redirect')

    const redirectAfterLogin = useCallback(
        (username: string): void => {
            localStorage.setItem('username', username)
            localStorage.setItem('qhub.auth.method', 'cas')
            const redirect = postLoginRedirect(redirectParam)
            navigate(redirect, { replace: true })
        },
        [navigate, redirectParam]
    )

    const callbackServiceUrl = useCallback((): string => {
        return prepareQhubCallback(window.location.origin, postLoginRedirect(redirectParam))
    }, [redirectParam])

    const startLogin = useCallback((): void => {
        setErrorMessage('')
        try {
            auth.redirectToLogin(callbackServiceUrl())
        } catch (error) {
            const err = error as Error
            setErrorMessage(err.message || t('loginPage.err_network'))
        }
    }, [callbackServiceUrl, t])

    useEffect(() => {
        let active = true

        async function refreshSavedToken() {
            try {
                const user = await auth.refreshSession()
                localStorage.setItem('username', user.user)
                return user
            } catch (error) {
                const err = error as Error & { code?: string }
                if (err.code === 'INVALID_TOKEN' || err.code === 'ACCOUNT_FROZEN') {
                    await auth.logout()
                    localStorage.removeItem('username')
                    return null
                }
                throw error
            }
        }

        async function runCallbackOrSso(): Promise<void> {
            try {
                const callbackUrl = window.location.href
                const parsedUrl = new URL(callbackUrl)

                if (parsedUrl.searchParams.has('ticket')) {
                    const ticket = extractTicketFromUrl(callbackUrl)
                    window.history.replaceState(
                        window.history.state,
                        '',
                        stripTicketFromUrl(callbackUrl)
                    )
                    if (!consumeQhubCallback(callbackUrl)) {
                        throw new Error(i18n.t('casAuth.callbackMismatch'))
                    }
                    await auth.logout()
                    localStorage.removeItem('username')
                    localStorage.removeItem('qhub.auth.method')
                    const callbackUser = await auth.validateTicket(ticket || '', callbackUrl)
                    if (active) redirectAfterLogin(callbackUser.user)
                    return
                }

                if (
                    localStorage.getItem('qhub.auth.method') === 'cas' &&
                    (await auth.getToken())
                ) {
                    const savedSession = await refreshSavedToken()
                    if (!active) return
                    if (savedSession) {
                        redirectAfterLogin(savedSession.user)
                        return
                    }
                }

                if (active) auth.redirectToLogin(callbackServiceUrl())
            } catch (error) {
                if (!active) return
                const err = error as Error
                setErrorMessage(err.message || i18n.t('loginPage.err_network'))
            }
        }

        // Wait until the effect survives Strict Mode's setup and cleanup cycle
        // before consuming a one-time ticket or refreshing the session.
        queueMicrotask(() => {
            if (active) void runCallbackOrSso()
        })

        return () => {
            active = false
        }
    }, [callbackServiceUrl, redirectAfterLogin])

    return (
        <section className="cas-login">
            {errorMessage ? (
                <UiStatePanel
                    state="error"
                    title={t('loginPage.sso_authorizing')}
                    message={errorMessage}
                    actionLabel={t('loginPage.cas_link')}
                    onAction={startLogin}
                />
            ) : (
                <UiStatePanel state="loading" title={t('loginPage.sso_authorizing')} />
            )}
        </section>
    )
}

export default CasLoginPage
