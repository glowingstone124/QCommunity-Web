import { useMemo, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import './FallenLiveStatus.css'

export interface FallenLivePlayer {
    name: string
    online: boolean
}

export interface FallenLiveTeam {
    team: string
    score: number
    eliminated?: boolean
    players?: FallenLivePlayer[]
}

export interface FallenActivityStatus {
    active?: boolean
    phase?: string
    remainingMillis?: number
    stale?: boolean
    teams?: FallenLiveTeam[]
}

export interface FallenLiveStatusProps {
    status: FallenActivityStatus
    locale?: string
}

interface LocalizedCopy {
    zh: string
    en: string
}

interface TeamDetails {
    name: LocalizedCopy
    location: LocalizedCopy
    accent: string
}

const TEAM_DETAILS: Record<string, TeamDetails> = {
    A: {
        name: { zh: '旧城同盟', en: 'Old City Alliance' },
        location: { zh: '旧主城 + 芙岛', en: 'Old Spawn + Fu Island' },
        accent: '#b85f4a',
    },
    B: {
        name: { zh: '主城守望', en: 'Main City' },
        location: { zh: '主城', en: 'Main City' },
        accent: '#3978c5',
    },
    C: {
        name: { zh: '锡城联合', en: 'Tin City Union' },
        location: { zh: '锡城及周边区域', en: 'Tin City and surroundings' },
        accent: '#3e9867',
    },
}

function localizedText(value: LocalizedCopy, locale: string): string {
    if (locale === 'en') {
        return value.en || value.zh || ''
    }
    return value.zh || ''
}

export function FallenLiveStatus({ status, locale = 'zh' }: FallenLiveStatusProps) {
    const { t } = useTranslation()

    const phaseLabel = useMemo(() => {
        const labels: Record<string, string> = {
            DEPLOYMENT: t('collapsePage.phaseDeployment'),
            ACTIVE: t('collapsePage.phaseActive'),
            OVERTIME: t('collapsePage.phaseOvertime'),
        }
        return (status.phase && labels[status.phase]) || status.phase || ''
    }, [status.phase, t])

    const remainingTime = useMemo(() => {
        let seconds = Math.max(0, Math.floor(Number(status.remainingMillis || 0) / 1000))
        const days = Math.floor(seconds / 86400)
        seconds %= 86400
        const hours = Math.floor(seconds / 3600)
        seconds %= 3600
        const minutes = Math.floor(seconds / 60)
        seconds %= 60
        const clock = [hours, minutes, seconds].map((v) => String(v).padStart(2, '0')).join(':')
        return days > 0 ? `${t('collapsePage.days', { count: days })} ${clock}` : clock
    }, [status.remainingMillis, t])

    const teams = useMemo(() => {
        const list = Array.isArray(status.teams) ? [...status.teams] : []
        list.sort((left, right) => left.team.localeCompare(right.team))
        return list.map((team) => {
            const details: TeamDetails = TEAM_DETAILS[team.team] || {
                name: { zh: `${team.team} 阵营`, en: `Team ${team.team}` },
                location: { zh: '', en: '' },
                accent: '#d36649',
            }
            const players = Array.isArray(team.players) ? [...team.players] : []
            players.sort(
                (left, right) =>
                    Number(right.online) - Number(left.online) ||
                    left.name.localeCompare(right.name)
            )
            return {
                ...team,
                details,
                players,
            }
        })
    }, [status.teams])

    return (
        <section className="live-status" aria-live="polite">
            <header className="live-toolbar">
                <div className="live-state">
                    <span
                        className={`live-dot${status.stale ? ' is-stale' : ''}`}
                        aria-hidden="true"
                    />
                    <div>
                        <strong>
                            {status.stale ? t('collapsePage.connectionStale') : t('collapsePage.live')}
                        </strong>
                        <small>{phaseLabel}</small>
                    </div>
                </div>
                <div className="countdown">
                    <small>{t('collapsePage.timeRemaining')}</small>
                    <strong>{remainingTime}</strong>
                </div>
            </header>

            {status.stale ? (
                <p className="stale-notice" role="status">
                    {t('collapsePage.staleNotice')}
                </p>
            ) : null}

            <div className="live-team-grid">
                {teams.map((team) => {
                    const onlineCount = team.players.filter((player) => player.online).length
                    const style = { '--team-accent': team.details.accent } as CSSProperties
                    return (
                        <article
                            key={team.team}
                            className={`live-team${team.eliminated ? ' is-eliminated' : ''}`}
                            style={style}
                        >
                            <header className="team-heading">
                                <div>
                                    <h2>
                                        {localizedText(team.details.name, locale)} ({team.team})
                                    </h2>
                                    <p>{localizedText(team.details.location, locale)}</p>
                                </div>
                                <div className="team-score">
                                    <strong>{team.score}</strong>
                                    <small>{t('collapsePage.points')}</small>
                                </div>
                            </header>

                            <div className="roster-heading">
                                <span>{t('collapsePage.roster')}</span>
                                <span>
                                    {onlineCount} / {team.players.length} {t('collapsePage.online')}
                                </span>
                            </div>

                            {team.players.length ? (
                                <ul className="player-list">
                                    {team.players.map((player) => (
                                        <li
                                            key={player.name}
                                            className={player.online ? 'is-online' : undefined}
                                        >
                                            <span className="player-state" aria-hidden="true" />
                                            <span>{player.name}</span>
                                            <small>
                                                {player.online
                                                    ? t('collapsePage.online')
                                                    : t('collapsePage.offline')}
                                            </small>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="empty-roster">{t('collapsePage.noMembers')}</p>
                            )}

                            {team.eliminated ? (
                                <div className="eliminated-mark">
                                    {t('collapsePage.eliminated')}
                                </div>
                            ) : null}
                        </article>
                    )
                })}
            </div>
        </section>
    )
}

export default FallenLiveStatus
