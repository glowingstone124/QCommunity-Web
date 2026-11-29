import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatCard from '@/components/ui/UiStatCard.tsx'
import UiStatGrid from '@/components/ui/UiStatGrid.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import './AffiliatedAccountComponent.css'
import './AffiliatedAccountComponentForm.css'

const ACCOUNT_LIMIT = 3

interface AffiliatedAccount {
    name: string
    host: string
}

function getAuthToken(): string {
    return localStorage.getItem('token') || ''
}

function initialOf(name: string): string {
    return name.trim().slice(0, 1).toUpperCase() || '?'
}

export function AffiliatedAccountComponent() {
    const { t } = useTranslation()
    const [accounts, setAccounts] = useState<AffiliatedAccount[]>([])
    const [newAccountName, setNewAccountName] = useState<string>('')
    const [newAccountPassword, setNewAccountPassword] = useState<string>('')
    const [currentHint, setCurrentHint] = useState<string>('')
    const [hintType, setHintType] = useState<string>('')
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
    const [deletingAccount, setDeletingAccount] = useState<string>('')
    const [pendingDelete, setPendingDelete] = useState<string>('')
    const [loadError, setLoadError] = useState<string>('')

    const canSubmit =
        newAccountName.trim() !== '' && newAccountPassword.trim() !== '' && !isSubmitting
    const accountSlots = Math.max(ACCOUNT_LIMIT - accounts.length, 0)

    const fetchAccountsList = useCallback(async (): Promise<AffiliatedAccount[]> => {
        const response = await fetch(
            'https://api.qoriginal.vip/qo/authorization/affiliated/query',
            {
                headers: {
                    token: getAuthToken(),
                    'Content-Type': 'application/json',
                },
            }
        )
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const data = (await response.json()) as
            | AffiliatedAccount[]
            | { reason?: string; message?: string }
        if (!Array.isArray(data)) {
            throw new Error(data?.reason || data?.message || 'Invalid affiliated account payload')
        }
        return data
    }, [])

    const fetchAccounts = useCallback(async (): Promise<void> => {
        setIsLoading(true)
        setLoadError('')
        try {
            const data = await fetchAccountsList()
            setAccounts(data)
        } catch (err) {
            console.error('Failed to fetch affiliated accounts:', err)
            setLoadError(t('affiliatedPage.loadFailed'))
        } finally {
            setIsLoading(false)
        }
    }, [fetchAccountsList, t])

    useEffect(() => {
        let cancelled = false
        void fetchAccountsList()
            .then(data => {
                if (!cancelled) {
                    setAccounts(data)
                    setLoadError('')
                }
            })
            .catch(err => {
                console.error('Failed to fetch affiliated accounts:', err)
                if (!cancelled) {
                    setLoadError(t('affiliatedPage.loadFailed'))
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setIsLoading(false)
                }
            })
        return () => {
            cancelled = true
        }
    }, [fetchAccountsList, t])

    async function createAccount(event: FormEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault()
        if (!canSubmit) {
            setCurrentHint(t('affiliatedPage.fillAll'))
            setHintType('error')
            return
        }
        setIsSubmitting(true)
        setCurrentHint('')
        try {
            const response = await fetch(
                'https://api.qoriginal.vip/qo/authorization/affiliated/add',
                {
                    method: 'POST',
                    headers: {
                        token: getAuthToken(),
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        name: newAccountName.trim(),
                        password: newAccountPassword,
                    }),
                }
            )
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            const result = (await response.json()) as { result?: boolean }
            if (result.result === true) {
                setCurrentHint(t('affiliatedPage.created'))
                setHintType('success')
                setNewAccountName('')
                setNewAccountPassword('')
                await fetchAccounts()
            } else {
                setCurrentHint(t('affiliatedPage.createFailed'))
                setHintType('error')
            }
        } catch (err) {
            console.error('Failed to create affiliated account:', err)
            setCurrentHint(t('affiliatedPage.createServerFailed'))
            setHintType('error')
        } finally {
            setIsSubmitting(false)
        }
    }

    function requestDelete(name: string): void {
        setPendingDelete(name)
        setCurrentHint('')
        setHintType('')
    }

    async function deleteAccount(name: string): Promise<void> {
        if (deletingAccount !== '') return
        setDeletingAccount(name)
        setCurrentHint('')
        try {
            const response = await fetch(
                `https://api.qoriginal.vip/qo/authorization/affiliated/remove?name=${encodeURIComponent(name)}`,
                {
                    method: 'DELETE',
                    headers: { token: getAuthToken() },
                }
            )
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            const result = (await response.json()) as { result?: boolean }
            if (result.result === true) {
                setCurrentHint(t('affiliatedPage.deleted', { name }))
                setHintType('success')
                setPendingDelete('')
                await fetchAccounts()
            } else {
                setCurrentHint(t('affiliatedPage.deleteFailed'))
                setHintType('error')
            }
        } catch (err) {
            console.error('Failed to delete affiliated account:', err)
            setCurrentHint(t('affiliatedPage.deleteServerFailed'))
            setHintType('error')
        } finally {
            setDeletingAccount('')
        }
    }

    return (
        <div className="affiliated">
            <header className="page-header">
                <div>
                    <h2 className="headline">{t('affiliatedPage.title')}</h2>
                    <p className="subhead">{t('affiliatedPage.description')}</p>
                </div>
                <div className="header-meter" aria-label={t('affiliatedPage.capacity')}>
                    <span>
                        {accounts.length}/{ACCOUNT_LIMIT}
                    </span>
                    <div className="meter-track">
                        <div
                            className="meter-fill"
                            style={{
                                width: `${Math.min(accounts.length / ACCOUNT_LIMIT, 1) * 100}%`,
                            }}
                        />
                    </div>
                </div>
            </header>

            <UiStatGrid columns={3} className="affiliated-summary-grid">
                <UiStatCard
                    label={t('affiliatedPage.registered')}
                    value={accounts.length}
                    icon="group"
                />
                <UiStatCard
                    label={t('affiliatedPage.remaining')}
                    value={accountSlots}
                    icon="person_add"
                    tone="primary"
                />
                <UiStatCard
                    label={t('affiliatedPage.management')}
                    value={t('affiliatedPage.readOnlyDeletable')}
                    icon="admin_panel_settings"
                />
            </UiStatGrid>

            <div className="grid">
                <section className="panel">
                    <div className="section-head">
                        <div>
                            <div className="section-title">
                                {t('affiliatedPage.registeredAccounts')}
                            </div>
                            <p className="section-sub">{t('affiliatedPage.registeredDescription')}</p>
                        </div>
                        <UiButton
                            type="button"
                            variant="tonal"
                            size="sm"
                            icon="refresh"
                            className="ghost-button"
                            loading={isLoading}
                            disabled={isLoading}
                            onClick={() => void fetchAccounts()}
                        >
                            {isLoading ? t('common.refreshing') : t('common.refresh')}
                        </UiButton>
                    </div>

                    {isLoading ? (
                        <UiStatePanel state="loading" message={t('affiliatedPage.loading')} />
                    ) : loadError ? (
                        <UiStatePanel state="error" compact role="alert" message={loadError} />
                    ) : accounts.length > 0 ? (
                        <div className="account-grid">
                            {accounts.map(account => (
                                <div
                                    key={account.name}
                                    className={`account-card${pendingDelete === account.name ? ' is-confirming' : ''}`}
                                >
                                    <div className="avatar">{initialOf(account.name)}</div>
                                    <div className="account-copy">
                                        <h3 className="account-name">{account.name}</h3>
                                        <p className="account-meta">
                                            {t('affiliatedPage.mainAccount', {
                                                host: account.host || t('affiliatedPage.unbound'),
                                            })}
                                        </p>
                                    </div>
                                    <div className="account-actions">
                                        <span className="account-status">
                                            {t('affiliatedPage.readOnly')}
                                        </span>
                                        <UiButton
                                            type="button"
                                            variant="outlined"
                                            size="sm"
                                            icon="delete"
                                            className="icon-button"
                                            disabled={deletingAccount !== ''}
                                            ariaLabel={t('affiliatedPage.deleteAccount', {
                                                name: account.name,
                                            })}
                                            onClick={() => requestDelete(account.name)}
                                        />
                                    </div>
                                    {pendingDelete === account.name ? (
                                        <div className="delete-confirm">
                                            <p>{t('affiliatedPage.deleteConfirm')}</p>
                                            <div>
                                                <UiButton
                                                    type="button"
                                                    variant="text"
                                                    size="sm"
                                                    disabled={deletingAccount !== ''}
                                                    onClick={() => setPendingDelete('')}
                                                >
                                                    {t('common.cancel')}
                                                </UiButton>
                                                <UiButton
                                                    type="button"
                                                    variant="danger"
                                                    size="sm"
                                                    loading={deletingAccount === account.name}
                                                    disabled={deletingAccount !== ''}
                                                    onClick={() => void deleteAccount(account.name)}
                                                >
                                                    {deletingAccount === account.name
                                                        ? t('common.deleting')
                                                        : t('common.delete')}
                                                </UiButton>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="account-foot">
                                            <span>{t('affiliatedPage.passwordNotice')}</span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <UiStatePanel
                            state="empty"
                            icon="manage_accounts"
                            title={t('affiliatedPage.noAccounts')}
                            message={t('affiliatedPage.noAccountsDescription')}
                        />
                    )}
                </section>

                <section className="panel">
                    <div className="section-head">
                        <div>
                            <div className="section-title">{t('affiliatedPage.newAccount')}</div>
                        </div>
                    </div>
                    <form className="new-account-form" onSubmit={createAccount}>
                        <label className="field">
                            <span className="field-label">{t('affiliatedPage.username')}</span>
                            <input
                                value={newAccountName}
                                onChange={event => setNewAccountName(event.target.value)}
                                type="text"
                                placeholder={t('affiliatedPage.usernamePlaceholder')}
                                className="text-input"
                                autoComplete="username"
                                autoCorrect="off"
                                autoCapitalize="none"
                                spellCheck={false}
                            />
                        </label>
                        <label className="field">
                            <span className="field-label">{t('affiliatedPage.password')}</span>
                            <input
                                value={newAccountPassword}
                                onChange={event => setNewAccountPassword(event.target.value)}
                                type="password"
                                placeholder={t('affiliatedPage.passwordPlaceholder')}
                                className="text-input"
                                autoComplete="new-password"
                            />
                        </label>

                        <div className="form-actions">
                            <UiButton
                                type="submit"
                                variant="filled"
                                className="filled-button"
                                loading={isSubmitting}
                                disabled={!canSubmit}
                            >
                                {isSubmitting
                                    ? t('affiliatedPage.creating')
                                    : t('affiliatedPage.create')}
                            </UiButton>
                            <span className="quota-text">
                                {t('affiliatedPage.canCreate', { count: accountSlots })}
                            </span>
                        </div>

                        <p className="supporting-text">
                            {t('affiliatedPage.termsBefore')}
                            <a
                                href="https://qoriginal.vip/guides/affiliatedaccount"
                                className="link-text"
                            >
                                {t('affiliatedPage.termsLink')}
                            </a>
                        </p>

                        {currentHint !== '' && (
                            <UiStatePanel
                                state={hintType === 'success' ? 'info' : 'error'}
                                compact
                                icon={hintType === 'success' ? 'check_circle' : 'error_outline'}
                                role="status"
                                message={currentHint}
                            />
                        )}
                    </form>
                </section>
            </div>
        </div>
    )
}

export default AffiliatedAccountComponent
