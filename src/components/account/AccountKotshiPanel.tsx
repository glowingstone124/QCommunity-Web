import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import UiSwitch from '@/components/ui/UiSwitch.tsx'
import UiTabs from '@/components/ui/UiTabs.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import './AccountKotshiPanel.css'

export interface KotshiQuota {
    limit?: number
    remaining?: number
    used?: number
    paid_credits?: number
    reset_at?: number | string
    quota_5h?:
        | { exempt: true }
        | { exempt: false; limit: number; used: number; remaining: number; reset_at: number | null }
}

export interface KotshiUsageSummary {
    requests?: number
    completed?: number
    failed?: number
    total_tokens?: number
    prompt_tokens?: number
    completion_tokens?: number
}

export interface KotshiChannelBucket {
    requests?: number
    completed?: number
    failed?: number
    total_tokens?: number
}

export interface KotshiUsageRecord {
    created_at?: number
    completed_at?: number
    source?: string
    status?: string
    total_tokens?: number
    prompt_tokens?: number
    completion_tokens?: number
    error_message?: string
}

export interface AccountKotshiPanelProps {
    quota?: KotshiQuota | null
    usage?: KotshiUsageSummary | null
    recentUsage?: KotshiUsageRecord[]
    byChannel?: Record<string, KotshiChannelBucket>
    isLoading?: boolean
    feedback?: string
    feedbackType?: string
    kotshiQueryEnabled?: boolean
    kotshiQuerySettingLoaded?: boolean
    kotshiQuerySettingSaving?: boolean
    qbotActiveResponseEnabled?: boolean
    qbotActiveResponseSettingLoaded?: boolean
    qbotActiveResponseSettingSaving?: boolean
    onRefresh: () => void
    onUpdateKotshiQueryEnabled: (enabled: boolean) => void
    onUpdateQbotActiveResponseEnabled: (enabled: boolean) => void
}

function quotaPercent(value: number | undefined, limit: number | undefined): number | null {
    if (
        typeof value !== 'number' ||
        typeof limit !== 'number' ||
        !Number.isFinite(value) ||
        !Number.isFinite(limit) ||
        limit <= 0
    ) {
        return null
    }
    return Math.max(0, (value / limit) * 100)
}

function formatQuotaPercent(value: number | null): string {
    return value === null ? '—' : `${value.toFixed(1)}%`
}

function remainingQuotaPercent(value: number | undefined, limit: number | undefined): number | null {
    const percent = quotaPercent(value, limit)
    return percent === null ? null : Math.min(percent, 100)
}

export function AccountKotshiPanel({
    quota = null,
    usage = null,
    recentUsage = [],
    byChannel = {},
    isLoading = false,
    feedback = '',
    feedbackType = '',
    kotshiQueryEnabled = true,
    kotshiQuerySettingLoaded = false,
    kotshiQuerySettingSaving = false,
    qbotActiveResponseEnabled = true,
    qbotActiveResponseSettingLoaded = false,
    qbotActiveResponseSettingSaving = false,
    onRefresh,
    onUpdateKotshiQueryEnabled,
    onUpdateQbotActiveResponseEnabled,
}: AccountKotshiPanelProps) {
    const { isModernUi } = useUiPreferences()
    const { t, i18n } = useTranslation()
    const locale = i18n.resolvedLanguage === 'en' ? 'en' : 'zh'
    const intlLocale = locale === 'zh' ? 'zh-CN' : 'en-US'

    const [selectedChannelFilter, setSelectedChannelFilter] = useState<string>('all')
    const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all')
    const [nowMs, setNowMs] = useState<number>(() => Date.now())

    useEffect(() => {
        const timerId = window.setInterval(() => {
            setNowMs(Date.now())
        }, 30_000)
        return () => {
            window.clearInterval(timerId)
        }
    }, [])

    const channelFilterItems = useMemo(
        () => [
            { key: 'all', label: t('kotshiPage.filterAllChannels') },
            { key: 'qq', label: 'QQ' },
            { key: 'web', label: 'Web' },
            { key: 'minecraft', label: 'MC' },
        ],
        [t]
    )

    const statusFilterItems = useMemo(
        () => [
            { key: 'all', label: t('kotshiPage.filterAllStatuses') },
            { key: 'completed', label: t('kotshiPage.filterSuccessOnly') },
            { key: 'failed', label: t('kotshiPage.filterFailedOnly') },
        ],
        [t]
    )

    const paidCredits = quota?.paid_credits
    const fiveHourQuota = quota?.quota_5h

    const remainingPercent = remainingQuotaPercent(quota?.remaining, quota?.limit)
    const usedPercent = quotaPercent(quota?.used, quota?.limit)
    const fiveHourRemainingPercent = fiveHourQuota && !fiveHourQuota.exempt
        ? remainingQuotaPercent(fiveHourQuota.remaining, fiveHourQuota.limit)
        : null
    const paidBalance = typeof paidCredits !== 'number' || !Number.isFinite(paidCredits)
        ? '—'
        : formatNumber(paidCredits)

    const totalRequests = Number(usage?.requests || 0)
    const completedRequests = Number(usage?.completed || 0)
    const failedRequests = Number(usage?.failed || 0)
    const totalTokens = Number(usage?.total_tokens || 0)
    const promptTokens = Number(usage?.prompt_tokens || 0)
    const completionTokens = Number(usage?.completion_tokens || 0)

    const successRate = totalRequests
        ? Math.round((completedRequests / totalRequests) * 1000) / 10
        : 100
    const avgTokensPerRequest = totalRequests ? Math.round(totalTokens / totalRequests) : 0

    const channelStats = useMemo(() => {
        const result: Record<
            string,
            { requests: number; completed: number; failed: number; totalTokens: number }
        > = {
            qq: { requests: 0, completed: 0, failed: 0, totalTokens: 0 },
            web: { requests: 0, completed: 0, failed: 0, totalTokens: 0 },
            minecraft: { requests: 0, completed: 0, failed: 0, totalTokens: 0 },
        }
        if (byChannel && Object.keys(byChannel).length > 0) {
            for (const [key, val] of Object.entries(byChannel)) {
                const channelKey = ['qq', 'web', 'minecraft'].includes(key) ? key : 'other'
                if (!result[channelKey]) {
                    result[channelKey] = { requests: 0, completed: 0, failed: 0, totalTokens: 0 }
                }
                result[channelKey].requests += Number(val?.requests || 0)
                result[channelKey].completed += Number(val?.completed || 0)
                result[channelKey].failed += Number(val?.failed || 0)
                result[channelKey].totalTokens += Number(val?.total_tokens || 0)
            }
        } else if (Array.isArray(recentUsage)) {
            for (const record of recentUsage) {
                const src = record?.source || ''
                const channelKey = ['qq', 'web', 'minecraft'].includes(src) ? src : 'other'
                if (!result[channelKey]) {
                    result[channelKey] = { requests: 0, completed: 0, failed: 0, totalTokens: 0 }
                }
                result[channelKey].requests += 1
                if (record?.status === 'completed') result[channelKey].completed += 1
                else if (record?.status === 'failed' || record?.status === 'rejected') {
                    result[channelKey].failed += 1
                }
                result[channelKey].totalTokens += Number(record?.total_tokens || 0)
            }
        }
        return result
    }, [byChannel, recentUsage])

    function channelShare(channelKey: string): number {
        if (!totalRequests) return 0
        const req = channelStats[channelKey]?.requests || 0
        return Math.round((req / totalRequests) * 100)
    }

    const filteredRecentUsage = useMemo(() => {
        return recentUsage.filter(item => {
            if (selectedChannelFilter !== 'all') {
                const ch = String(item.source || '').toLowerCase()
                if (selectedChannelFilter === 'other') {
                    if (['qq', 'web', 'minecraft'].includes(ch)) return false
                } else if (ch !== selectedChannelFilter) {
                    return false
                }
            }
            if (selectedStatusFilter !== 'all') {
                const st = String(item.status || '').toLowerCase()
                if (selectedStatusFilter === 'completed' && st !== 'completed') return false
                if (selectedStatusFilter === 'failed' && st !== 'failed' && st !== 'rejected') {
                    return false
                }
            }
            return true
        })
    }, [recentUsage, selectedChannelFilter, selectedStatusFilter])

    function formatNumber(value: unknown): string {
        return Number(value || 0).toLocaleString(intlLocale)
    }

    function formatTime(timestamp: unknown): string {
        const value = Number(timestamp || 0)
        if (!value) return t('kotshiPage.unknownTime')
        return new Date(value < 100000000000 ? value * 1000 : value).toLocaleString(intlLocale)
    }

    function formatRelativeTime(timestamp: unknown): string {
        const value = Number(timestamp || 0)
        if (!value) return ''
        const dateMs = value < 100000000000 ? value * 1000 : value
        const diffSec = Math.floor((nowMs - dateMs) / 1000)
        if (diffSec < 60) return locale === 'zh' ? '刚刚' : 'just now'
        if (diffSec < 3600) {
            const mins = Math.floor(diffSec / 60)
            return locale === 'zh' ? `${mins} 分钟前` : `${mins}m ago`
        }
        if (diffSec < 86400) {
            const hours = Math.floor(diffSec / 3600)
            return locale === 'zh' ? `${hours} 小时前` : `${hours}h ago`
        }
        return ''
    }

    function formatLatency(record: KotshiUsageRecord): string {
        if (!record.completed_at || !record.created_at) return ''
        const delta = Number(record.completed_at) - Number(record.created_at)
        if (delta <= 0) return ''
        if (delta < 1000) return `${delta}ms`
        return `${(delta / 1000).toFixed(1)}s`
    }

    function statusLabel(status?: string): string {
        return t(`kotshiPage.status.${String(status || 'unknown').toLowerCase()}`)
    }

    function sourceLabel(source?: string): string {
        const channel = String(source || '').toLowerCase()
        return t(
            `kotshiPage.channels.${['web', 'qq', 'minecraft'].includes(channel) ? channel : 'other'}`
        )
    }

    return (
        <section className="panel kotshi-panel">
            <header className="panel-header">
                <div>
                    <h2 className="panel-title">{t('kotshiPage.title')}</h2>
                    <p className="panel-sub">{t('kotshiPage.description')}</p>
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
                    {isLoading ? t('common.refreshing') : t('kotshiPage.refresh')}
                </UiButton>
            </header>

            {feedback && (
                <UiStatePanel
                    state={feedbackType === 'error' ? 'error' : 'info'}
                    compact
                    icon={feedbackType === 'success' ? 'check_circle' : 'info'}
                    role="status"
                    message={feedback}
                />
            )}

            {isLoading && !quota ? (
                <UiStatePanel state="loading" message={t('kotshiPage.loading')} />
            ) : (
                <>
                    <section className="controls-card">
                        <header className="controls-header">
                            <div>
                                <h3 className="controls-title">{t('kotshiPage.controlsTitle')}</h3>
                                <p className="controls-sub">{t('kotshiPage.controlsDescription')}</p>
                            </div>
                        </header>

                        <div className="controls-grid">
                            <div
                                className={`control-tile${!qbotActiveResponseEnabled ? ' is-disabled' : ''}`}
                            >
                                <div className="control-tile-head">
                                    <div className="control-tile-info">
                                        <span
                                            className={`control-badge ${qbotActiveResponseEnabled ? 'badge-active' : 'badge-inactive'}`}
                                        >
                                            {qbotActiveResponseEnabled
                                                ? t('kotshiPage.qbotActiveResponseStatusEnabled')
                                                : t('kotshiPage.qbotActiveResponseStatusDisabled')}
                                        </span>
                                        <h4 className="control-name">
                                            {t('kotshiPage.qbotActiveResponse')}
                                        </h4>
                                    </div>
                                    <UiSwitch
                                        checked={qbotActiveResponseEnabled}
                                        disabled={
                                            !qbotActiveResponseSettingLoaded ||
                                            qbotActiveResponseSettingSaving
                                        }
                                        ariaLabel={t('kotshiPage.qbotActiveResponse')}
                                        size="compact"
                                        onChange={onUpdateQbotActiveResponseEnabled}
                                    />
                                </div>
                                <p className="control-desc">
                                    {t('kotshiPage.qbotActiveResponseDesc')}
                                </p>
                                {qbotActiveResponseSettingSaving && (
                                    <span className="saving-hint">{t('kotshiPage.toggleSaving')}</span>
                                )}
                            </div>

                            <div className={`control-tile${!kotshiQueryEnabled ? ' is-disabled' : ''}`}>
                                <div className="control-tile-head">
                                    <div className="control-tile-info">
                                        <span
                                            className={`control-badge ${kotshiQueryEnabled ? 'badge-active' : 'badge-inactive'}`}
                                        >
                                            {kotshiQueryEnabled
                                                ? t('kotshiPage.profileQueryStatusEnabled')
                                                : t('kotshiPage.profileQueryStatusDisabled')}
                                        </span>
                                        <h4 className="control-name">
                                            {t('kotshiPage.profileQuery')}
                                        </h4>
                                    </div>
                                    <UiSwitch
                                        checked={kotshiQueryEnabled}
                                        disabled={
                                            !kotshiQuerySettingLoaded || kotshiQuerySettingSaving
                                        }
                                        ariaLabel={t('kotshiPage.profileQuery')}
                                        size="compact"
                                        onChange={onUpdateKotshiQueryEnabled}
                                    />
                                </div>
                                <p className="control-desc">{t('kotshiPage.profileQueryDesc')}</p>
                                {kotshiQuerySettingSaving && (
                                    <span className="saving-hint">{t('kotshiPage.toggleSaving')}</span>
                                )}
                            </div>
                        </div>
                    </section>

                    <div className="summary-grid">
                        <section className="summary-card quota-card">
                            <div className="card-head-row">
                                <h3 className="summary-card-title">{t('kotshiPage.quotaTitle')}</h3>
                                {usedPercent !== null && (
                                    <span className="quota-pill">
                                        {t('kotshiPage.usageRatio', { ratio: usedPercent.toFixed(1) })}
                                    </span>
                                )}
                            </div>
                            <div className="quota-value">
                                <strong>{formatQuotaPercent(remainingPercent)}</strong>
                                <span>{t('kotshiPage.remainingQuota')}</span>
                            </div>
                            {remainingPercent !== null && (isModernUi ? (
                                <md-linear-progress
                                    value={remainingPercent / 100}
                                    aria-label={t('kotshiPage.remainingQuota')}
                                    title={`${t('kotshiPage.remainingQuota')}: ${formatQuotaPercent(remainingPercent)}`}
                                />
                            ) : (
                                <div
                                    className="quota-track"
                                    role="progressbar"
                                    aria-label={t('kotshiPage.remainingQuota')}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={remainingPercent}
                                    title={`${t('kotshiPage.remainingQuota')}: ${formatQuotaPercent(remainingPercent)}`}
                                >
                                    <span style={{ width: `${remainingPercent}%` }} />
                                </div>
                            ))}
                            <p>{t('kotshiPage.quotaDescription')}</p>
                            {fiveHourQuota?.exempt && <p>{t('kotshiPage.fiveHourExempt')}</p>}
                            <div className="card-footer-info">
                                <small>
                                    {t('kotshiPage.resetAt', { time: formatTime(quota?.reset_at) })}
                                </small>
                                <small className="schedule-text">
                                    ({t('kotshiPage.resetSchedule')})
                                </small>
                            </div>
                        </section>

                        {fiveHourQuota && !fiveHourQuota.exempt && (
                            <section className="summary-card quota-card">
                                <h3 className="summary-card-title">{t('kotshiPage.fiveHourTitle')}</h3>
                                <div className="quota-value">
                                    <strong>{formatQuotaPercent(fiveHourRemainingPercent)}</strong>
                                    <span>{t('kotshiPage.remainingQuota')}</span>
                                </div>
                                <small>
                                    {fiveHourQuota.reset_at
                                        ? t('kotshiPage.resetAt', { time: formatTime(fiveHourQuota.reset_at) })
                                        : t('kotshiPage.fiveHourNotStarted')}
                                </small>
                                {fiveHourQuota.remaining <= 0 && (
                                    <div className="card-footer-info">
                                        <UiButton to="/register" variant="tonal" size="sm">
                                            {t('kotshiPage.fiveHourRegister')}
                                        </UiButton>
                                    </div>
                                )}
                            </section>
                        )}

                        <section className="summary-card paid-card">
                            <div className="card-head-row">
                                <h3 className="summary-card-title">{t('kotshiPage.paidCredits')}</h3>
                                <span className="paid-pill">Credits</span>
                            </div>
                            <div className="quota-value">
                                <strong>{paidBalance}</strong>
                            </div>
                            <p>{t('kotshiPage.paidDescription')}</p>
                            <div className="rules-box">
                                <strong>{t('kotshiPage.billingRulesTitle')}</strong>
                                <span>{t('kotshiPage.billingRulesDesc')}</span>
                            </div>
                            <small className="paid-retention">{t('kotshiPage.paidRetention')}</small>
                        </section>
                    </div>

                    <section className="metrics-section">
                        <header className="section-head">
                            <div>
                                <h3>{t('kotshiPage.statOverviewTitle')}</h3>
                                <p>{t('kotshiPage.statOverviewDesc')}</p>
                            </div>
                        </header>

                        <div className="metrics-grid">
                            <div className="metric-tile">
                                <span className="metric-label">{t('kotshiPage.usageTitle')}</span>
                                <strong className="metric-number">{formatNumber(totalRequests)}</strong>
                                <span className="metric-sub">
                                    {t('kotshiPage.completed')} {formatNumber(completedRequests)} /{' '}
                                    {t('kotshiPage.failed')} {formatNumber(failedRequests)}
                                </span>
                            </div>

                            <div className="metric-tile">
                                <span className="metric-label">{t('kotshiPage.successRate')}</span>
                                <strong
                                    className={`metric-number ${successRate >= 90 ? 'is-high' : 'is-warn'}`}
                                >
                                    {successRate}%
                                </strong>
                                {isModernUi ? (
                                    <md-linear-progress
                                        value={Math.max(0, Math.min(1, successRate / 100))}
                                    />
                                ) : (
                                    <div className="metric-bar-track">
                                        <span
                                            className="metric-bar-fill"
                                            style={{ width: `${successRate}%` }}
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="metric-tile">
                                <span className="metric-label">{t('kotshiPage.totalTokens')}</span>
                                <strong className="metric-number">{formatNumber(totalTokens)}</strong>
                                {promptTokens || completionTokens ? (
                                    <span className="metric-sub">
                                        {t('kotshiPage.promptVsCompletion', {
                                            prompt: formatNumber(promptTokens),
                                            completion: formatNumber(completionTokens),
                                        })}
                                    </span>
                                ) : (
                                    <span className="metric-sub">{t('kotshiPage.tokens')}</span>
                                )}
                            </div>

                            <div className="metric-tile">
                                <span className="metric-label">{t('kotshiPage.avgTokensPerReq')}</span>
                                <strong className="metric-number">
                                    {formatNumber(avgTokensPerRequest)}
                                </strong>
                                <span className="metric-sub">{t('kotshiPage.tokens')} / req</span>
                            </div>
                        </div>
                    </section>

                    <section className="channels-section">
                        <header className="section-head">
                            <div>
                                <h3>{t('kotshiPage.channelBreakdownTitle')}</h3>
                                <p>{t('kotshiPage.channelBreakdownDesc')}</p>
                            </div>
                        </header>

                        <div className="channels-grid">
                            {(['qq', 'web', 'minecraft'] as const).map(channelKey => {
                                const badgeClass =
                                    channelKey === 'qq'
                                        ? 'qq-pill'
                                        : channelKey === 'web'
                                          ? 'web-pill'
                                          : 'mc-pill'
                                const fillClass =
                                    channelKey === 'qq'
                                        ? 'qq-fill'
                                        : channelKey === 'web'
                                          ? 'web-fill'
                                          : 'mc-fill'
                                const shortLabel =
                                    channelKey === 'qq' ? 'QQ' : channelKey === 'web' ? 'Web' : 'MC'
                                return (
                                    <div key={channelKey} className="channel-card">
                                        <div className="channel-card-head">
                                            <span className={`channel-icon-pill ${badgeClass}`}>
                                                {shortLabel}
                                            </span>
                                            <strong>{t(`kotshiPage.channels.${channelKey}`)}</strong>
                                            <span className="channel-share">
                                                {t('kotshiPage.channelShare', {
                                                    share: channelShare(channelKey),
                                                })}
                                            </span>
                                        </div>
                                        <div className="channel-numbers">
                                            <span className="channel-reqs">
                                                {t('kotshiPage.channelRequests', {
                                                    count: formatNumber(
                                                        channelStats[channelKey].requests
                                                    ),
                                                })}
                                            </span>
                                            <span className="channel-tokens">
                                                {formatNumber(channelStats[channelKey].totalTokens)}{' '}
                                                {t('kotshiPage.tokens')}
                                            </span>
                                        </div>
                                        <div className="channel-track">
                                            <span
                                                className={fillClass}
                                                style={{ width: `${channelShare(channelKey)}%` }}
                                            />
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </section>

                    <section className="usage-section">
                        <header className="section-head">
                            <div>
                                <h3>{t('kotshiPage.detailTitle')}</h3>
                                <p>{t('kotshiPage.detailDescription')}</p>
                            </div>

                            <div className="filters-row">
                                <UiTabs
                                    value={selectedChannelFilter}
                                    items={channelFilterItems}
                                    variant="chips"
                                    ariaLabel={t('kotshiPage.channelBreakdownTitle')}
                                    onChange={key => setSelectedChannelFilter(String(key))}
                                />
                                <UiTabs
                                    value={selectedStatusFilter}
                                    items={statusFilterItems}
                                    variant="chips"
                                    ariaLabel={t('kotshiPage.completed')}
                                    onChange={key => setSelectedStatusFilter(String(key))}
                                />
                            </div>
                        </header>

                        {filteredRecentUsage.length > 0 ? (
                            <div className="usage-list">
                                {filteredRecentUsage.map((record, index) => (
                                    <div
                                        key={`${record.created_at}-${index}`}
                                        className="usage-row"
                                    >
                                        <span className="usage-index">
                                            {String(index + 1).padStart(2, '0')}
                                        </span>

                                        <div className="usage-channel-col">
                                            <span
                                                className={`channel-badge is-${String(record.source || 'other').toLowerCase()}`}
                                            >
                                                {sourceLabel(record.source)}
                                            </span>
                                        </div>

                                        <div className="usage-copy">
                                            <div className="usage-time-row">
                                                <span className="usage-time-abs">
                                                    {formatTime(record.created_at)}
                                                </span>
                                                {formatRelativeTime(record.created_at) && (
                                                    <span className="usage-time-rel">
                                                        ({formatRelativeTime(record.created_at)})
                                                    </span>
                                                )}
                                                {formatLatency(record) && (
                                                    <span className="usage-latency">
                                                        ⚡ {formatLatency(record)}
                                                    </span>
                                                )}
                                            </div>
                                            {record.error_message && (
                                                <div
                                                    className="usage-err-tip"
                                                    title={record.error_message}
                                                >
                                                    ⚠️ {record.error_message}
                                                </div>
                                            )}
                                        </div>

                                        <span
                                            className={`usage-status is-${String(record.status || '').toLowerCase()}`}
                                        >
                                            {statusLabel(record.status)}
                                        </span>

                                        <div className="usage-tokens-col">
                                            <strong>{formatNumber(record.total_tokens)}</strong>
                                            <span>{t('kotshiPage.tokens')}</span>
                                            {(record.prompt_tokens || record.completion_tokens) && (
                                                <span
                                                    className="usage-tokens-sub"
                                                    title={`${t('kotshiPage.promptTokens')}: ${formatNumber(record.prompt_tokens)}, ${t('kotshiPage.completionTokens')}: ${formatNumber(record.completion_tokens)}`}
                                                >
                                                    {formatNumber(record.prompt_tokens)} /{' '}
                                                    {formatNumber(record.completion_tokens)}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <UiStatePanel
                                state="empty"
                                icon="history"
                                title={
                                    recentUsage.length
                                        ? t('kotshiPage.emptyFiltered')
                                        : t('kotshiPage.noUsage')
                                }
                                message={
                                    recentUsage.length
                                        ? t('kotshiPage.emptyFilteredDesc')
                                        : t('kotshiPage.noUsageDescription')
                                }
                            />
                        )}
                    </section>
                </>
            )}
        </section>
    )
}

export default AccountKotshiPanel
