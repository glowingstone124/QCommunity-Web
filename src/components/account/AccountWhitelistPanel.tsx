import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle2 } from 'lucide-react'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import './AccountWhitelistPanel.css'

const IP_LIMIT = 5

export interface AccountWhitelistPanelProps {
    ipAddr?: string
    iplist?: string[]
    isValidIp?: boolean
    isSubmitting?: boolean
    isLoading?: boolean
    deletingIp?: string
    feedback?: string
    feedbackType?: string
    onUpdateIpAddr: (value: string) => void
    onSubmit: () => void
    onRemove: (ip: string) => void
    onRefresh: () => void
}

export function AccountWhitelistPanel({
    ipAddr = '',
    iplist = [],
    isValidIp = false,
    isSubmitting = false,
    isLoading = false,
    deletingIp = '',
    feedback = '',
    feedbackType = '',
    onUpdateIpAddr,
    onSubmit,
    onRemove,
    onRefresh,
}: AccountWhitelistPanelProps) {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()
    const [confirmingIp, setConfirmingIp] = useState<string>('')

    const remainingSlots = Math.max(IP_LIMIT - iplist.length, 0)
    const capacityPercent = Math.min((iplist.length / IP_LIMIT) * 100, 100)

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault()
        onSubmit()
    }

    function confirmRemove(ip: string): void {
        onRemove(ip)
        setConfirmingIp('')
    }

    return (
        <section className="panel account-whitelist-panel">
            <header className="panel-header">
                <div>
                    <h2 className="panel-title">{t('whitelistPage.title')}</h2>
                    <p className="panel-sub">{t('whitelistPage.description')}</p>
                </div>
                <div className="capacity" aria-label={t('whitelistPage.capacity')}>
                    <div className="capacity-copy">
                        <span>{t('whitelistPage.used')}</span>
                        <strong>
                            {iplist.length} / {IP_LIMIT}
                        </strong>
                    </div>
                    {isModernUi ? (
                        <md-linear-progress
                            className="m3-capacity-progress"
                            value={capacityPercent / 100}
                            aria-label={t('whitelistPage.capacity')}
                        />
                    ) : (
                        <div className="capacity-track">
                            <span style={{ width: `${capacityPercent}%` }} />
                        </div>
                    )}
                </div>
            </header>

            <div className="workspace">
                <section className="section add-section">
                    <div className="section-head">
                        <div>
                            <h3>{t('whitelistPage.register')}</h3>
                            <p>{t('whitelistPage.registerDescription')}</p>
                        </div>
                        <span className="slot-count">
                            {t('whitelistPage.remaining', { count: remainingSlots })}
                        </span>
                    </div>
                    <form className="form-row" onSubmit={handleSubmit}>
                        <label className="ip-field">
                            <span className="sr-only">{t('whitelistPage.ipAddress')}</span>
                            <input
                                value={ipAddr}
                                onChange={event => onUpdateIpAddr(event.target.value)}
                                type="text"
                                inputMode="text"
                                autoComplete="off"
                                autoCorrect="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                placeholder={t('whitelistPage.ipPlaceholder')}
                            />
                        </label>
                        <UiButton
                            className="primary-button"
                            type="submit"
                            variant="filled"
                            icon="add"
                            loading={isSubmitting}
                            disabled={!isValidIp || isSubmitting || remainingSlots === 0}
                        >
                            {isSubmitting ? t('whitelistPage.submitting') : t('whitelistPage.add')}
                        </UiButton>
                    </form>
                    <p className={`helper${ipAddr && !isValidIp ? ' invalid' : ''}`}>
                        {ipAddr && !isValidIp ? t('whitelistPage.invalidIp') : t('whitelistPage.ipOnly')}
                    </p>
                    {feedback && (
                        <UiStatePanel
                            state={feedbackType === 'error' ? 'error' : 'info'}
                            compact
                            icon={feedbackType === 'success' ? 'check_circle' : 'info'}
                            role="status"
                            message={feedback}
                        />
                    )}
                </section>

                <section className="section list-section">
                    <div className="section-head list-head">
                        <div>
                            <h3>{t('whitelistPage.registered')}</h3>
                            <p>{t('whitelistPage.registeredDescription')}</p>
                        </div>
                        <UiButton
                            className="secondary-button"
                            type="button"
                            variant="tonal"
                            size="sm"
                            icon="refresh"
                            loading={isLoading}
                            disabled={isLoading}
                            onClick={onRefresh}
                        >
                            {isLoading ? t('common.refreshing') : t('whitelistPage.refreshList')}
                        </UiButton>
                    </div>

                    {isLoading && !iplist.length ? (
                        <UiStatePanel state="loading" message={t('whitelistPage.loading')} />
                    ) : iplist.length > 0 ? (
                        <div className="ip-list">
                            {iplist.map((ip, index) => (
                                <div
                                    key={ip}
                                    className={`ip-row${confirmingIp === ip ? ' is-confirming' : ''}`}
                                >
                                    <span className="ip-index">
                                        {String(index + 1).padStart(2, '0')}
                                    </span>
                                    <div className="ip-copy">
                                        <code>{ip}</code>
                                        <span>
                                            <CheckCircle2 size={14} aria-hidden="true" />
                                            {t('whitelistPage.enabled')}
                                        </span>
                                    </div>
                                    {confirmingIp !== ip ? (
                                        <UiButton
                                            type="button"
                                            variant="outlined"
                                            size="sm"
                                            icon="delete"
                                            className="icon-button danger"
                                            disabled={Boolean(deletingIp)}
                                            ariaLabel={t('whitelistPage.deleteIp', { ip })}
                                            onClick={() => setConfirmingIp(ip)}
                                        />
                                    ) : (
                                        <div className="remove-confirm">
                                            <span>{t('whitelistPage.removeConfirm')}</span>
                                            <UiButton
                                                type="button"
                                                variant="text"
                                                size="sm"
                                                disabled={Boolean(deletingIp)}
                                                onClick={() => setConfirmingIp('')}
                                            >
                                                {t('common.cancel')}
                                            </UiButton>
                                            <UiButton
                                                type="button"
                                                variant="danger"
                                                size="sm"
                                                loading={deletingIp === ip}
                                                disabled={Boolean(deletingIp)}
                                                onClick={() => confirmRemove(ip)}
                                            >
                                                {deletingIp === ip
                                                    ? t('whitelistPage.removing')
                                                    : t('whitelistPage.remove')}
                                            </UiButton>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <UiStatePanel
                            state="empty"
                            icon="dns"
                            title={t('whitelistPage.noAddresses')}
                            message={t('whitelistPage.noAddressesDescription')}
                        />
                    )}
                </section>
            </div>
        </section>
    )
}

export default AccountWhitelistPanel
