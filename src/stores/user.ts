import { createComputed, createSignal, useSignal } from '../utils/signals.ts'

export interface UserData {
    id?: string | number
    username?: string
    email?: string
    avatar?: string
    [key: string]: unknown
}

function readInitialToken(): string | null {
    if (typeof window === 'undefined') return null
    try {
        return localStorage.getItem('token')
    } catch {
        return null
    }
}

function readStoredUser(): UserData | null {
    if (typeof window === 'undefined') return null
    try {
        const storedUser = localStorage.getItem('user')
        return storedUser ? (JSON.parse(storedUser) as UserData) : null
    } catch {
        try {
            localStorage.removeItem('user')
        } catch {
            // Ignore storage errors in restricted contexts.
        }
        return null
    }
}

export const userToken = createSignal<string | null>(readInitialToken())
export const userDataSignal = createSignal<UserData | null>(null)
export const userLoggedIn = createComputed<boolean>(() => Boolean(userToken.value), [userToken])

export const userStoreActions = {
    setToken(newToken: string | null): void {
        userToken.value = newToken
        if (typeof window === 'undefined') return
        if (newToken) {
            localStorage.setItem('token', newToken)
        } else {
            localStorage.removeItem('token')
        }
    },
    setUser(nextUser: UserData | null): void {
        userDataSignal.value = nextUser
        if (typeof window === 'undefined') return
        if (nextUser) {
            localStorage.setItem('user', JSON.stringify(nextUser))
        } else {
            localStorage.removeItem('user')
        }
    },
    logout(): void {
        userStoreActions.setToken(null)
        userStoreActions.setUser(null)
    },
    init(): void {
        userToken.value = readInitialToken()
        userDataSignal.value = readStoredUser()
    },
}

export function useUserStore() {
    const token = useSignal(userToken)
    const user = useSignal(userDataSignal)
    const isLoggedIn = useSignal(userLoggedIn)

    return {
        token,
        user,
        isLoggedIn,
        ...userStoreActions,
    }
}
