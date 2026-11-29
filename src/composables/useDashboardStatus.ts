import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchServerStatus, subscribeServerStatus } from '../services/serverStatus.ts'
import { fetchAvatar } from '../services/avatar.ts'

export interface ServerSlotConfig {
    id: number
    nameKey: string
    description: string
}

export interface DashboardPlayer {
    name: string
    ping?: number
    health?: number
    x?: number | null
    y?: number | null
    z?: number | null
    [key: string]: unknown
}

export interface PlayerAvatarInfo {
    url: string
    special: boolean
}

export interface MsptBarItem {
    index: number
    value: number
    height: number
    className: 'warning' | 'notice' | 'normal'
}

export function useDashboardStatus() {
    const POLLING_INTERVAL = 3000
    const { t, i18n } = useTranslation()

    const servers: ServerSlotConfig[] = useMemo(
        () => [
            { id: 1, nameKey: 'dashboardPage.serverSurvival', description: '/server survival' },
            { id: 4, nameKey: 'dashboardPage.serverCreative', description: '/server creative' },
            { id: 5, nameKey: 'dashboardPage.serverThulium', description: 'Thulium (MC 26.3)' },
        ],
        []
    )

    const [currentServerId, setCurrentServerId] = useState<number>(1)
    const [onlineCount, setOnlineCount] = useState<number>(0)
    const [totalCount, setTotalCount] = useState<number>(0)
    const [msptRaw, setMsptRaw] = useState<number>(0)
    const [msptSamplesRaw, setMsptSamplesRaw] = useState<unknown[]>([])
    const [players, setPlayers] = useState<DashboardPlayer[]>([])
    const [playerAvatars, setPlayerAvatars] = useState<Record<string, PlayerAvatarInfo>>({})
    const [isLoading, setIsLoading] = useState<boolean>(false)
    const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null)
    const [fetchError, setFetchError] = useState<string>('')

    const avatarCacheRef = useRef<Map<string, PlayerAvatarInfo | null>>(new Map())

    const currentServer = useMemo(
        () => servers.find((server) => server.id === currentServerId) || servers[0],
        [servers, currentServerId]
    )

    const serverLoad = useMemo(() => {
        if (!totalCount) return 0
        return Math.min(100, Math.round((onlineCount / totalCount) * 100))
    }, [onlineCount, totalCount])

    function toMilliseconds(value: unknown): number {
        const num = Number(value)
        return Number.isFinite(num) ? Math.max(0, num) : 0
    }

    const msptNumber = useMemo(() => toMilliseconds(msptRaw), [msptRaw])
    const msptSamples = useMemo(() => msptSamplesRaw.map(toMilliseconds), [msptSamplesRaw])

    const msptAverage = useMemo(() => {
        if (!msptSamples.length) return msptNumber
        let sum = 0
        for (const value of msptSamples) {
            sum += value
        }
        return sum / msptSamples.length
    }, [msptSamples, msptNumber])

    const msptChartMax = useMemo(
        () => Math.max(50, msptNumber, ...msptSamples, 1),
        [msptNumber, msptSamples]
    )

    const msptBars: MsptBarItem[] = useMemo(
        () =>
            msptSamples.map((value, index) => ({
                index,
                value,
                height: Math.max(2, (value / msptChartMax) * 100),
                className: value >= 50 ? 'warning' : value > 35 ? 'notice' : 'normal',
            })),
        [msptSamples, msptChartMax]
    )

    const msptPeak = useMemo(() => Math.max(msptNumber, ...msptSamples, 0), [msptNumber, msptSamples])
    const msptLoad = useMemo(
        () => Math.min(100, Math.max(0, Math.round((msptNumber / 50) * 100))),
        [msptNumber]
    )

    const formatMspt = useCallback((value: unknown): string => {
        const num = Number(value) || 0
        return num < 1 ? num.toFixed(3) : num.toFixed(2)
    }, [])

    const performanceState = useMemo(() => {
        if (fetchError) {
            return { label: t('dashboardPage.statusOffline'), className: 'danger' }
        }
        if (msptNumber > 50) {
            return { label: t('dashboardPage.statusHighLoad'), className: 'warning' }
        }
        if (msptNumber > 35) {
            return { label: t('dashboardPage.statusBusy'), className: 'notice' }
        }
        return { label: t('dashboardPage.statusHealthy'), className: 'ok' }
    }, [fetchError, msptNumber, t])

    const lastUpdatedText = useMemo(() => {
        if (!lastUpdatedAt) return t('dashboardPage.waiting')
        return lastUpdatedAt.toLocaleTimeString(i18n.language === 'zh' ? 'zh-CN' : 'en-US', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        })
    }, [lastUpdatedAt, i18n.language, t])

    const statCards = useMemo(
        () => [
            {
                key: 'online',
                label: t('dashboardPage.onlineCount'),
                value: onlineCount,
                helper: t('dashboardPage.onlinePlayers'),
            },
            {
                key: 'total',
                label: t('dashboardPage.totalAccounts'),
                value: totalCount,
                helper: t('dashboardPage.recordedAccounts'),
            },
            {
                key: 'mspt',
                label: 'MSPT',
                value: formatMspt(msptNumber),
                helper: `${msptLoad}% / 50ms`,
                load: msptLoad,
                loadScale: msptLoad / 100,
            },
        ],
        [t, onlineCount, totalCount, formatMspt, msptNumber, msptLoad]
    )

    const formatCoordinate = useCallback((value: unknown): string | number => {
        const num = Number(value)
        return Number.isFinite(num) ? Math.round(num) : '-'
    }, [])

    const formatHealth = useCallback((value: unknown): string => {
        const num = Number(value)
        return Number.isFinite(num) ? num.toFixed(1) : '-'
    }, [])

    const getPlayerAvatar = useCallback(async (name: string): Promise<PlayerAvatarInfo | null> => {
        if (!name) return null
        if (avatarCacheRef.current.has(name)) {
            return avatarCacheRef.current.get(name) ?? null
        }
        try {
            const data = await fetchAvatar(name)
            const avatar: PlayerAvatarInfo | null = data?.url
                ? { url: data.url, special: data.special === true }
                : null
            avatarCacheRef.current.set(name, avatar)
            return avatar
        } catch (error) {
            console.error('Error fetching avatar:', error)
            avatarCacheRef.current.set(name, null)
            return null
        }
    }, [])

    const syncPlayerAvatars = useCallback(
        async (playerList: DashboardPlayer[]) => {
            const entries = await Promise.all(
                playerList.map(
                    async (player): Promise<[string, PlayerAvatarInfo | null]> => [
                        player.name,
                        await getPlayerAvatar(player.name),
                    ]
                )
            )
            const nextMap: Record<string, PlayerAvatarInfo> = {}
            for (const [name, avatar] of entries) {
                if (name && avatar?.url) {
                    nextMap[name] = avatar
                }
            }
            setPlayerAvatars(nextMap)
        },
        [getPlayerAvatar]
    )

    const selectServer = useCallback((serverId: number) => {
        setCurrentServerId((prev) => {
            if (prev === serverId) return prev
            setIsLoading(true)
            return serverId
        })
    }, [])

    useEffect(() => {
        let cancelled = false
        let errorCount = 0
        let fallbackPollingTimer = 0
        let lastHadTimestamp = false

        const applyStatusResult = (result: any) => {
            if (cancelled) return
            setOnlineCount(Number(result.onlinecount || 0))
            setTotalCount(Number(result.totalcount || 0))
            const rawMspt = Number(result.mspt_3s ?? result.mspt ?? 0)
            setMsptRaw(rawMspt)
            setMsptSamplesRaw(Array.isArray(result.recent60) ? result.recent60 : [])
            const nextPlayers: DashboardPlayer[] = Array.isArray(result.players)
                ? result.players
                : []
            setPlayers(nextPlayers)
            void syncPlayerAvatars(nextPlayers)
            setLastUpdatedAt(new Date())
            lastHadTimestamp = true
            setFetchError('')
            setIsLoading(false)
            errorCount = 0
        }

        const handleStreamError = () => {
            if (cancelled) return
            errorCount += 1
            if (!lastHadTimestamp || errorCount >= 3) {
                setFetchError(t('dashboardPage.statusSyncFailed'))
            }
            if (errorCount >= 3 && !fallbackPollingTimer) {
                fallbackPollingTimer = window.setInterval(async () => {
                    try {
                        const result = await fetchServerStatus(currentServerId)
                        applyStatusResult(result)
                    } catch {
                        // Retain current UI state on transient network error.
                    }
                }, POLLING_INTERVAL)
            }
        }

        const subscription = subscribeServerStatus(currentServerId, {
            onOpen: () => {
                if (fallbackPollingTimer) {
                    window.clearInterval(fallbackPollingTimer)
                    fallbackPollingTimer = 0
                }
            },
            onMessage: applyStatusResult,
            onError: handleStreamError,
        })

        return () => {
            cancelled = true
            subscription?.close()
            if (fallbackPollingTimer) {
                window.clearInterval(fallbackPollingTimer)
            }
        }
    }, [currentServerId, syncPlayerAvatars, t])

    return {
        t,
        POLLING_INTERVAL,
        currentServer,
        currentServerId,
        fetchError,
        formatCoordinate,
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
        totalCount,
    }
}
