import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getLeaderboards } from '@/services/rankings.ts'
import { getThuliumGrowthLeaderboard, GROWTH_TRACK_IDS } from '@/services/thuliumGrowth.ts'
import UiPageHeader from '@/components/ui/UiPageHeader.tsx'
import UiTabs from '@/components/ui/UiTabs.tsx'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import './RankingsPage.css'

const SERVER_OPTIONS = [
    { id: 'main', labelKey: 'rankingServers.main', hintKey: 'rankingServers.mainHint' },
    { id: 'thulium', labelKey: 'rankingServers.thulium', hintKey: 'rankingServers.thuliumHint' },
]

export function RankingsPage() {
    const { t, i18n } = useTranslation()
    const locale = i18n.resolvedLanguage === 'en' ? 'en' : 'zh'

    const [selectedServer, setSelectedServer] = useState('main')
    const [growthTrack, setGrowthTrack] = useState('overall')
    const rankingsQuery = useQuery({
        queryKey: ['rankings', selectedServer],
        queryFn: ({ signal }) => getLeaderboards(50, selectedServer, signal),
    })
    const growthQuery = useQuery({
        queryKey: ['thulium-growth-leaderboard', growthTrack],
        queryFn: ({ signal }) => getThuliumGrowthLeaderboard(growthTrack, 20, signal),
        enabled: selectedServer === 'thulium',
    })
    const rankings = rankingsQuery.data?.rankings
    const generatedAt = rankingsQuery.data?.generatedAt
    const growthBoard = growthQuery.data
    const loading = rankingsQuery.isFetching
    const growthLoading = growthQuery.isFetching
    const error = rankingsQuery.isError
        ? rankingsQuery.error.message || t('rankingsPage.loadFailed')
        : ''
    const growthError = growthQuery.isError
        ? growthQuery.error.message || t('thuliumGrowthBoard.loadFailed')
        : ''

    const localizedServerTabs = SERVER_OPTIONS.map(option => ({
        key: option.id,
        label: t(option.labelKey),
        description: t(option.hintKey),
    }))
    const growthTrackTabs = ['overall', ...GROWTH_TRACK_IDS, 'career'].map(track => ({
        key: track,
        label: t(`thuliumGrowthBoard.tracks.${track}`),
    }))
    const boards = [
        {
            id: 'destroy',
            title: t('rankingsPage.destroy'),
            description: t('rankingsPage.destroyDescription'),
            entries: rankings?.destroy ?? [],
        },
        {
            id: 'place',
            title: t('rankingsPage.place'),
            description: t('rankingsPage.placeDescription'),
            entries: rankings?.place ?? [],
        },
        {
            id: 'playtime',
            title: t('rankingsPage.playtime'),
            description: t('rankingsPage.playtimeDescription'),
            entries: rankings?.playtime ?? [],
        },
    ]
    const updatedText = generatedAt
        ? new Date(generatedAt).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US')
        : t('rankingsPage.waiting')

    function formatValue(boardId: string, value: number): string {
        const amount = Math.max(0, Number(value) || 0)
        if (boardId !== 'playtime') return Math.round(amount).toLocaleString()
        const minutes = Math.round(amount)
        const days = Math.floor(minutes / 1440)
        const hours = Math.floor((minutes % 1440) / 60)
        const rest = minutes % 60
        return [
            days ? t('rankingsPage.days', { count: days }) : '',
            hours ? t('rankingsPage.hours', { count: hours }) : '',
            t('rankingsPage.minutes', { count: rest }),
        ]
            .filter(Boolean)
            .join(' ')
    }

    return (
        <div className="rankings-page page-shell">
            <UiPageHeader
                title={t('rankingsPage.title')}
                subtitle={t('rankingsPage.description')}
                actions={
                    <div className="sync-box">
                        <div className="sync-meta">
                            <span>{t('rankingsPage.generatedAt')}</span>
                            <strong>{updatedText}</strong>
                        </div>
                        <UiButton
                            variant="tonal"
                            icon="refresh"
                            loading={loading}
                            disabled={loading}
                            onClick={() => void rankingsQuery.refetch()}
                        >
                            {loading ? t('rankingsPage.syncing') : t('rankingsPage.refresh')}
                        </UiButton>
                    </div>
                }
            >
                <UiTabs
                    value={selectedServer}
                    variant="segmented"
                    items={localizedServerTabs}
                    ariaLabel={t('rankingServers.label')}
                    disabled={loading}
                    onChange={(_key, item) => setSelectedServer(String(item.key))}
                />
            </UiPageHeader>

            {error ? (
                <UiStatePanel
                    state="error"
                    title={error}
                    actionLabel={t('rankingsPage.refresh')}
                    onAction={() => void rankingsQuery.refetch()}
                />
            ) : loading && !boards.some(board => board.entries.length) ? (
                <UiStatePanel state="loading" message={t('rankingsPage.loading')} />
            ) : (
                <section className="boards-grid">
                    {boards.map(board => (
                        <article key={board.id} className="board-card">
                            <header>
                                <div>
                                    <h2>{board.title}</h2>
                                    <p>{board.description}</p>
                                </div>
                                <span>{board.entries.length} / 50</span>
                            </header>
                            {board.entries.length > 0 ? (
                                <ol className="ranking-list">
                                    {board.entries.map(entry => (
                                        <li key={entry.name} className={`rank-${entry.rank}`}>
                                            <span className="rank">{String(entry.rank).padStart(2, '0')}</span>
                                            <strong>{entry.name}</strong>
                                            <output>{formatValue(board.id, entry.value)}</output>
                                        </li>
                                    ))}
                                </ol>
                            ) : (
                                <UiStatePanel state="empty" icon="leaderboard" compact message={t('rankingsPage.empty')} />
                            )}
                        </article>
                    ))}
                </section>
            )}

            {selectedServer === 'thulium' && (
                <section className="board-card growth-board-card">
                    <header>
                        <div>
                            <h2>{t('thuliumGrowthBoard.title')}</h2>
                            <p>{t('thuliumGrowthBoard.description')}</p>
                        </div>
                        {growthBoard?.seasonId && (
                            <span>{t('thuliumGrowthBoard.season', { season: growthBoard.seasonId })}</span>
                        )}
                    </header>
                    <div className="growth-board-controls">
                        <UiTabs
                            value={growthTrack}
                            variant="chips"
                            items={growthTrackTabs}
                            ariaLabel={t('thuliumGrowthBoard.title')}
                            disabled={growthLoading}
                            onChange={(_key, item) => setGrowthTrack(String(item.key))}
                        />
                    </div>
                    {growthError ? (
                        <UiStatePanel
                            state="error"
                            compact
                            title={growthError}
                            actionLabel={t('rankingsPage.refresh')}
                            onAction={() => void growthQuery.refetch()}
                        />
                    ) : growthLoading && !growthBoard?.entries.length ? (
                        <UiStatePanel state="loading" compact message={t('rankingsPage.loading')} />
                    ) : growthBoard?.entries.length ? (
                        <ol className="ranking-list growth-ranking-list">
                            {growthBoard.entries.map(entry => (
                                <li key={entry.username} className={`rank-${entry.rank}`}>
                                    <span className="rank">{String(entry.rank).padStart(2, '0')}</span>
                                    <strong>{entry.username}</strong>
                                    <div className="growth-entry-levels">
                                        <span>
                                            {t('thuliumGrowthBoard.tracks.mining')} {entry.miningLevel}
                                        </span>
                                        <span>
                                            {t('thuliumGrowthBoard.tracks.combat')} {entry.combatLevel}
                                        </span>
                                        <span>
                                            {t('thuliumGrowthBoard.tracks.ore')} {entry.oreLevel}
                                        </span>
                                        <span>
                                            {t('thuliumGrowthBoard.tracks.career')} {entry.careerLevel}
                                        </span>
                                    </div>
                                    <output>{Math.round(entry.score).toLocaleString()} XP</output>
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <UiStatePanel
                            state="empty"
                            icon="leaderboard"
                            compact
                            message={t('thuliumGrowthBoard.empty')}
                        />
                    )}
                </section>
            )}
        </div>
    )
}

export default RankingsPage
