import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import UiStatCard from '@/components/ui/UiStatCard.tsx'
import UiStatGrid from '@/components/ui/UiStatGrid.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { collapseSchedule } from '@/data/collapse.js'
import './AccountOverviewPanel.css'

export interface LoginHistoryEntry {
    success?: boolean
    date: string | number
}

export interface FallenSelectionSummary {
    team: string
    finalized?: boolean
}

export interface AccountOverviewPanelProps {
    isFrozen?: boolean | null
    logins?: LoginHistoryEntry[]
    playtime?: number
    statistics?: Record<string, number | string | null | undefined>
    statusHint?: string
    uid?: number
    username?: string
    fallenSelection?: FallenSelectionSummary | null
}

const TEAM_NAMES: Record<string, string> = {
    A: 'collapsePage.teamA',
    B: 'collapsePage.teamB',
    C: 'collapsePage.teamC',
}

export function AccountOverviewPanel({
    isFrozen = null,
    logins = [],
    playtime = 0,
    statistics = {},
    statusHint = '',
    uid = 0,
    username = '',
    fallenSelection = null,
}: AccountOverviewPanelProps) {
    const { t, i18n } = useTranslation()
    const locale = i18n.resolvedLanguage === 'en' ? 'en' : 'zh'
    const intlLocale = locale === 'zh' ? 'zh-CN' : 'en-US'

    function formatDate(timestamp: string | number): string {
        return new Date(timestamp).toLocaleString(intlLocale)
    }

    const gameStatisticItems = useMemo(() => {
        const statisticValue = (key: string): number => {
            const value = Number(statistics?.[key] ?? 0)
            return Number.isFinite(value) && value > 0 ? value : 0
        }

        const formatDistance = (centimeters: number): string => {
            const meters = centimeters / 100
            if (meters < 1_000) {
                return t('accountOverview.meters', {
                    count: Math.round(meters).toLocaleString(intlLocale),
                })
            }
            return t('accountOverview.kilometers', {
                count: (meters / 1_000).toLocaleString(intlLocale, { maximumFractionDigits: 2 }),
            })
        }

        const formatDamage = (rawDamage: number): string =>
            t('accountOverview.damagePoints', {
                count: (rawDamage / 10).toLocaleString(intlLocale, { maximumFractionDigits: 1 }),
            })

        const formatDuration = (ticks: number): string => {
            const seconds = Math.floor(ticks / 20)
            if (seconds < 60) return t('accountOverview.seconds', { count: seconds })
            const minutes = Math.floor(seconds / 60)
            const hours = Math.floor(minutes / 60)
            return hours
                ? [t('accountOverview.hours', { count: hours }), t('accountOverview.minutes', { count: minutes % 60 })].join(' ')
                : t('accountOverview.minutes', { count: minutes })
        }

        return [
            { label: t('accountOverview.distance'), value: formatDistance(statisticValue('distance_cm')) },
            { label: t('accountOverview.damage'), value: formatDamage(statisticValue('damage_dealt')) },
            { label: t('accountOverview.mobKills'), value: statisticValue('mob_kills').toLocaleString() },
            { label: t('accountOverview.blocksMined'), value: statisticValue('blocks_mined').toLocaleString() },
            { label: t('accountOverview.blocksPlaced'), value: statisticValue('blocks_placed').toLocaleString() },
            { label: t('accountOverview.elytraFlight'), value: formatDuration(statisticValue('elytra_flight_ticks')) },
        ]
    }, [statistics, intlLocale, t])

    const factionTeamKey = fallenSelection ? TEAM_NAMES[fallenSelection.team] : ''
    const factionValue = fallenSelection && factionTeamKey ? t(factionTeamKey) : t('accountOverview.notSelected')

    return (
        <section className="panel account-overview-panel">
            <header className="panel-header">
                <div>
                    <h2 className="panel-title">{t('accountOverview.title')}</h2>
                    <p className="panel-sub">{t('accountOverview.description')}</p>
                </div>
                <span className="pill">{t('accountOverview.boundQq', { uid: uid || '—' })}</span>
            </header>

            <UiStatGrid className="overview-stat-grid">
                <UiStatCard
                    label={t('accountOverview.username')}
                    value={username || '—'}
                    icon="person"
                    rolling={false}
                />
                <UiStatCard
                    label={t('accountOverview.playtime')}
                    value={t('accountOverview.minutes', { count: playtime })}
                    icon="schedule"
                />
                <UiStatCard
                    label={t('accountOverview.loginCount')}
                    value={logins.length}
                    icon="login"
                />
                <UiStatCard
                    label={t('accountOverview.accountStatus')}
                    value={statusHint || t('accountPage.statusChecking')}
                    icon={isFrozen ? 'gpp_bad' : 'verified_user'}
                    tone={isFrozen ? 'error' : 'success'}
                />
                <UiStatCard
                    label={
                        fallenSelection?.finalized
                            ? t('accountOverview.currentFaction')
                            : t('accountOverview.expectedFaction')
                    }
                    value={factionValue}
                    icon="flag"
                    tone="primary"
                >
                    {fallenSelection && !fallenSelection.finalized && (
                        <small className="faction-activity-note">
                            {t('accountOverview.activityStarts', {
                                date:
                                    (collapseSchedule.startDateShortText as Record<string, string>)[
                                        locale
                                    ] || collapseSchedule.startDateShortText.zh,
                            })}
                        </small>
                    )}
                </UiStatCard>
                {gameStatisticItems.map(item => (
                    <UiStatCard
                        key={item.label}
                        label={item.label}
                        value={item.value}
                        icon="analytics"
                    />
                ))}
            </UiStatGrid>

            <div className="section">
                <div className="section-title">{t('accountOverview.loginHistory')}</div>
                {logins.length > 0 ? (
                    <div className="record-grid">
                        {logins.map((login, index) => (
                            <div
                                key={`${login.date}-${index}`}
                                className={`login-record ${login.success ? 'success' : 'fail'}`}
                            >
                                <h2>
                                    {login.success
                                        ? t('accountOverview.success')
                                        : t('accountOverview.failed')}
                                </h2>
                                <p>{formatDate(login.date)}</p>
                            </div>
                        ))}
                    </div>
                ) : (
                    <UiStatePanel state="empty" compact message={t('accountOverview.noLoginHistory')} />
                )}
            </div>
        </section>
    )
}

export default AccountOverviewPanel
