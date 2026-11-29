import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import {
    GROWTH_TRACK_IDS,
    formatSeasonCountdown,
    trackProgressPercent,
} from '@/services/thuliumGrowth.ts'
import './ThuliumGrowthCard.css'

export interface GrowthTrackProgress {
    seasonXp: number
    level: number
    levelStartXp: number
    nextLevelXp: number
    inheritedXp: number
    legacyPoints: number
    legacyLevel: number
}

export interface ThuliumGrowthProfile {
    seasonId?: string
    seasonEndMs?: number
    tracks?: Record<string, GrowthTrackProgress>
    uniqueFoodsSeason?: number
    totalUniqueFoods?: number
    uniqueBiomesSeason?: number
    totalUniqueBiomes?: number
    seasonsParticipated?: number
}

export interface ThuliumGrowthCardProps {
    profile?: ThuliumGrowthProfile | null
    loading?: boolean
    error?: string
}

const TRACK_META: Record<string, { icon: string; labelKey: string }> = {
    mining: { icon: 'construction', labelKey: 'thuliumGrowth.tracks.mining' },
    combat: { icon: 'swords', labelKey: 'thuliumGrowth.tracks.combat' },
    diet: { icon: 'restaurant', labelKey: 'thuliumGrowth.tracks.diet' },
    travel: { icon: 'explore', labelKey: 'thuliumGrowth.tracks.travel' },
}

export function ThuliumGrowthCard({
    profile = null,
    loading = false,
    error = '',
}: ThuliumGrowthCardProps) {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()

    const countdownText = useMemo<string>(() => {
        const info = formatSeasonCountdown(profile?.seasonEndMs ?? 0) as {
            unit: string
            value: number
        }
        if (info.unit === 'days') return t('thuliumGrowth.countdownDays', { count: info.value })
        if (info.unit === 'hours') return t('thuliumGrowth.countdownHours', { count: info.value })
        return t('thuliumGrowth.countdownSoon')
    }, [profile?.seasonEndMs, t])

    const trackCards = useMemo(
        () =>
            GROWTH_TRACK_IDS.map((id: string) => {
                const data: GrowthTrackProgress = profile?.tracks?.[id] || {
                    seasonXp: 0,
                    level: 0,
                    levelStartXp: 0,
                    nextLevelXp: 155,
                    inheritedXp: 0,
                    legacyPoints: 0,
                    legacyLevel: 0,
                }
                const meta = TRACK_META[id]
                return {
                    id,
                    icon: meta.icon,
                    label: t(meta.labelKey),
                    data,
                    percent: trackProgressPercent(data),
                    isMax: data.nextLevelXp <= data.levelStartXp,
                }
            }),
        [profile, t]
    )

    return (
        <section className="panel thulium-growth-card" aria-labelledby="thulium-growth-heading">
            <header className="panel-header">
                <div>
                    <h2 id="thulium-growth-heading" className="panel-title">
                        {t('thuliumGrowth.title')}
                    </h2>
                    <p className="panel-sub">{t('thuliumGrowth.inheritRule')}</p>
                </div>
                {profile?.seasonId && (
                    <div className="growth-season-pills">
                        <span className="pill">
                            {t('thuliumGrowth.seasonLabel', { season: profile.seasonId })}
                        </span>
                        <span className="pill pill-tonal">{countdownText}</span>
                    </div>
                )}
            </header>

            {loading ? (
                <UiStatePanel state="loading" compact message={t('thuliumGrowth.loading')} />
            ) : error ? (
                <UiStatePanel state="error" compact message={error} />
            ) : !profile ? (
                <UiStatePanel state="empty" compact message={t('thuliumGrowth.empty')} />
            ) : (
                <>
                    <div className="growth-tracks-grid">
                        {trackCards.map(track => (
                            <article key={track.id} className="growth-track-item">
                                <div className="growth-track-head">
                                    <span className="growth-track-name">
                                        {isModernUi && (
                                            <span
                                                className="material-symbols-rounded growth-track-icon"
                                                aria-hidden="true"
                                            >
                                                {track.icon}
                                            </span>
                                        )}
                                        <span>{track.label}</span>
                                    </span>
                                    <div className="growth-track-badges">
                                        <span className="growth-level-chip">
                                            {t('thuliumGrowth.levelShort', {
                                                level: track.data.level,
                                            })}
                                        </span>
                                        {track.data.legacyLevel > 0 && (
                                            <span className="growth-legacy-chip">
                                                {t('thuliumGrowth.legacyShort', {
                                                    level: track.data.legacyLevel,
                                                })}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {isModernUi ? (
                                    <md-linear-progress
                                        value={track.percent / 100}
                                        aria-label={track.label}
                                    />
                                ) : (
                                    <div
                                        className="growth-progress-track"
                                        role="progressbar"
                                        aria-valuenow={track.percent}
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                    >
                                        <div
                                            className="growth-progress-fill"
                                            style={{ width: `${track.percent}%` }}
                                        />
                                    </div>
                                )}

                                <div className="growth-track-meta">
                                    <span className="growth-xp-text">
                                        {track.isMax
                                            ? t('thuliumGrowth.xpMax', { xp: track.data.seasonXp })
                                            : `${track.data.seasonXp} / ${track.data.nextLevelXp} XP`}
                                    </span>
                                    {track.data.inheritedXp > 0 && (
                                        <span className="growth-inherited-text">
                                            {t('thuliumGrowth.inheritedXp', {
                                                xp: track.data.inheritedXp,
                                            })}
                                        </span>
                                    )}
                                </div>
                            </article>
                        ))}
                    </div>

                    <footer className="growth-summary-bar">
                        <span>
                            {t('thuliumGrowth.foodsCount', {
                                season: profile.uniqueFoodsSeason ?? 0,
                                total: profile.totalUniqueFoods ?? 0,
                            })}
                        </span>
                        <span>
                            {t('thuliumGrowth.biomesCount', {
                                season: profile.uniqueBiomesSeason ?? 0,
                                total: profile.totalUniqueBiomes ?? 0,
                            })}
                        </span>
                        <span>
                            {t('thuliumGrowth.seasonsCount', {
                                count: profile.seasonsParticipated ?? 0,
                            })}
                        </span>
                    </footer>
                </>
            )}
        </section>
    )
}

export default ThuliumGrowthCard
