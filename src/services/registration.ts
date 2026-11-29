const API_BASE_URL: string = (
    (import.meta.env?.VITE_API_BASE_URL as string | undefined) || 'https://api.glowingstone.cn'
).replace(/\/$/, '')

export interface RegistrationApiError extends Error {
    status?: number
    code?: string
    field?: string
    data?: Record<string, unknown>
}

async function request<T = any>(path: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options.headers,
        },
    })
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>
    if (!response.ok) {
        const error: RegistrationApiError = new Error(
            (typeof body.message === 'string' && body.message) || '请求失败，请稍后再试'
        )
        error.status = response.status
        error.code = typeof body.code === 'string' ? body.code : ''
        error.field = typeof body.field === 'string' ? body.field : ''
        error.data = body
        throw error
    }
    return body as T
}

export function getRegistrationVerificationMethods() {
    return request('/qo/registration/verification-methods')
}

export function startRegistrationQuiz(name: string, uid: number) {
    return request('/qo/registration/quiz/session', {
        method: 'POST',
        body: JSON.stringify({ name, uid }),
    })
}

export function submitRegistrationQuiz(
    sessionId: string,
    name: string,
    uid: number,
    answers: number[]
) {
    return request('/qo/registration/quiz/submit', {
        method: 'POST',
        body: JSON.stringify({ sessionId, name, uid, answers }),
    })
}

export function startMinecraftRegistration(name: string, uid: number) {
    return request('/qo/registration/minecraft/session', {
        method: 'POST',
        body: JSON.stringify({ name, uid }),
    })
}

export function getMinecraftRegistrationStatus(sessionId: string, name: string, uid: number) {
    return request('/qo/registration/minecraft/status', {
        method: 'POST',
        body: JSON.stringify({ sessionId, name, uid }),
    })
}

export function registerAccount(
    name: string,
    uid: number,
    password: string,
    verificationToken: string,
    verificationMethod = 'quiz'
) {
    return request('/qo/upload/registry', {
        method: 'POST',
        body: JSON.stringify({
            name,
            uid,
            password,
            verificationMethod,
            verificationToken,
        }),
    })
}
