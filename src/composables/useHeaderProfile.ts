import { useCallback, useEffect, useState } from 'react'
import { fetchAvatar } from '../services/avatar.ts'
import { fetchSessionAccount } from '../services/accountSession.ts'
import { redirectInvalidSession, SessionExpiredError } from '../utils/authSession.js'
import { useSignal } from '../utils/signals.ts'
import { resolvedTheme, type ResolvedTheme } from './useUiPreferences.ts'

export function useThemePreference(): ResolvedTheme {
    return useSignal(resolvedTheme)
}

export function useHeaderProfile() {
    const [username, setUsername] = useState<string>(() => localStorage.getItem('username') || '')
    const [token] = useState<string>(() => localStorage.getItem('token') || '')
    const [loggedIn, setLoggedIn] = useState<boolean>(false)
    const [playtime, setPlaytime] = useState<number>(0)
    const [avatarUrl, setAvatarUrl] = useState<string>('https://example.com/avatar.jpg')
    const theme = useSignal(resolvedTheme)

    const getAvatar = useCallback(async (name: string) => {
        try {
            const avatar = await fetchAvatar(name)
            if (avatar?.special === true) {
                setAvatarUrl(avatar.url || '')
                return
            }
            if (avatar?.url) {
                setAvatarUrl(avatar.url)
            }
        } catch (error) {
            console.error('获取头像失败:', error)
        }
    }, [])

    useEffect(() => {
        let cancelled = false

        const loadProfile = async () => {
            if (!token) {
                setUsername('')
                void getAvatar('steve')
                return
            }

            try {
                const data = await fetchSessionAccount(token)
                if (cancelled || localStorage.getItem('token') !== token) return

                setLoggedIn(true)
                setUsername(data.username)
                setPlaytime(Number(data.playtime || 0))
                void getAvatar(data.username)
            } catch (error) {
                if (cancelled) return
                if (error instanceof SessionExpiredError) {
                    setLoggedIn(false)
                    setUsername('')
                    redirectInvalidSession(token)
                    return
                }
                console.error('获取账户信息失败:', error)
                setUsername('')
                void getAvatar('steve')
            }
        }

        void loadProfile()

        return () => {
            cancelled = true
        }
    }, [token, getAvatar])

    return {
        avatarUrl,
        loggedIn,
        playtime,
        theme,
        username,
    }
}
