import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import ArtCardForQueryUsage from '@/components/ArtCardForQueryUsage.tsx'
import UiStatCard from '@/components/ui/UiStatCard.tsx'
import UiStatGrid from '@/components/ui/UiStatGrid.tsx'
import './PlayerCard.css'

export interface PlayerCardProps {
    username: string
    avatar?: string
    banned: boolean
    online: boolean
    qq?: string
    found?: boolean
    playtime?: number
    lastLogin?: number | string | null
    statistics?: Record<string, number | string | null | undefined>
}

export function PlayerCard({
    username,
    avatar,
    banned,
    online,
    qq,
    playtime,
    lastLogin,
    statistics,
}: PlayerCardProps) {
    const { t, i18n } = useTranslation()
    const locale = i18n.resolvedLanguage === 'en' ? 'en' : 'zh'
    const intlLocale = locale === 'zh' ? 'zh-CN' : 'en-US'

    const statusText: string = banned
        ? t('playerCard.frozen')
        : online
          ? t('playerCard.online')
          : t('playerCard.offline')

    const statusClassName: string = banned
        ? 'status-banned'
        : online
          ? 'status-online'
          : 'status-offline'

    const playtimeText = useMemo<string>(() => {
        const minutes = Number(playtime || 0)
        if (minutes <= 0) return t('playerCard.noRecord')
        if (minutes < 60) return t('accountOverview.minutes', { count: minutes })
        const hours = Math.floor(minutes / 60)
        const rest = minutes % 60
        return rest
            ? [t('accountOverview.hours', { count: hours }), t('accountOverview.minutes', { count: rest })].join(' ')
            : t('accountOverview.hours', { count: hours })
    }, [playtime, t])

    const lastLoginText = useMemo<string>(() => {
        const rawTimestamp = Number(lastLogin)
        if (!Number.isFinite(rawTimestamp) || rawTimestamp <= 0) return t('playerCard.noRecord')

        const timestamp = rawTimestamp < 1_000_000_000_000 ? rawTimestamp * 1000 : rawTimestamp
        const date = new Date(timestamp)
        if (Number.isNaN(date.getTime())) return t('playerCard.noRecord')

        const formatted = new Intl.DateTimeFormat(intlLocale, {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
        }).format(date)

        return online ? t('playerCard.currentlyOnline', { time: formatted }) : formatted
    }, [lastLogin, intlLocale, online, t])

    const gameStatisticItems = useMemo(() => {
        const statisticValue = (key: string): number => {
            const val = Number(statistics?.[key] ?? 0)
            return Number.isFinite(val) && val > 0 ? val : 0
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

        const formatDamage = (rawDamage: number): string => {
            const damage = rawDamage / 10
            return t('accountOverview.damagePoints', {
                count: damage.toLocaleString(intlLocale, { maximumFractionDigits: 1 }),
            })
        }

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

    const infoItems = useMemo(
        () => [
            { label: t('playerCard.playerId'), value: username || t('common.unknown') },
            { label: t('playerCard.uid'), value: qq || t('playerCard.private') },
            { label: t('accountOverview.playtime'), value: playtimeText },
            { label: t('playerCard.lastOnline'), value: lastLoginText },
            { label: t('playerCard.accountStatus'), value: banned ? t('playerCard.frozen') : t('playerCard.normal') },
        ],
        [username, qq, playtimeText, lastLoginText, banned, t]
    )

    return (
        <article className="player-info">
            <header className="profile-header">
                <img
                    src={avatar}
                    alt={t('playerCard.avatarAlt')}
                    className="avatar"
                    crossOrigin="anonymous"
                />
                <div className="profile-title">
                    <h2>{username}</h2>
                    <span className={`status-pill ${statusClassName}`}>{statusText}</span>
                </div>
            </header>

            <section className="content-grid">
                <div className="preview-panel">
                    <div className="preview-frame">
                        <ArtCardForQueryUsage scale={0.42} username={username} />
                    </div>
                </div>

                <div className="detail-panel">
                    <div className="section-heading">
                        <h3>{t('playerCard.info')}</h3>
                        <p>{t('playerCard.infoDescription')}</p>
                    </div>

                    <UiStatGrid columns={2} className="player-info-grid">
                        {infoItems.map(item => (
                            <UiStatCard
                                key={item.label}
                                label={item.label}
                                value={item.value}
                                rolling={false}
                            />
                        ))}
                    </UiStatGrid>

                    <div className="section-heading game-statistics-heading">
                        <h3>{t('playerCard.statistics')}</h3>
                    </div>

                    <UiStatGrid columns={2} className="player-info-grid">
                        {gameStatisticItems.map(item => (
                            <UiStatCard key={item.label} label={item.label} value={item.value} />
                        ))}
                    </UiStatGrid>
                </div>
            </section>
        </article>
    )
}

export default PlayerCard
