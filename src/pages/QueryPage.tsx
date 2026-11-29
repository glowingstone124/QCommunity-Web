import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import TaFeatureNotice from '@/components/account/TaFeatureNotice.tsx'
import { buildOptionalAuthHeaders, parseTaRestrictedResponse } from '@/utils/taAccess.js'
import PlayerCard from '@/components/PlayerCard.tsx'
import UiPageHeader from '@/components/ui/UiPageHeader.tsx'
import UiSearchField from '@/components/ui/UiSearchField.tsx'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { fetchAvatar } from '@/services/avatar.ts'
import '@/views/QueryView.css'

const DEFAULT_AVATAR = 'https://crafthead.net/avatar/8667ba71b85a4004af54457a9734eed7'

export function QueryPage() {
    const { t } = useTranslation()

    const [inputId, setInputId] = useState<string>('')
    const [queryId, setQueryId] = useState<string>('')
    const [avatarUrl, setAvatarUrl] = useState<string>(DEFAULT_AVATAR)
    const [qq, setQq] = useState<string>('')
    const [online, setOnline] = useState<boolean>(false)
    const [banned, setBanned] = useState<boolean>(false)
    const [found, setFound] = useState<boolean>(false)
    const [searched, setSearched] = useState<boolean>(false)
    const [loading, setLoading] = useState<boolean>(false)
    const [errorMessage, setErrorMessage] = useState<string>('')
    const [taRestrictedMessage, setTaRestrictedMessage] = useState<string>('')
    const [playtime, setPlaytime] = useState<number>(0)
    const [lastLogin, setLastLogin] = useState<number | string | null>(null)
    const [statistics, setStatistics] = useState<Record<string, number | string | null | undefined>>({})
    const [affiliated, setAffiliated] = useState<boolean>(false)
    const [host, setHost] = useState<string>('')

    const requestSeqRef = useRef<number>(0)

    const canSearch = inputId.trim().length > 0 && !loading

    const resetResult = useCallback((): void => {
        setAvatarUrl(DEFAULT_AVATAR)
        setQq('')
        setOnline(false)
        setBanned(false)
        setFound(false)
        setAffiliated(false)
        setHost('')
        setPlaytime(0)
        setLastLogin(null)
        setStatistics({})
        setErrorMessage('')
    }, [])

    const getAvatar = useCallback(async (name: string, requestSeq: number): Promise<void> => {
        try {
            const avatar = await fetchAvatar(name)
            if (requestSeq !== requestSeqRef.current) return
            if (avatar?.special === true) {
                setAvatarUrl(avatar.url || '')
                return
            }
            if (avatar?.url) {
                setAvatarUrl(avatar.url)
            }
        } catch (error) {
            console.error('Error fetching avatar:', error)
        }
    }, [])

    const getPlayer = useCallback(
        async (id: string): Promise<void> => {
            const requestSeq = requestSeqRef.current + 1
            requestSeqRef.current = requestSeq
            setLoading(true)
            setSearched(true)
            resetResult()

            try {
                setTaRestrictedMessage('')
                const response = await fetch(
                    `https://api.glowingstone.cn/qo/download/registry?name=${encodeURIComponent(id)}`,
                    {
                        headers: buildOptionalAuthHeaders({ Accept: 'application/json' }),
                    }
                )
                const data = (await response.json().catch(() => ({}))) as {
                    code?: number
                    affiliated?: boolean
                    host?: string
                    qq?: string
                    online?: boolean
                    frozen?: boolean
                    playtime?: number
                    last_login?: number | string | null
                    statistics?: Record<string, number | string | null | undefined>
                }
                if (requestSeq !== requestSeqRef.current) return

                const taGate = parseTaRestrictedResponse(response.status, data)
                if (taGate.restricted) {
                    setTaRestrictedMessage(taGate.message || t('queryPage.taRestrictedFallback'))
                    setErrorMessage('')
                    return
                }

                if (data.code === 1) {
                    setFound(false)
                    return
                }

                if (data.affiliated === true) {
                    setAffiliated(true)
                    setFound(true)
                    setHost(data.host || '')
                    return
                }

                setFound(true)
                setQq(data.qq || '')
                setOnline(data.online === true)
                setBanned(data.frozen === true)
                setPlaytime(data.playtime || 0)
                setLastLogin(data.last_login ?? null)
                setStatistics(data.statistics || {})
                await getAvatar(id, requestSeq)
            } catch (error) {
                if (requestSeq !== requestSeqRef.current) return
                console.error('Error fetching query:', error)
                setErrorMessage(t('queryPage.loadFailed'))
            } finally {
                if (requestSeq === requestSeqRef.current) {
                    setLoading(false)
                }
            }
        },
        [getAvatar, resetResult, t]
    )

    const debounceTimerRef = useRef<number>(0)

    useEffect(() => {
        return () => {
            window.clearTimeout(debounceTimerRef.current)
        }
    }, [])

    function handleInputChange(nextValue: string): void {
        setInputId(nextValue)
        window.clearTimeout(debounceTimerRef.current)
        debounceTimerRef.current = window.setTimeout(() => {
            const nextQuery = nextValue.trim()
            if (!nextQuery) return
            setQueryId(nextQuery)
            void getPlayer(nextQuery)
        }, 180)
    }

    function submitSearch(): void {
        window.clearTimeout(debounceTimerRef.current)
        const nextQuery = inputId.trim()
        if (!nextQuery) return
        setQueryId(nextQuery)
        void getPlayer(nextQuery)
    }

    return (
        <div className="query-page page-shell">
            <UiPageHeader
                className="query-page__header"
                title={t('queryPage.title')}
                subtitle={t('queryPage.description')}
            />

            <section className="query-shell">
                <div className="query-panel">
                    <UiSearchField
                        value={inputId}
                        label={t('queryPage.playerId')}
                        placeholder={t('queryPage.placeholder')}
                        onChange={handleInputChange}
                        onSubmit={submitSearch}
                        actions={
                            <UiButton
                                variant="filled"
                                icon="search"
                                loading={loading}
                                disabled={!canSearch}
                                onClick={submitSearch}
                            >
                                {loading ? t('queryPage.searching') : t('queryPage.search')}
                            </UiButton>
                        }
                    />
                </div>

                <section className="result-panel">
                    {!searched ? (
                        <UiStatePanel
                            state="info"
                            icon="person_search"
                            title={t('queryPage.waitingTitle')}
                            message={t('queryPage.waitingDescription')}
                        />
                    ) : loading ? (
                        <UiStatePanel
                            state="loading"
                            title={t('queryPage.loadingTitle')}
                            message={t('queryPage.loadingDescription')}
                        />
                    ) : taRestrictedMessage ? (
                        <TaFeatureNotice
                            title={t('queryPage.taRestrictedTitle')}
                            message={taRestrictedMessage}
                            actionLabel={t('queryPage.goAccountCenter')}
                            actionRoute="/account"
                        />
                    ) : errorMessage ? (
                        <UiStatePanel
                            state="error"
                            title={t('queryPage.failedTitle')}
                            message={errorMessage}
                            actionLabel={t('queryPage.search')}
                            onAction={submitSearch}
                        />
                    ) : !found ? (
                        <UiStatePanel
                            state="empty"
                            icon="person_off"
                            title={t('queryPage.notFoundTitle')}
                            message={t('queryPage.notFound', { id: queryId })}
                        />
                    ) : affiliated ? (
                        <div className="affiliated-result">
                            <div className="result-heading">
                                <span className="result-label">{t('queryPage.affiliated')}</span>
                                <h2>{queryId}</h2>
                                <p>
                                    {t('queryPage.affiliatedDescription', {
                                        host: host || t('queryPage.unknown'),
                                    })}
                                </p>
                            </div>
                            <div className="affiliated-row">
                                <span>{t('queryPage.mainAccount')}</span>
                                <strong>{host || '—'}</strong>
                            </div>
                        </div>
                    ) : (
                        <PlayerCard
                            username={queryId}
                            banned={banned}
                            online={online}
                            qq={qq}
                            found={found}
                            avatar={avatarUrl}
                            playtime={playtime}
                            lastLogin={lastLogin}
                            statistics={statistics}
                        />
                    )}
                </section>
            </section>
        </div>
    )
}

export default QueryPage
