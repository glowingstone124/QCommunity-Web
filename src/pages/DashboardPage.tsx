import { useMemo } from 'react'
import { useDashboardStatus } from '@/composables/useDashboardStatus.ts'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import UiPageHeader from '@/components/ui/UiPageHeader.tsx'
import UiTabs from '@/components/ui/UiTabs.tsx'
import UiStatGrid from '@/components/ui/UiStatGrid.tsx'
import UiStatCard from '@/components/ui/UiStatCard.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import '@/views/DashBoardView.css'
import '@/views/DashBoardViewResponsive.css'

export function DashboardPage() {
    const { isModernUi } = useUiPreferences()

    const {
        POLLING_INTERVAL,
        currentServer,
        currentServerId,
        fetchError,
        formatHealth,
        formatMspt,
        isLoading,
        lastUpdatedText,
        msptAverage,
        msptBars,
        msptChartMax,
        msptNumber,
        msptPeak,
        onlineCount,
        performanceState,
        playerAvatars,
        players,
        selectServer,
        servers,
        serverLoad,
        statCards,
        t,
    } = useDashboardStatus()

    const serverTabItems = useMemo(
        () =>
            servers.map(server => ({
                key: server.id,
                label: t(server.nameKey),
                description: server.description,
            })),
        [servers, t]
    )

    function statIcon(key: string): string {
        if (key === 'online') return 'group'
        if (key === 'total') return 'badge'
        if (key === 'mspt') return 'speed'
        return 'analytics'
    }

    function statTone(key: string): 'primary' | 'error' | 'warning' | 'success' | 'default' {
        if (key === 'online') return 'primary'
        if (key === 'mspt') {
            if (msptNumber > 50) return 'error'
            if (msptNumber > 35) return 'warning'
            return 'success'
        }
        return 'default'
    }

    const linearValue = Math.max(0, Math.min(1, Number(serverLoad || 0) / 100))

    return (
        <div className="dashboard page-shell">
            <UiPageHeader
                className="dashboard-section"
                title={t('dashboardPage.title')}
                actions={
                    <div className={`status-panel ${performanceState.className}`}>
                        <span className="status-dot" aria-hidden="true" />
                        <span>{performanceState.label}</span>
                        <small>{t('dashboardPage.updated', { time: lastUpdatedText })}</small>
                    </div>
                }
            >
                <UiTabs
                    value={currentServerId}
                    variant="segmented"
                    items={serverTabItems}
                    ariaLabel={t('dashboardPage.serverSelection')}
                    onChange={(_key, item) => selectServer(Number(item.key))}
                />
            </UiPageHeader>

            <UiStatGrid className="dashboard-section" columns={3}>
                {statCards.map(card => (
                    <UiStatCard
                        key={card.key}
                        label={card.label}
                        value={card.value}
                        helper={card.helper}
                        icon={statIcon(card.key)}
                        tone={statTone(card.key)}
                    />
                ))}
            </UiStatGrid>

            <section className="mspt-history-panel">
                <div className="section-title horizontal">
                    <div>
                        <h2>{t('dashboardPage.msptChart')}</h2>
                        <p>{t('dashboardPage.msptDescription')}</p>
                    </div>
                    <div className="chart-current">
                        <strong>{formatMspt(msptNumber)} ms</strong>
                        <span>{t('dashboardPage.currentAverage')}</span>
                        <small>
                            {t('dashboardPage.average', { value: formatMspt(msptAverage) })}
                        </small>
                    </div>
                </div>

                {msptBars.length > 0 ? (
                    <>
                        <div
                            className="mspt-chart"
                            role="img"
                            aria-label={t('dashboardPage.chartLabel', {
                                count: msptBars.length,
                                current: formatMspt(msptNumber),
                                average: formatMspt(msptAverage),
                                peak: formatMspt(msptPeak),
                            })}
                        >
                            <div
                                className="mspt-threshold"
                                style={{ bottom: `${Math.min(100, (50 / msptChartMax) * 100)}%` }}
                            >
                                <span>50ms</span>
                            </div>
                            <div className="mspt-bars">
                                {msptBars.map(bar => (
                                    <span
                                        key={bar.index}
                                        className={`mspt-bar ${bar.className}`}
                                        style={{ height: `${bar.height}%` }}
                                        title={`${formatMspt(bar.value)} ms`}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="chart-footer">
                            <span>0ms</span>
                            <span>{t('dashboardPage.peak', { value: formatMspt(msptPeak) })}</span>
                        </div>
                    </>
                ) : (
                    <UiStatePanel
                        state="info"
                        icon="analytics"
                        compact
                        message={t('dashboardPage.waitingSamples')}
                    />
                )}
            </section>

            <section className="activity-layout">
                <article className="server-summary">
                    <div className="section-title">
                        <h2>{t(currentServer.nameKey)}</h2>
                    </div>

                    <div className="load-meter">
                        <div className="load-meter-header">
                            <span>{t('dashboardPage.activity')}</span>
                            <strong>{serverLoad}%</strong>
                        </div>
                        {isModernUi ? (
                            <md-linear-progress
                                value={linearValue}
                                aria-label={t('dashboardPage.activity')}
                            />
                        ) : (
                            <div className="load-track" aria-hidden="true">
                                <span style={{ width: `${serverLoad}%` }} />
                            </div>
                        )}
                    </div>

                    <div className="summary-list">
                        <div>
                            <span>{t('dashboardPage.pollInterval')}</span>
                            <strong>
                                {t('dashboardPage.seconds', { count: POLLING_INTERVAL / 1000 })}
                            </strong>
                        </div>
                        <div>
                            <span>{t('dashboardPage.syncStatus')}</span>
                            <strong>
                                {isLoading ? t('common.syncing') : fetchError || t('dashboardPage.synced')}
                            </strong>
                        </div>
                        <div>
                            <span>{t('dashboardPage.currentPlayers')}</span>
                            <strong>{t('dashboardPage.people', { count: players.length })}</strong>
                        </div>
                    </div>
                </article>

                <article className="players-panel">
                    <div className="section-title horizontal">
                        <div>
                            <h2>{t('dashboardPage.onlinePlayersTitle')}</h2>
                            <p>
                                {onlineCount
                                    ? t('dashboardPage.activePlayers')
                                    : t('dashboardPage.noPlayersOnline')}
                            </p>
                        </div>
                        <span className="player-count">{onlineCount}</span>
                    </div>

                    {fetchError ? (
                        <UiStatePanel state="error" compact message={fetchError} />
                    ) : !players.length ? (
                        <UiStatePanel
                            state="empty"
                            icon="group_off"
                            compact
                            message={t('dashboardPage.noOnlinePlayers')}
                        />
                    ) : (
                        <div className="player-list">
                            <div className="player-list-head" aria-hidden="true">
                                <span>{t('dashboardPage.player')}</span>
                                <span>{t('dashboardPage.status')}</span>
                            </div>
                            {players.map(player => {
                                const avatarEntry = playerAvatars[player.name]
                                return (
                                    <div key={player.name} className="player-row">
                                        <div className="player-main">
                                            {avatarEntry?.url ? (
                                                <img
                                                    className={`player-avatar${avatarEntry.special ? ' special' : ''}`}
                                                    src={avatarEntry.url}
                                                    alt={t('dashboardPage.avatarAlt', { name: player.name })}
                                                    loading="lazy"
                                                />
                                            ) : (
                                                <span className="player-avatar placeholder">
                                                    {player.name?.slice(0, 1) || '?'}
                                                </span>
                                            )}
                                            <div>
                                                <strong>{player.name}</strong>
                                                <span>Ping {player.ping ?? '-'}ms</span>
                                            </div>
                                        </div>
                                        <div className="player-meta">
                                            <span className="health-value">
                                                HP {formatHealth(player.health)}
                                            </span>
                                            <span className="coordinate-value">
                                                {t('dashboardPage.coordinatesDisabled')}
                                            </span>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </article>
            </section>
        </div>
    )
}

export default DashboardPage
