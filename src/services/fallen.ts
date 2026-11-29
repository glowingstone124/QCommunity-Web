const API_BASE_URL: string =
    (import.meta.env?.VITE_API_BASE_URL as string | undefined) || 'https://api.qoriginal.vip'

export interface ApiHttpError extends Error {
    status?: number
    data?: Record<string, unknown>
}

async function publicRequest<T = any>(path: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options.headers,
        },
    })
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>
    if (!response.ok) {
        const error: ApiHttpError = new Error(
            (typeof data.message === 'string' && data.message) || '请求失败，请稍后再试。'
        )
        error.status = response.status
        error.data = data
        throw error
    }
    return data as T
}

async function request<T = any>(path: string, options: RequestInit = {}): Promise<T> {
    const token = localStorage.getItem('token')
    if (!token) {
        const error: ApiHttpError = new Error('请先登录后再选择阵营。')
        error.status = 401
        throw error
    }

    return publicRequest<T>(path, {
        ...options,
        headers: {
            Authorization: `Bearer ${token}`,
            ...options.headers,
        },
    })
}

export function getFallenTeamSelection(): Promise<any> {
    return request('/qo/authorization/fallen/team')
}

export function selectFallenTeam(team: string): Promise<any> {
    return request('/qo/authorization/fallen/team', {
        method: 'POST',
        body: JSON.stringify({ team }),
    })
}

export function getFallenActivityStatus(): Promise<any> {
    return publicRequest('/qo/fallen/status', { cache: 'no-store' })
}
