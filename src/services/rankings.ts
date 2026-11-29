const API_BASE_URL: string = (
    (import.meta.env?.VITE_API_BASE_URL as string | undefined) || 'https://api.glowingstone.cn'
).replace(/\/$/, '')

interface LeaderboardEntry {
    rank: number
    name: string
    value: number
}

interface LeaderboardsPayload {
    generatedAt?: number
    rankings?: Partial<Record<'destroy' | 'place' | 'playtime', LeaderboardEntry[]>>
}

export async function getLeaderboards(
    limit = 50,
    server = 'main',
    signal?: AbortSignal
): Promise<LeaderboardsPayload> {
    const normalizedLimit = Math.min(100, Math.max(1, Number(limit) || 50))
    const normalizedServer = server === 'thulium' ? 'thulium' : 'main'
    const params = new URLSearchParams({
        limit: String(normalizedLimit),
        server: normalizedServer,
    })
    const response = await fetch(`${API_BASE_URL}/qo/rankings?${params.toString()}`, {
        cache: 'no-store',
        signal,
    })
    const body = (await response.json().catch(() => ({}))) as LeaderboardsPayload & {
        message?: string
    }
    if (!response.ok) {
        throw new Error(body.message || '榜单加载失败')
    }
    return body
}
