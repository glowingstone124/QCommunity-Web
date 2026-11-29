import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CAS_TOKEN_KEY, grantServiceTicket } from '../utils/casPortal.js'
import { prepareQhubCallback } from '../utils/casCallback.js'

const API_BASE_URL: string =
    (import.meta.env?.VITE_API_BASE_URL as string | undefined) || 'https://api.qoriginal.vip'

export interface UseCasPortalOptions {
    username: string
    password: string
    setPassword: (value: string) => void
    isCallback: boolean
    qqMode: boolean
}

export function useCasPortal({
    username,
    password,
    setPassword,
    isCallback,
    qqMode,
}: UseCasPortalOptions) {
    const location = useLocation()
    const { t } = useTranslation()
    const [errorMessage, setErrorMessage] = useState<string>('')
    const [loading, setLoading] = useState<boolean>(false)
    const loadingRef = useRef<boolean>(false)

    const targetService = useMemo<string>(() => {
        const params = new URLSearchParams(location.search)
        const service = params.get('service')
        return service && service.trim()
            ? service.trim()
            : prepareQhubCallback(window.location.origin, '/')
    }, [location.search])

    const ssoServiceDisplay = useMemo<string>(() => {
        try {
            const service = new URL(targetService)
            return service.origin + service.pathname
        } catch {
            return targetService
        }
    }, [targetService])

    const completeLogin = useCallback(
        async (token: string): Promise<void> => {
            try {
                const redirect = await grantServiceTicket(API_BASE_URL, token, targetService)
                localStorage.setItem(CAS_TOKEN_KEY, token)
                window.location.replace(redirect)
            } catch (error) {
                const err = error as Error & { status?: number }
                if (err.status === 401 || err.status === 403) {
                    localStorage.removeItem(CAS_TOKEN_KEY)
                }
                setErrorMessage(err.message || t('loginPage.err_network'))
                throw err
            }
        },
        [targetService, t]
    )

    const login = useCallback(async (): Promise<void> => {
        if (loadingRef.current) return
        loadingRef.current = true
        setLoading(true)
        setErrorMessage('')
        try {
            const response = await fetch(`${API_BASE_URL}/qo/game/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password, web: true }),
            })
            const data = (await response.json()) as { result?: boolean; token?: string }
            if (!response.ok || !data.result || !data.token) {
                throw new Error(t('loginPage.err_user'))
            }
            await completeLogin(data.token)
        } catch (error) {
            const err = error as Error
            setErrorMessage(err.message || t('loginPage.err_network'))
        } finally {
            setPassword('')
            loadingRef.current = false
            setLoading(false)
        }
    }, [username, password, completeLogin, setPassword, t])

    useEffect(() => {
        if (isCallback || qqMode) return
        const token = localStorage.getItem(CAS_TOKEN_KEY)
        if (!token) return
        let cancelled = false
        void Promise.resolve()
            .then(() => {
                if (cancelled) return
                setLoading(true)
                return completeLogin(token)
            })
            .catch(() => {
                // Show the portal for a fresh login.
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false)
                }
            })
        return () => {
            cancelled = true
        }
    }, [isCallback, qqMode, completeLogin])

    return {
        targetService,
        ssoServiceDisplay,
        errorMessage,
        setErrorMessage,
        loading,
        completeLogin,
        login,
    }
}
