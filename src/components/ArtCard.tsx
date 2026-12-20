import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import ColorThief from 'colorthief'
import { useTranslation } from 'react-i18next'
import { fetchAvatarUrl } from '@/services/avatar.ts'
import '@/assets/artcard.css'

interface BrowserColorThief {
    getPalette(img: HTMLImageElement, colorCount?: number, quality?: number): number[][] | null
}

const ColorThiefCtor = ColorThief as unknown as new () => BrowserColorThief

export interface ArtCardProps {
    scale?: number
    appliedCard?: { file_url: string; rarity: number; special: string }
    savedAvatarUrl?: string
}

interface CardStatisticItem {
    label: string
    value: string
}

const LEVEL_DIC: Record<number, string> = {
    1: 'common',
    2: 'uncommon',
    3: 'rare',
    4: 'limited',
}

export function ArtCard({ scale = 1.0, appliedCard, savedAvatarUrl }: ArtCardProps) {
    const { t } = useTranslation()
    const avatarImgRef = useRef<HTMLImageElement | null>(null)

    const [gradient, setGradient] = useState<string>('')
    const [statistics, setStatistics] = useState<CardStatisticItem[]>([])
    const [username, setUsername] = useState<string>('steve')
    const [avatarUrl, setAvatarUrl] = useState<string>('')
    const [level, setLevel] = useState<number>(0)
    const [collection, setCollection] = useState<string>('')
    const [backgroundUrl, setBackgroundUrl] = useState<string>('')

    const textColor = useMemo<string>(() => {
        const r = 0
        const g = 0
        const b = 0
        const brightness = (r * 299 + g * 587 + b * 114) / 1000
        return brightness > 128 ? '#000000' : '#FFFFFF'
    }, [])

    const extractColor = useCallback(() => {
        const img = avatarImgRef.current
        if (!img || !img.complete) return
        try {
            const colorThief = new ColorThiefCtor()
            const palette = colorThief.getPalette(img, 5)
            if (palette && palette.length >= 3) {
                setGradient(
                    `linear-gradient(135deg, rgb(${palette[1].join(',')}), rgb(${palette[2].join(',')}))`
                )
            }
        } catch (error) {
            console.error(error)
        }
    }, [])

    useEffect(() => {
        let cancelled = false

        async function loadArtCard() {
            try {
                const res = await fetch('https://api.qoriginal.vip/qo/authorization/account', {
                    headers: {
                        token: localStorage.getItem('token') || '',
                    },
                })
                const data = (await res.json()) as { username?: string; profile_id?: string }
                if (cancelled) return

                const nextUsername = data.username || 'steve'
                const profileId = data.profile_id || ''
                setUsername(nextUsername)

                void fetchAvatarUrl(nextUsername)
                    .then((url: string | undefined) => {
                        if (!cancelled && url) setAvatarUrl(url)
                    })
                    .catch((error: unknown) => {
                        console.error('Error fetching avatar:', error)
                    })

                const cardRes = await axios.get<{
                    cardId?: number
                    statistic?: Array<Record<string, string>>
                }>(
                    `https://api.qoriginal.vip/qo/authorization/account/card?profileUuid=${encodeURIComponent(profileId)}`
                )
                if (cancelled) return

                const nextCardId = Number(cardRes.data.cardId || 0)
                const rawStats = Array.isArray(cardRes.data.statistic) ? cardRes.data.statistic : []
                setStatistics(
                    rawStats.map(obj => {
                        const key = Object.keys(obj)[0] || '--'
                        return {
                            label: key,
                            value: obj[key] || '0',
                        }
                    })
                )

                if (nextCardId > 0) {
                    const infoRes = await axios.get<{
                        file_url?: string
                        rarity?: number
                        special?: string
                    }>(`https://api.qoriginal.vip/qo/authorization/cards/info?id=${nextCardId}`)
                    if (cancelled) return
                    setBackgroundUrl(infoRes.data.file_url || '')
                    setLevel(Number(infoRes.data.rarity || 0))
                    setCollection(infoRes.data.special || '')
                } else {
                    console.warn('cardId 无效')
                }
            } catch (error) {
                console.error('获取卡片信息失败：', error)
            }
        }

        void loadArtCard()

        return () => {
            cancelled = true
        }
    }, [])

    const previewLevel = appliedCard ? Number(appliedCard.rarity) : level
    const levelClassName = LEVEL_DIC[previewLevel] || ''
    const levelLabelKey = LEVEL_DIC[previewLevel] || 'unknownRarity'
    const previewAvatarUrl = savedAvatarUrl ?? avatarUrl

    return (
        <div
            className="wrapper"
            style={{
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
            }}
        >
            <div className="background" style={{ backgroundImage: `url('${appliedCard?.file_url ?? backgroundUrl}')` }}>
                <div className="top">
                    <div className="section-1" style={{ backgroundImage: gradient }}>
                        {previewAvatarUrl && (
                            <img
                                ref={avatarImgRef}
                                src={previewAvatarUrl}
                                alt={t('playerCard.avatarAlt')}
                                crossOrigin="anonymous"
                                onLoad={extractColor}
                            />
                        )}
                    </div>
                    <div className="section-4">
                        <p className="card-username">{username}</p>
                    </div>
                    <div className="section-1" />
                </div>

                <div className="main">
                    {statistics.map((stat, index) => (
                        <div
                            key={`${stat.label}-${index}`}
                            className="statistics"
                            style={{ color: textColor }}
                        >
                            <p className="card-stat-label">{stat.label}</p>
                            <p>{stat.value}</p>
                        </div>
                    ))}
                </div>

                <div className="information">
                    <p className="card-username">{username}</p>
                    <div className="from">
                        <p>{appliedCard?.special ?? collection}</p>
                    </div>
                    <div className={`level${levelClassName ? ` ${levelClassName}` : ''}`}>
                        <div className="cube" />
                        <p className="card-rarity-label">{t(`cardsPage.${levelLabelKey}`)}</p>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default ArtCard
