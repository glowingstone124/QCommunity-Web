import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchAvatarUrl } from '@/services/avatar.ts'
import './OnlinePlayerCard.css'

const avatarCache = new Map<string, string>()

export interface OnlinePlayerSummary {
    name: string
    ping?: number
    health?: number
    x?: number
    y?: number
    z?: number
}

export interface OnlinePlayerCardProps {
    player: OnlinePlayerSummary
}

export function OnlinePlayerCard({ player }: OnlinePlayerCardProps) {
    const { t } = useTranslation()
    const [isExpanded, setIsExpanded] = useState<boolean>(false)
    const [avatar, setAvatar] = useState<string>(() => avatarCache.get(player.name) || '')

    useEffect(() => {
        let cancelled = false

        async function loadAvatar() {
            const cached = avatarCache.get(player.name)
            if (cached) {
                if (!cancelled) setAvatar(cached)
                return
            }
            try {
                const url = await fetchAvatarUrl(player.name)
                if (url) {
                    avatarCache.set(player.name, url)
                    if (!cancelled) setAvatar(url)
                }
            } catch (error) {
                console.error('Error fetching avatar:', error)
            }
        }

        void loadAvatar()
        const timer = window.setInterval(() => {
            void loadAvatar()
        }, 1000)

        return () => {
            cancelled = true
            window.clearInterval(timer)
        }
    }, [player.name])

    return (
        <button
            type="button"
            className="online-player-card card"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded(prev => !prev)}
        >
            <span className="header">
                <div className="info">
                    <img className="avatar" src={avatar} alt={t('legacyPlayer.avatarAlt')} />
                    <p className="name">{player.name}</p>
                </div>
            </span>

            {isExpanded && (
                <div className="details">
                    <p>{t('legacyPlayer.ping', { value: player.ping })}</p>
                    <p>{t('legacyPlayer.health', { value: player.health })}</p>
                    <p>{t('legacyPlayer.position', { x: player.x, y: player.y, z: player.z })}</p>
                </div>
            )}
        </button>
    )
}

export default OnlinePlayerCard
