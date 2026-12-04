const API_BASE_URL: string = (
    (import.meta.env?.VITE_API_BASE_URL as string | undefined) || 'https://api.qoriginal.vip'
).replace(/\/$/, '')

export const GROWTH_TRACK_IDS = ['mining', 'combat', 'ore'] as const
export type GrowthTrackId = (typeof GROWTH_TRACK_IDS)[number]

export interface GrowthTrackStats {
    seasonXp: number
    level: number
    levelStartXp: number
    nextLevelXp: number
}

export interface NormalizedGrowthProfile {
    exists: boolean
    username: string
    seasonId: string
    seasonStartMs: number
    seasonEndMs: number
    tracks: Record<GrowthTrackId, GrowthTrackStats>
    career: GrowthTrackStats
}

interface GrowthLeaderboardEntry {
    username: string
    rank: number
    miningLevel: number
    combatLevel: number
    oreLevel: number
    careerLevel: number
    score: number
}

export function trackProgressPercent(track: Partial<GrowthTrackStats> | null | undefined): number {
    if (!track) return 0
    const xp = Math.max(0, Number(track.seasonXp) || 0)
    const start = Math.max(0, Number(track.levelStartXp) || 0)
    const next = Math.max(0, Number(track.nextLevelXp) || 0)
    if (next <= start) return 100
    return Math.min(100, Math.max(0, Math.round(((xp - start) / (next - start)) * 100)))
}

export function formatSeasonCountdown(
    seasonEndMs: number,
    nowMs = Date.now()
): { unit: 'soon' | 'days' | 'hours'; value: number } {
    const end = Number(seasonEndMs) || 0
    if (end <= 0) return { unit: 'soon', value: 0 }
    const remaining = Math.max(0, end - nowMs)
    const days = Math.floor(remaining / 86_400_000)
    if (days >= 1) return { unit: 'days', value: days }
    const hours = Math.floor(remaining / 3_600_000)
    if (hours >= 1) return { unit: 'hours', value: hours }
    return { unit: 'soon', value: 0 }
}

export function normalizeGrowthProfile(raw: unknown): NormalizedGrowthProfile {
    const data =
        raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : ({} as Record<string, unknown>)
    const tracksRaw =
        data.tracks && typeof data.tracks === 'object'
            ? (data.tracks as Record<string, Partial<GrowthTrackStats>>)
            : {}
    const tracks = {} as Record<GrowthTrackId, GrowthTrackStats>

    const normalizeTrack = (entry: Partial<GrowthTrackStats>, step: number) => ({
        seasonXp: Math.max(0, Number(entry.seasonXp) || 0),
        level: Math.max(0, Number(entry.level) || 0),
        levelStartXp: Math.max(0, Number(entry.levelStartXp) || 0),
        nextLevelXp: Math.max(0, Number(entry.nextLevelXp) || step),
    })
    for (const id of GROWTH_TRACK_IDS) {
        tracks[id] = normalizeTrack(tracksRaw[id] || {}, 250)
    }

    return {
        exists: data.exists === true,
        username: String(data.username || ''),
        seasonId: String(data.seasonId || ''),
        seasonStartMs: Number(data.seasonStartMs) || 0,
        seasonEndMs: Number(data.seasonEndMs) || 0,
        tracks,
        career: normalizeTrack((data.career || {}) as Partial<GrowthTrackStats>, 500),
    }
}

export async function getThuliumGrowthLeaderboard(
    track = 'overall',
    limit = 20,
    signal?: AbortSignal
): Promise<{
    seasonId: string
    seasonStartMs: number
    seasonEndMs: number
    track: string
    entries: GrowthLeaderboardEntry[]
}> {
    const normalizedTrack = ['overall', ...GROWTH_TRACK_IDS, 'career'].includes(track) ? track : 'overall'
    const normalizedLimit = Math.min(50, Math.max(1, Number(limit) || 20))
    const params = new URLSearchParams({
        track: normalizedTrack,
        limit: String(normalizedLimit),
    })
    const response = await fetch(
        `${API_BASE_URL}/qo/thulium/growth/v2/leaderboard?${params.toString()}`,
        {
            cache: 'no-store',
            signal,
        }
    )
    const body = (await response.json().catch(() => ({}))) as {
        message?: string
        seasonId?: string
        seasonStartMs?: number
        seasonEndMs?: number
        track?: string
        entries?: GrowthLeaderboardEntry[]
    }
    if (!response.ok) {
        throw new Error(body.message || 'Thulium growth leaderboard request failed')
    }
    return {
        seasonId: String(body.seasonId || ''),
        seasonStartMs: Number(body.seasonStartMs) || 0,
        seasonEndMs: Number(body.seasonEndMs) || 0,
        track: String(body.track || normalizedTrack),
        entries: Array.isArray(body.entries) ? body.entries : [],
    }
}

export async function getMyThuliumGrowth(): Promise<NormalizedGrowthProfile | null> {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') || '' : ''
    if (!token) return null
    const response = await fetch(`${API_BASE_URL}/qo/thulium/growth/v2/me`, {
        headers: {
            Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
    })
    if (response.status === 401 || response.status === 403) {
        return null
    }
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown> & {
        message?: string
    }
    if (!response.ok) {
        throw new Error(body.message || 'Thulium growth profile request failed')
    }
    return normalizeGrowthProfile(body)
}

export async function getPlayerThuliumGrowth(
    username: string
): Promise<NormalizedGrowthProfile | null> {
    const normalized = String(username || '').trim()
    if (!normalized) return null
    const response = await fetch(
        `${API_BASE_URL}/qo/thulium/growth/v2/player?name=${encodeURIComponent(normalized)}`,
        {
            cache: 'no-store',
        }
    )
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown> & {
        message?: string
    }
    if (!response.ok) {
        throw new Error(body.message || 'Thulium player growth lookup failed')
    }
    return normalizeGrowthProfile(body)
}
