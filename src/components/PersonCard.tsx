import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { notificationActions } from '@/stores/notification.ts'
import { post } from '@/utils/request.js'
import './PersonCard.css'

const API_BASE_URL: string =
    (import.meta.env?.VITE_API_BASE_URL as string | undefined) || 'https://api.qoriginal.vip'

interface AccountCheckResponse {
    error?: number
    username?: string
    playtime?: number
}

interface GameLoginResponse {
    result?: boolean
    token?: string
}

export function PersonCard() {
    const { t } = useTranslation()
    const [username, setUsername] = useState<string>(() => localStorage.getItem('username') || '')
    const [token, setToken] = useState<string>(() => localStorage.getItem('token') || '')
    const [password, setPassword] = useState<string>('')
    const [loginstat, setLoginstat] = useState<boolean>(false)
    const [playtime, setPlaytime] = useState<number>(0)

    useEffect(() => {
        let cancelled = false
        if (!username || !token) return undefined

        void fetch(`${API_BASE_URL}/qo/authorization/account`, {
            headers: {
                token,
            },
        })
            .then((res) => res.json() as Promise<AccountCheckResponse>)
            .then((data) => {
                if (cancelled) return
                if (data.error === 3 || data.error === 1) {
                    setLoginstat(false)
                    return
                }
                setLoginstat(true)
                if (data.username) setUsername(data.username)
                if (typeof data.playtime === 'number') setPlaytime(data.playtime)
            })
            .catch(() => {
                if (!cancelled) {
                    setLoginstat(false)
                }
            })

        return () => {
            cancelled = true
        }
    }, [token, username])

    const logout = () => {
        setLoginstat(false)
        localStorage.removeItem('username')
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        setToken('')
    }

    const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        try {
            const result = (await post(`${API_BASE_URL}/qo/game/login`, {
                username,
                password,
                web: true,
                clientId: 'qcommunity',
            })) as GameLoginResponse
            if (result.result === true && result.token) {
                localStorage.removeItem('user')
                localStorage.setItem('username', username)
                localStorage.setItem('token', result.token)
                setToken(result.token)
                setLoginstat(true)
            } else {
                notificationActions.error(t('legacyPersonal.loginFailed'))
            }
        } catch (error) {
            const err = error as Error
            console.error('登录请求发生错误:', err.message)
            notificationActions.error(t('legacyPersonal.loginRequestFailed'))
        }
    }

    return (
        <div className="personal">
            <h1 className="username">{loginstat ? username : t('legacyPersonal.login')}</h1>
            {loginstat ? <p>{t('legacyPersonal.played', { count: playtime })}</p> : null}
            {loginstat ? (
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Link className="link" to="/account">
                        {t('legacyPersonal.account')}
                    </Link>
                    <button type="button" className="link" onClick={logout}>
                        {t('legacyPersonal.logout')}
                    </button>
                </div>
            ) : (
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <form onSubmit={handleLogin} autoComplete="off" className="login-container">
                        <input
                            type="text"
                            value={username}
                            placeholder={t('legacyPersonal.username')}
                            onChange={(event) => setUsername(event.target.value)}
                            required
                        />
                        <input
                            type="password"
                            value={password}
                            placeholder={t('legacyPersonal.password')}
                            onChange={(event) => setPassword(event.target.value)}
                            required
                        />
                        <Link to="/register">{t('legacyPersonal.noAccount')}</Link>
                        <button type="submit">{t('legacyPersonal.login')}</button>
                    </form>
                </div>
            )}
        </div>
    )
}

export default PersonCard
