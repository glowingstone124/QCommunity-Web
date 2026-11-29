import { isInvalidSessionResponse, SessionExpiredError } from '../utils/authSession.js'

const API_BASE_URL: string = (
    (import.meta.env?.VITE_API_BASE_URL as string | undefined) || 'https://api.qoriginal.vip'
).replace(/\/$/, '')

export interface SessionAccountPayload {
    username: string
    playtime?: number
    profile_id?: string
    uid?: number | string
    account_type?: string
    error?: unknown
    [key: string]: unknown
}

export async function fetchSessionAccount(token: string): Promise<SessionAccountPayload> {
    const response = await fetch(`${API_BASE_URL}/qo/authorization/account`, {
        cache: 'no-store',
        headers: { token },
    })
    if (response.status === 401) throw new SessionExpiredError()
    const account = (await response.json()) as SessionAccountPayload
    if (isInvalidSessionResponse(response.status, account)) throw new SessionExpiredError()
    if (!response.ok) throw new Error(`Account lookup failed: ${response.status}`)
    if (!account?.username?.trim() || account.error) {
        throw new Error('Could not identify the signed-in account')
    }
    return account
}
