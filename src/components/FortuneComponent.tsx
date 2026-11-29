import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import './FortuneComponent.css'

interface FortuneCategory {
    amount: number
    comment: string
}

interface FortunePayload {
    love?: FortuneCategory
    career?: FortuneCategory
    wealth?: FortuneCategory
}

interface FortuneItem {
    key: 'love' | 'career' | 'wealth'
    label: string
    data: FortuneCategory
}

function getProgressColor(amount: number): string {
    if (amount >= 80) return 'var(--success)'
    if (amount >= 50) return 'var(--warning)'
    return 'var(--error)'
}

export function FortuneComponent() {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()
    const [loginStat, setLoginStat] = useState<boolean>(false)
    const [hintMessage, setHintMessage] = useState<string>('')
    const [fortuneData, setFortuneData] = useState<FortunePayload | null>(null)
    const [isLoading, setIsLoading] = useState<boolean>(false)
    const [isCheckingLogin, setIsCheckingLogin] = useState<boolean>(true)
    const [errorMessage, setErrorMessage] = useState<string>('')
    const mountedRef = useRef<boolean>(true)

    const fortuneItems = useMemo<FortuneItem[]>(() => {
        if (!fortuneData) return []
        const raw: Array<{ key: 'love' | 'career' | 'wealth'; label: string; data?: FortuneCategory }> = [
            { key: 'love', label: t('fortunePage.love'), data: fortuneData.love },
            { key: 'career', label: t('fortunePage.career'), data: fortuneData.career },
            { key: 'wealth', label: t('fortunePage.wealth'), data: fortuneData.wealth },
        ]
        return raw.filter(
            (item): item is FortuneItem => Boolean(item.data && typeof item.data === 'object')
        )
    }, [fortuneData, t])

    const fetchFortune = useCallback(async () => {
        setIsLoading(true)
        setErrorMessage('')
        try {
            const response = await fetch('https://api.qoriginal.vip/qo/authorization/fortune', {
                headers: { token: localStorage.getItem('token') || '' },
            })
            const payload = (await response.json()) as FortunePayload | null
            if (!payload || !payload.love || !payload.career || !payload.wealth) {
                throw new Error('Invalid fortune payload')
            }
            if (mountedRef.current) {
                setFortuneData(payload)
            }
        } catch {
            if (mountedRef.current) {
                setErrorMessage(t('fortunePage.loadFailed'))
            }
        } finally {
            if (mountedRef.current) {
                setIsLoading(false)
            }
        }
    }, [t])

    useEffect(() => {
        mountedRef.current = true
        const validateAndLoad = async () => {
            setIsCheckingLogin(true)
            setErrorMessage('')
            const token = localStorage.getItem('token')
            if (!token) {
                if (mountedRef.current) {
                    setHintMessage(t('fortunePage.loginPrompt'))
                    setLoginStat(false)
                    setIsCheckingLogin(false)
                }
                return
            }

            let authenticated = false
            try {
                const response = await fetch('https://api.qoriginal.vip/qo/authorization/account', {
                    headers: { token },
                })
                const data = (await response.json()) as { error?: number }
                if (!mountedRef.current) return

                if (data.error === 1 || data.error === 3) {
                    setHintMessage(t('fortunePage.loginPrompt'))
                    setLoginStat(false)
                } else {
                    setLoginStat(true)
                    authenticated = true
                }
            } catch {
                if (mountedRef.current) {
                    setErrorMessage(t('accountPage.connectFailed'))
                }
            } finally {
                if (mountedRef.current) {
                    setIsCheckingLogin(false)
                }
            }

            if (authenticated && mountedRef.current) {
                void fetchFortune()
            }
        }

        void validateAndLoad()
        return () => {
            mountedRef.current = false
        }
    }, [fetchFortune, t])

    return (
        <section className="fortune-panel">
            <div className="fortune-toolbar">
                <div className="fortune-toolbar__copy">
                    <h2>{t('fortunePage.title')}</h2>
                    <p>{t('fortunePage.description')}</p>
                </div>
                {loginStat ? (
                    <UiButton
                        variant="tonal"
                        icon="refresh"
                        loading={isLoading}
                        disabled={isLoading}
                        onClick={() => void fetchFortune()}
                    >
                        {isLoading ? t('common.refreshing') : t('fortunePage.refresh')}
                    </UiButton>
                ) : null}
            </div>

            {isCheckingLogin ? (
                <UiStatePanel state="loading" message={t('fortunePage.checkingLogin')} />
            ) : !loginStat ? (
                <UiStatePanel
                    state="info"
                    icon="lock"
                    title={t('fortunePage.needLogin')}
                    message={hintMessage}
                    actionLabel={t('fortunePage.loginNow')}
                    actionTo="/login"
                />
            ) : errorMessage ? (
                <UiStatePanel
                    state="error"
                    title={errorMessage}
                    actionLabel={t('fortunePage.refresh')}
                    onAction={() => void fetchFortune()}
                />
            ) : isLoading ? (
                <UiStatePanel state="loading" message={t('fortunePage.loading')} />
            ) : fortuneData ? (
                <div className="fortune-content">
                    {fortuneItems.map((item) => {
                        const progressStyle = {
                            '--md-linear-progress-active-indicator-color': getProgressColor(
                                item.data.amount
                            ),
                        } as CSSProperties
                        return (
                            <article key={item.key} className="category-card">
                                <div className="category-header">
                                    <div>
                                        <h3>{t('fortunePage.fortune', { label: item.label })}</h3>
                                        <span>{item.data.amount}%</span>
                                    </div>
                                </div>
                                {isModernUi ? (
                                    <md-linear-progress
                                        className="m3-fortune-progress"
                                        value={Math.max(
                                            0,
                                            Math.min(1, Number(item.data.amount || 0) / 100)
                                        )}
                                        style={progressStyle}
                                        aria-label={`${t('fortunePage.fortune', { label: item.label })}: ${item.data.amount}%`}
                                    />
                                ) : (
                                    <div className="progress-bar">
                                        <div
                                            className="progress-fill"
                                            style={{
                                                width: `${item.data.amount}%`,
                                                backgroundColor: getProgressColor(item.data.amount),
                                            }}
                                        />
                                    </div>
                                )}
                                <p className="comment">{item.data.comment}</p>
                            </article>
                        )
                    })}
                </div>
            ) : null}
        </section>
    )
}

export default FortuneComponent
