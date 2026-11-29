const API_BASE_URL: string =
    (import.meta.env?.VITE_API_BASE_URL as string | undefined) || 'https://api.qoriginal.vip'
const AVATAR_IMAGE_PATH = '/qo/download/avatar/image'

export interface AvatarPayload {
    name: string
    url: string
    key?: string
    special: boolean
    [key: string]: unknown
}

export function getAvatarImageUrl(name: string): string {
    return `${API_BASE_URL}${AVATAR_IMAGE_PATH}?name=${encodeURIComponent(name)}`
}

export function getSpecialAvatarImageUrl(key: string): string {
    return `${API_BASE_URL}${AVATAR_IMAGE_PATH}?key=${encodeURIComponent(key)}`
}

function isCachedAvatarUrl(url: unknown): url is string {
    return typeof url === 'string' && url.includes(AVATAR_IMAGE_PATH)
}

export async function fetchAvatar(name: string): Promise<AvatarPayload | null> {
    const normalizedName = name?.trim()
    if (!normalizedName) {
        return null
    }

    const response = await fetch(
        `${API_BASE_URL}/qo/download/avatar?name=${encodeURIComponent(normalizedName)}`
    )
    if (!response.ok) {
        throw new Error(`Avatar request failed with HTTP ${response.status}`)
    }

    const data = (await response.json()) as {
        name?: string
        url?: string
        key?: string
        special?: boolean
        [key: string]: unknown
    }
    const isSpecial = data?.special === true
    if (!data?.url && !data?.key && !isSpecial) {
        return null
    }

    let url = data.url || ''
    if (isSpecial && data.key) {
        url = getSpecialAvatarImageUrl(data.key)
    } else if (!isSpecial && isCachedAvatarUrl(url)) {
        url = getAvatarImageUrl(normalizedName)
    }

    return {
        ...data,
        name: data.name || normalizedName,
        url,
        special: isSpecial,
    }
}

export async function fetchAvatarUrl(name: string): Promise<string | undefined> {
    return (await fetchAvatar(name))?.url
}
