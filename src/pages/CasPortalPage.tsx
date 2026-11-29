import { useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import LoginShaderBackground from '@/components/auth/LoginShaderBackground.tsx'
import QqAuthForm from '@/components/auth/QqAuthForm.tsx'
import CasLoginPage from '@/pages/CasLoginPage.tsx'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { useCasPortal } from '@/composables/useCasPortal.ts'
import './CasPortalPage.css'

export function CasPortalPage() {
    const location = useLocation()
    const { t } = useTranslation()

    const { isCallback, qqMode } = useMemo(() => {
        const params = new URLSearchParams(location.search)
        return {
            isCallback: params.has('ticket'),
            qqMode: params.get('method') === 'qq',
        }
    }, [location.search])

    const [username, setUsername] = useState<string>('')
    const [password, setPassword] = useState<string>('')

    const { targetService, ssoServiceDisplay, errorMessage, loading, completeLogin, login } = useCasPortal({
        username,
        password,
        setPassword,
        isCallback,
        qqMode,
    })

    if (isCallback) {
        return <CasLoginPage />
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault()
        void login()
    }

    return (
        <div className="login-wrapper">
            <LoginShaderBackground />
            <section className="login-copy">
                <h1>Quantum Original</h1>
                <p>{t('auth.loginCopy')}</p>
            </section>

            <section className="login-container" aria-label={t('auth.loginForm')}>
                <header className="header">
                    <h2>{t('loginPage.welcome_back')}</h2>
                    <p>{t('loginPage.login')}</p>
                </header>

                {targetService && (
                    <div className="sso-service-badge">
                        <div className="sso-badge-header">
                            <svg className="sso-badge-icon" viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M12,17A2,2 0 0,0 14,15C14,13.89 13.1,13 12,13A2,2 0 0,0 10,15A2,2 0 0,0 12,17M18,8A2,2 0 0,1 20,10V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V10C4,8.89 4.89,8 6,8H7V6A5,5 0 0,1 12,1A5,5 0 0,1 17,6V8H18M12,3A3,3 0 0,0 9,6V8H15V6A3,3 0 0,0 12,3Z" />
                            </svg>
                            <span>{t('loginPage.sso_target')}</span>
                        </div>
                        <div className="sso-badge-url">{ssoServiceDisplay}</div>
                    </div>
                )}

                {qqMode ? (
                    <>
                        <QqAuthForm onAuthorized={completeLogin} />
                        {errorMessage && <UiStatePanel state="error" compact role="alert" message={errorMessage} />}
                    </>
                ) : (
                    <form onSubmit={handleSubmit}>
                        <div className="input-group">
                            <svg className="input-icon" viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M12,4A4,4 0 0,1 16,8A4,4 0 0,1 12,12A4,4 0 0,1 8,8A4,4 0 0,1 12,4M12,14C16.42,14 20,15.79 20,18V20H4V18C4,15.79 7.58,14 12,14Z" />
                            </svg>
                            <input
                                value={username}
                                onChange={event => setUsername(event.target.value)}
                                type="text"
                                aria-label={t('auth.usernamePlaceholder')}
                                placeholder={t('auth.usernamePlaceholder')}
                                autoComplete="username"
                                autoCorrect="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                required
                            />
                        </div>

                        <div className="input-group">
                            <svg className="input-icon" viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M12,17C10.89,17 10,16.1 10,15C10,13.89 10.89,13 12,13C13.1,13 14,13.9 14,15C14,16.1 13.1,17 12,17M18,20V10H6V20H18M18,8A2,2 0 0,1 20,10V20A2,2 0 0,1 18,22H6C4.89,22 4,21.1 4,20V10C4,8.89 4.89,8 6,8H7V6A5,5 0 0,1 12,1A5,5 0 0,1 17,6V8H18M12,3A3,3 0 0,0 9,6V8H15V6A3,3 0 0,0 12,3Z" />
                            </svg>
                            <input
                                value={password}
                                onChange={event => setPassword(event.target.value)}
                                type="password"
                                aria-label={t('auth.passwordPlaceholder')}
                                placeholder={t('auth.passwordPlaceholder')}
                                autoComplete="current-password"
                                required
                            />
                        </div>

                        <UiButton type="submit" variant="filled" fullWidth loading={loading} disabled={loading}>
                            {t('loginPage.now_login')}
                        </UiButton>

                        {errorMessage && <UiStatePanel state="error" compact role="alert" message={errorMessage} />}

                        <p className="register-hint">
                            {t('auth.noAccount')}
                            <Link to="/register">{t('auth.goRegister')}</Link>
                        </p>
                    </form>
                )}
            </section>
        </div>
    )
}

export default CasPortalPage
