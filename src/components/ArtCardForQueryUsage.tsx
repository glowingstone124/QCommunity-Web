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

export interface ArtCardForQueryUsageProps {
    scale?: number
    username: string
    onReady?: () => void
}

interface CardStatisticItem {
    label: string
    value: string
}

const LEVEL_COLORS: Record<number, string> = {
    1: '#47c9da',
    2: '#55CE85',
    3: '#f10d0d',
    4: '#ff9800',
}

const LEVEL_DESC: Record<number, string> = {
    1: 'common',
    2: 'uncommon',
    3: 'rare',
    4: 'limited',
}

export function ArtCardForQueryUsage({
    scale = 1.0,
    username,
    onReady,
}: ArtCardForQueryUsageProps) {
    const { t } = useTranslation()
    const avatarImgRef = useRef<HTMLImageElement | null>(null)
    const onReadyRef = useRef(onReady)
    useEffect(() => {
        onReadyRef.current = onReady
    }, [onReady])

    const [statistics, setStatistics] = useState<CardStatisticItem[]>([])
    const [avatarUrl, setAvatarUrl] = useState<string>('')
    const [gradient, setGradient] = useState<string>('')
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
                setGradient(`linear-gradient(135deg, rgb(${palette[1].join(',')}), rgb(${palette[2].join(',')}))`)
            }
        } catch (error) {
            console.error(error)
        }
    }, [])

    useEffect(() => {
        if (!username || username.trim() === '') return undefined
        let cancelled = false

        async function loadCardDetails() {
            try {
                const registryRes = await fetch(
                    `https://api.qoriginal.vip/qo/download/registry?name=${encodeURIComponent(username)}`
                )
                const registryData = (await registryRes.json()) as { profile_id?: string }
                const profileId = registryData.profile_id || ''

                void fetchAvatarUrl(username)
                    .then((url: string | undefined) => {
                        if (!cancelled && url) {
                            setAvatarUrl(url)
                        }
                    })
                    .catch((error: unknown) => {
                        console.error('Error fetching avatar:', error)
                    })

                if (!profileId) return
                const cardRes = await axios.get<{ cardId?: number; statistic?: Array<Record<string, string>> }>(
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
                    console.warn('cardId invalid')
                }
            } catch (error) {
                console.error('Failed to load query card:', error)
            }
        }

        void loadCardDetails()

        return () => {
            cancelled = true
        }
    }, [username])

    useEffect(() => {
        if (avatarUrl && backgroundUrl && statistics.length > 0) {
            const frame = window.requestAnimationFrame(() => {
                onReadyRef.current?.()
            })
            return () => window.cancelAnimationFrame(frame)
        }
        return undefined
    }, [avatarUrl, backgroundUrl, statistics])

    const levelColor = LEVEL_COLORS[level] || '#9e9e9e'
    const levelDescKey = LEVEL_DESC[level] || 'unknownRarity'

    return (
        <div
            className="wrapper"
            style={{
                transform: `scale(${scale})`,
                transformOrigin: 'left top',
            }}
        >
            <div className="background" style={{ backgroundImage: `url('${backgroundUrl}')` }}>
                <div className="top">
                    <div className="section-1" style={{ backgroundImage: gradient }}>
                        {avatarUrl && (
                            <img
                                ref={avatarImgRef}
                                src={avatarUrl}
                                alt={t('playerCard.avatarAlt')}
                                crossOrigin="anonymous"
                                onLoad={() => {
                                    extractColor()
                                }}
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
                        <div key={`${stat.label}-${index}`} className="statistics" style={{ color: textColor }}>
                            <p className="card-stat-label">{stat.label}</p>
                            <p>{stat.value}</p>
                        </div>
                    ))}
                </div>

                <div className="information">
                    <p className="card-username">{username}</p>
                    <div className="from">
                        <p>{collection}</p>
                    </div>
                    <div className="level">
                        <div className="cube" style={{ background: levelColor }} />
                        <p className="card-rarity-label" style={{ color: levelColor }}>
                            {t(`cardsPage.${levelDescKey}`)}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default ArtCardForQueryUsage
