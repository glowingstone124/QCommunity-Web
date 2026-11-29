import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AccountOverviewPanel, {
    type FallenSelectionSummary,
    type LoginHistoryEntry,
} from '@/components/account/AccountOverviewPanel.tsx'
import AccountPreferencesPanel from '@/components/account/AccountPreferencesPanel.tsx'
import AccountSidebar from '@/components/account/AccountSidebar.tsx'
import AccountWhitelistPanel from '@/components/account/AccountWhitelistPanel.tsx'
import AccountKotshiPanel, {
    type KotshiChannelBucket,
    type KotshiQuota,
    type KotshiUsageRecord,
    type KotshiUsageSummary,
} from '@/components/account/AccountKotshiPanel.tsx'
import AffiliatedAccountComponent from '@/components/AffiliatedAccountComponent.tsx'
import TaFeatureNotice from '@/components/account/TaFeatureNotice.tsx'
import TaUpgradeCard from '@/components/account/TaUpgradeCard.tsx'
import ThuliumGrowthCard, {
    type ThuliumGrowthProfile,
} from '@/components/account/ThuliumGrowthCard.tsx'
import PlayerCardsListComponent from '@/components/PlayerCardsListComponent.tsx'
import { getMyThuliumGrowth } from '@/services/thuliumGrowth.ts'
import {
    buildOptionalAuthHeaders,
    computeTaUpgradeState,
    normalizeAccountType,
    parseTaRestrictedResponse,
} from '@/utils/taAccess.js'
import { useIpAddressValidation } from '@/composables/useIpAddressValidation.ts'
import { accountTabs } from '@/data/accountCenter'
import { getFallenTeamSelection } from '@/services/fallen.js'
import { notificationActions } from '@/stores/notification.ts'
import '@/views/AccountCenterView.css'

const ACCOUNT_QUERY_TAB_MAP: Record<string, number> = {
    overview: 0,
    whitelist: 1,
    cards: 2,
    affiliated: 3,
    preferences: 4,
    kotshi: 5,
}

function resolveInitialTab(tabQuery: string | null): number {
    const normalized = tabQuery ? tabQuery.trim().toLowerCase() : ''
    if (normalized in ACCOUNT_QUERY_TAB_MAP) {
        return ACCOUNT_QUERY_TAB_MAP[normalized]
    }
    try {
        const stored = Number.parseInt(localStorage.getItem('currentSetting') || '', 10)
        return accountTabs.some((tab: { id: number }) => tab.id === stored) ? stored : 0
    } catch {
        return 0
    }
}

export function AccountCenterPage() {
    const [searchParams] = useSearchParams()
    const navigate = useNavigate()
    const { t } = useTranslation()

    const [currentSetting, setCurrentSetting] = useState<number>(() =>
        resolveInitialTab(searchParams.get('tab'))
    )
    const [username, setUsername] = useState<string>('')
    const [uid, setUid] = useState<number>(0)
    const [playtime, setPlaytime] = useState<number>(0)
    const [statistics, setStatistics] = useState<
        Record<string, number | string | null | undefined>
    >({})
    const [logins, setLogins] = useState<LoginHistoryEntry[]>([])
    const [iplist, setIplist] = useState<string[]>([])
    const [ipAddr, setIpAddr] = useState<string>('')
    const { isValidIp } = useIpAddressValidation(ipAddr)
    const [isSubmittingIp, setIsSubmittingIp] = useState<boolean>(false)
    const [isLoadingIps, setIsLoadingIps] = useState<boolean>(false)
    const [deletingIp, setDeletingIp] = useState<string>('')
    const [ipFeedback, setIpFeedback] = useState<string>('')
    const [ipFeedbackType, setIpFeedbackType] = useState<string>('')
    const [isImmersive, setIsImmersive] = useState<boolean>(true)
    const [isFrozen, setIsFrozen] = useState<boolean | null>(null)
    const [statusHint, setStatusHint] = useState<string>('')
    const [fallenSelection, setFallenSelection] = useState<FallenSelectionSummary | null>(null)

    const [kotshiQueryEnabled, setKotshiQueryEnabled] = useState<boolean>(true)
    const [kotshiQuerySettingLoaded, setKotshiQuerySettingLoaded] = useState<boolean>(false)
    const [kotshiQuerySettingSaving, setKotshiQuerySettingSaving] = useState<boolean>(false)
    const [qbotActiveResponseEnabled, setQbotActiveResponseEnabled] = useState<boolean>(true)
    const [qbotActiveResponseSettingLoaded, setQbotActiveResponseSettingLoaded] =
        useState<boolean>(false)
    const [qbotActiveResponseSettingSaving, setQbotActiveResponseSettingSaving] =
        useState<boolean>(false)
    const [kotshiQuota, setKotshiQuota] = useState<KotshiQuota | null>(null)
    const [kotshiUsage, setKotshiUsage] = useState<KotshiUsageSummary | null>(null)
    const [kotshiRecentUsage, setKotshiRecentUsage] = useState<KotshiUsageRecord[]>([])
    const [kotshiByChannel, setKotshiByChannel] = useState<Record<string, KotshiChannelBucket>>(
        {}
    )
    const [isLoadingKotshi, setIsLoadingKotshi] = useState<boolean>(false)
    const [kotshiFeedback, setKotshiFeedback] = useState<string>('')
    const [kotshiFeedbackType, setKotshiFeedbackType] = useState<string>('')

    const [accountType, setAccountType] = useState<string>('qo')
    const [accountDataLoaded, setAccountDataLoaded] = useState<boolean>(false)
    const [requiredPlaytime, setRequiredPlaytime] = useState<number>(180)
    const [taSubmittingBind, setTaSubmittingBind] = useState<boolean>(false)
    const [taUpgradeError, setTaUpgradeError] = useState<string>('')
    const [taPendingCommand, setTaPendingCommand] = useState<string>('')
    const [growthProfile, setGrowthProfile] = useState<ThuliumGrowthProfile | null>(null)
    const [growthLoading, setGrowthLoading] = useState<boolean>(false)
    const [growthError, setGrowthError] = useState<string>('')

    const accountTypeRef = useRef<string>('qo')
    const accountDataPromiseRef = useRef<Promise<void> | null>(null)
    const isLoadingKotshiRef = useRef<boolean>(false)
    const didMountQueryRef = useRef<boolean>(false)

    useEffect(() => {
        accountTypeRef.current = accountType
        isLoadingKotshiRef.current = isLoadingKotshi
    }, [accountType, isLoadingKotshi])

    const taUpgradeState = useMemo(
        () =>
            computeTaUpgradeState({
                account_type: accountType,
                playtime,
                required_playtime: requiredPlaytime,
            }),
        [accountType, playtime, requiredPlaytime]
    )

    function showKotshiFeedback(message: string, type = 'error'): void {
        setKotshiFeedback(message)
        setKotshiFeedbackType(type)
    }

    function showIpFeedback(message: string, type = 'error'): void {
        setIpFeedback(message)
        setIpFeedbackType(type)
    }

    const queryAccountStatus = useCallback(
        (targetUsername: string, targetType: string) => {
            if (!targetUsername || targetType === 'ta') return
            setIsFrozen(null)
            setStatusHint(t('accountPage.statusChecking'))
            fetch(
                `https://api.glowingstone.cn/qo/download/registry?name=${encodeURIComponent(targetUsername)}`
            )
                .then(res => res.json())
                .then((data: { code?: number; frozen?: boolean }) => {
                    if (data.code === 1) {
                        setIsFrozen(null)
                        setStatusHint(t('accountPage.statusNotFound'))
                        return
                    }
                    const frozen = data.frozen === true
                    setIsFrozen(frozen)
                    setStatusHint(
                        frozen ? t('accountPage.statusFrozen') : t('accountPage.statusNormal')
                    )
                })
                .catch(() => {
                    setIsFrozen(null)
                    setStatusHint(t('accountPage.statusFailed'))
                })
        },
        [t]
    )

    const queryFallenTeam = useCallback(async () => {
        try {
            const data = (await getFallenTeamSelection()) as {
                selected?: boolean
                team: string
                finalized?: boolean
            }
            setFallenSelection(data.selected ? data : null)
        } catch (error) {
            console.error('Failed to fetch fallen faction selection:', error)
            setFallenSelection(null)
        }
    }, [])

    const queryMyGrowth = useCallback(async () => {
        setGrowthLoading(true)
        setGrowthError('')
        try {
            const profile = (await getMyThuliumGrowth()) as ThuliumGrowthProfile
            setGrowthProfile(profile)
        } catch (error: unknown) {
            const err = error as { message?: string } | null
            setGrowthError(err?.message || t('thuliumGrowth.loadFailed'))
        } finally {
            setGrowthLoading(false)
        }
    }, [t])

    const queryAccountData = useCallback(() => {
        const request = fetch('https://api.qoriginal.vip/qo/authorization/account', {
            headers: {
                token: localStorage.getItem('token') || '',
            },
        })
            .then(res => res.json())
            .then(
                (data: {
                    username?: string
                    uid?: number
                    playtime?: number
                    statistics?: Record<string, number | string | null | undefined>
                    logins?: LoginHistoryEntry[]
                    required_playtime?: number
                    frozen?: boolean
                    kotshi_query_enabled?: boolean
                    active_response_enabled?: boolean
                    qbot_active_response_enabled?: boolean
                    account_type?: string
                }) => {
                    const nextUsername = data.username || ''
                    const nextType = normalizeAccountType(data)
                    setUsername(nextUsername)
                    setUid(Number(data.uid || 0))
                    setPlaytime(Number(data.playtime || 0))
                    setStatistics(data.statistics || {})
                    setLogins(Array.isArray(data.logins) ? data.logins : [])
                    accountTypeRef.current = nextType
                    setAccountType(nextType)
                    setRequiredPlaytime(Number(data.required_playtime || 180))
                    if (nextType === 'ta') {
                        const frozen = data.frozen === true
                        setIsFrozen(frozen)
                        setStatusHint(
                            frozen ? t('accountPage.statusFrozen') : t('accountPage.statusNormal')
                        )
                    }
                    if (typeof data.kotshi_query_enabled === 'boolean') {
                        setKotshiQueryEnabled(data.kotshi_query_enabled)
                        setKotshiQuerySettingLoaded(true)
                    }
                    if (typeof data.active_response_enabled === 'boolean') {
                        setQbotActiveResponseEnabled(data.active_response_enabled)
                        setQbotActiveResponseSettingLoaded(true)
                    } else if (typeof data.qbot_active_response_enabled === 'boolean') {
                        setQbotActiveResponseEnabled(data.qbot_active_response_enabled)
                        setQbotActiveResponseSettingLoaded(true)
                    }
                    queryAccountStatus(nextUsername, nextType)
                }
            )
            .catch((error: unknown) => {
                console.error('Failed to fetch account info:', error)
            })
            .finally(() => {
                setAccountDataLoaded(true)
            })
        accountDataPromiseRef.current = request
        void queryFallenTeam()
        void queryMyGrowth()
        return request
    }, [queryAccountStatus, queryFallenTeam, queryMyGrowth, t])

    const queryKotshiData = useCallback(async () => {
        if (accountDataPromiseRef.current) {
            await accountDataPromiseRef.current
        }
        if (isLoadingKotshiRef.current || accountTypeRef.current === 'ta') return
        setIsLoadingKotshi(true)
        setKotshiFeedback('')
        try {
            const response = await fetch('https://api.qoriginal.vip/qo/authorization/account/kotshi', {
                headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` },
            })
            const data = (await response.json().catch(() => ({}))) as {
                message?: string
                kotshi_query_enabled?: boolean
                active_response_enabled?: boolean
                qbot_active_response_enabled?: boolean
                quota?: KotshiQuota
                usage?: KotshiUsageSummary
                recent_usage?: KotshiUsageRecord[]
                by_channel?: Record<string, KotshiChannelBucket>
            }
            if (parseTaRestrictedResponse(response.status, data).restricted) {
                accountTypeRef.current = 'ta'
                setAccountType('ta')
                setKotshiFeedback('')
                return
            }
            if (!response.ok) throw new Error(data?.message || t('kotshiPage.loadFailed'))
            setKotshiQueryEnabled(data.kotshi_query_enabled !== false)
            setKotshiQuerySettingLoaded(true)
            setQbotActiveResponseEnabled(
                data.active_response_enabled !== false &&
                    data.qbot_active_response_enabled !== false
            )
            setQbotActiveResponseSettingLoaded(true)
            setKotshiQuota(data.quota || null)
            setKotshiUsage(data.usage || null)
            setKotshiRecentUsage(Array.isArray(data.recent_usage) ? data.recent_usage : [])
            setKotshiByChannel(data.by_channel || {})
        } catch (error: unknown) {
            console.error('Failed to fetch Kotshi info:', error)
            const err = error as { message?: string } | null
            showKotshiFeedback(err?.message || t('kotshiPage.loadFailed'))
        } finally {
            setIsLoadingKotshi(false)
        }
    }, [t])

    async function updateKotshiQueryEnabled(enabled: boolean): Promise<void> {
        if (!kotshiQuerySettingLoaded || kotshiQuerySettingSaving) return
        const previous = kotshiQueryEnabled
        setKotshiQueryEnabled(enabled)
        setKotshiQuerySettingSaving(true)
        setKotshiFeedback('')
        try {
            const response = await fetch('https://api.qoriginal.vip/qo/authorization/account/kotshi', {
                method: 'PATCH',
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ kotshi_query_enabled: enabled }),
            })
            const data = (await response.json().catch(() => ({}))) as {
                message?: string
                kotshi_query_enabled?: boolean
            }
            if (!response.ok) throw new Error(data?.message || t('preferencesPage.saveFailed'))
            setKotshiQueryEnabled(data.kotshi_query_enabled !== false)
            showKotshiFeedback(t('preferencesPage.saved'), 'success')
        } catch (error: unknown) {
            setKotshiQueryEnabled(previous)
            const err = error as { message?: string } | null
            showKotshiFeedback(err?.message || t('preferencesPage.saveFailed'))
        } finally {
            setKotshiQuerySettingSaving(false)
        }
    }

    async function updateQbotActiveResponseEnabled(enabled: boolean): Promise<void> {
        if (qbotActiveResponseSettingSaving) return
        const previous = qbotActiveResponseEnabled
        setQbotActiveResponseEnabled(enabled)
        setQbotActiveResponseSettingSaving(true)
        setKotshiFeedback('')
        try {
            const response = await fetch('https://api.qoriginal.vip/qo/authorization/account/kotshi', {
                method: 'PATCH',
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    active_response_enabled: enabled,
                    qbot_active_response_enabled: enabled,
                }),
            })
            const data = (await response.json().catch(() => ({}))) as {
                message?: string
                active_response_enabled?: boolean
                qbot_active_response_enabled?: boolean
            }
            if (!response.ok) throw new Error(data?.message || t('preferencesPage.saveFailed'))
            setQbotActiveResponseEnabled(
                data.active_response_enabled !== false &&
                    data.qbot_active_response_enabled !== false
            )
            showKotshiFeedback(t('preferencesPage.saved'), 'success')
        } catch (error: unknown) {
            setQbotActiveResponseEnabled(previous)
            const err = error as { message?: string } | null
            showKotshiFeedback(err?.message || t('preferencesPage.saveFailed'))
        } finally {
            setQbotActiveResponseSettingSaving(false)
        }
    }

    async function submitTaBindQq(qq: string): Promise<void> {
        if (taSubmittingBind) return
        setTaSubmittingBind(true)
        setTaUpgradeError('')
        try {
            const res = await fetch('https://api.qoriginal.vip/qo/authorization/ta/bind-qq', {
                method: 'POST',
                headers: buildOptionalAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ qq }),
            })
            const data = (await res.json().catch(() => ({}))) as {
                code?: string
                message?: string
                result?: boolean
                command?: string
                token?: string
            }
            if (res.status === 403 && data?.code === 'INSUFFICIENT_PLAYTIME') {
                setTaUpgradeError(
                    data.message ||
                        t('taAccount.insufficientPlaytime', {
                            current: playtime,
                            required: requiredPlaytime,
                        })
                )
                return
            }
            if (!res.ok || data?.result !== true) {
                setTaUpgradeError(data?.message || t('taAccount.bindFailed'))
                return
            }
            setTaPendingCommand(
                data.command || (data.token ? `.approve-register ${data.token}` : '')
            )
        } catch (error) {
            console.error('Failed to submit TA QQ bind:', error)
            setTaUpgradeError(t('accountPage.connectFailed'))
        } finally {
            setTaSubmittingBind(false)
        }
    }

    const queryIpDetails = useCallback(async () => {
        setIsLoadingIps(true)
        try {
            const response = await fetch('https://api.qoriginal.vip/qo/authorization/ip/query', {
                headers: { token: localStorage.getItem('token') || '' },
            })
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            const data = (await response.json()) as Array<string | { ip?: string }>
            setIplist(
                Array.isArray(data)
                    ? data.map(item => (typeof item === 'string' ? item : item?.ip || '')).filter(Boolean)
                    : []
            )
        } catch (error) {
            console.error('Failed to load IP whitelist:', error)
            showIpFeedback(t('accountPage.whitelistFailed'))
        } finally {
            setIsLoadingIps(false)
        }
    }, [t])

    async function submitIp(): Promise<void> {
        if (!isValidIp || isSubmittingIp) return
        setIsSubmittingIp(true)
        setIpFeedback('')
        try {
            const response = await fetch(
                `https://api.qoriginal.vip/qo/authorization/ip/add?ip=${encodeURIComponent(ipAddr)}`,
                { headers: { token: localStorage.getItem('token') || '' } }
            )
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            const data = (await response.json()) as { code?: number; reason?: string }
            if (data.code === 0) {
                showIpFeedback(t('accountPage.ipAdded'), 'success')
                setIpAddr('')
                await queryIpDetails()
            } else if (data.code === 1) {
                notificationActions.warning(t('accountPage.loginExpired'))
                showIpFeedback(t('accountPage.loginExpiredFull'))
            } else if (data.code === 2) {
                showIpFeedback(t('accountPage.ipLimit'))
            } else if (data.code === 4) {
                showIpFeedback(t('accountPage.invalidIp'))
            } else {
                showIpFeedback(data.reason || t('accountPage.addFailed'))
            }
        } catch (error) {
            console.error('Failed to add IP:', error)
            showIpFeedback(t('accountPage.connectFailed'))
        } finally {
            setIsSubmittingIp(false)
        }
    }

    async function removeIp(ip: string): Promise<void> {
        if (deletingIp) return
        setDeletingIp(ip)
        setIpFeedback('')
        try {
            const response = await fetch(
                `https://api.qoriginal.vip/qo/authorization/ip/remove?ip=${encodeURIComponent(ip)}`,
                {
                    method: 'DELETE',
                    headers: { token: localStorage.getItem('token') || '' },
                }
            )
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            const data = (await response.json()) as { code?: number; reason?: string }
            if (data.code === 0) {
                showIpFeedback(t('accountPage.ipRemoved'), 'success')
                await queryIpDetails()
            } else if (data.code === 1) {
                showIpFeedback(t('accountPage.loginExpiredFull'))
            } else if (data.code === 3) {
                showIpFeedback(t('accountPage.ipNotFound'))
                await queryIpDetails()
            } else {
                showIpFeedback(data.reason || t('accountPage.deleteFailed'))
            }
        } catch (error) {
            console.error('Failed to delete IP:', error)
            showIpFeedback(t('accountPage.connectFailed'))
        } finally {
            setDeletingIp('')
        }
    }

    function logout(): void {
        localStorage.removeItem('username')
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        localStorage.removeItem('currentSetting')

        setUsername('')
        setUid(0)
        setPlaytime(0)
        setStatistics({})
        setLogins([])
        setIplist([])
        setFallenSelection(null)

        navigate('/login')
        window.location.reload()
    }

    const tabQuery = searchParams.get('tab')
    useEffect(() => {
        const normalized = tabQuery ? tabQuery.trim().toLowerCase() : ''
        if (!(normalized in ACCOUNT_QUERY_TAB_MAP)) return
        let cancelled = false
        void Promise.resolve().then(() => {
            if (!cancelled) {
                setCurrentSetting(ACCOUNT_QUERY_TAB_MAP[normalized])
            }
        })
        return () => {
            cancelled = true
        }
    }, [tabQuery])

    useEffect(() => {
        let cancelled = false
        void Promise.resolve().then(() => {
            if (cancelled) return
            if (!didMountQueryRef.current) {
                didMountQueryRef.current = true
                if (currentSetting !== 0) {
                    void queryAccountData()
                }
            }

            localStorage.setItem('currentSetting', String(currentSetting))
            setKotshiFeedback('')
            setKotshiFeedbackType('')

            switch (currentSetting) {
                case 0:
                    void queryAccountData()
                    setIsImmersive(true)
                    break
                case 1:
                    setIsImmersive(true)
                    void queryIpDetails()
                    break
                case 2:
                case 3:
                    setIsImmersive(false)
                    break
                case 4:
                case 5:
                    setIsImmersive(false)
                    if (accountTypeRef.current !== 'ta') {
                        void queryKotshiData()
                    }
                    break
            }
        })
        return () => {
            cancelled = true
        }
    }, [currentSetting, queryAccountData, queryIpDetails, queryKotshiData])

    return (
        <div className="account page-shell">
            <AccountSidebar
                currentSetting={currentSetting}
                tabs={accountTabs}
                onSelect={setCurrentSetting}
                onLogout={logout}
            />

            <section
                className={[
                    'content',
                    isImmersive ? 'immersive' : '',
                    currentSetting === 2 ? 'personalization-layout' : '',
                ]
                    .filter(Boolean)
                    .join(' ')}
            >
                {currentSetting === 0 && (
                    <div key="account-info" className="overview-stack">
                        {accountType === 'ta' && (
                            <TaUpgradeCard
                                playtime={taUpgradeState.playtime}
                                requiredPlaytime={taUpgradeState.requiredPlaytime}
                                remainingMinutes={taUpgradeState.remainingMinutes}
                                progressPercent={taUpgradeState.progressPercent}
                                canUpgrade={taUpgradeState.canUpgrade}
                                submitting={taSubmittingBind}
                                errorMessage={taUpgradeError}
                                pendingCommand={taPendingCommand}
                                onSubmitBind={qq => void submitTaBindQq(qq)}
                            />
                        )}
                        <AccountOverviewPanel
                            username={username}
                            uid={uid ?? 0}
                            playtime={playtime}
                            statistics={statistics}
                            logins={logins}
                            isFrozen={isFrozen}
                            statusHint={statusHint}
                            fallenSelection={fallenSelection}
                        />
                        <ThuliumGrowthCard
                            profile={growthProfile}
                            loading={growthLoading}
                            error={growthError}
                        />
                    </div>
                )}

                {currentSetting === 1 && (
                    <AccountWhitelistPanel
                        key="ip-whitelist"
                        ipAddr={ipAddr}
                        isValidIp={isValidIp}
                        iplist={iplist}
                        isSubmitting={isSubmittingIp}
                        isLoading={isLoadingIps}
                        deletingIp={deletingIp}
                        feedback={ipFeedback}
                        feedbackType={ipFeedbackType}
                        onUpdateIpAddr={setIpAddr}
                        onSubmit={() => void submitIp()}
                        onRemove={ip => void removeIp(ip)}
                        onRefresh={() => void queryIpDetails()}
                    />
                )}

                {currentSetting === 2 && (
                    <section key="personalization" className="panel panel-full">
                        <PlayerCardsListComponent />
                    </section>
                )}

                {currentSetting === 3 && (
                    <section key="affiliated" className="panel panel-full">
                        {accountType === 'ta' ? (
                            <div className="ta-panel-center">
                                <TaFeatureNotice
                                    title={t('taAccount.featureGateTitle')}
                                    message={t('taAccount.featureGateAffiliated', {
                                        required: requiredPlaytime,
                                    })}
                                    actionLabel={t('taAccount.goOverview')}
                                    onAction={() => setCurrentSetting(0)}
                                />
                            </div>
                        ) : (
                            accountDataLoaded && <AffiliatedAccountComponent />
                        )}
                    </section>
                )}

                {currentSetting === 4 && (
                    <AccountPreferencesPanel
                        key="preferences"
                        isTaAccount={accountType === 'ta'}
                        requiredPlaytime={requiredPlaytime}
                        kotshiQueryEnabled={kotshiQueryEnabled}
                        kotshiQuerySettingLoaded={kotshiQuerySettingLoaded}
                        kotshiQuerySettingSaving={kotshiQuerySettingSaving}
                        kotshiQuerySettingFeedback={kotshiFeedback}
                        kotshiQuerySettingFeedbackType={kotshiFeedbackType}
                        qbotActiveResponseEnabled={qbotActiveResponseEnabled}
                        qbotActiveResponseSettingLoaded={qbotActiveResponseSettingLoaded}
                        qbotActiveResponseSettingSaving={qbotActiveResponseSettingSaving}
                        onUpdateKotshiQueryEnabled={val => void updateKotshiQueryEnabled(val)}
                        onUpdateQbotActiveResponseEnabled={val =>
                            void updateQbotActiveResponseEnabled(val)
                        }
                        onGoOverview={() => setCurrentSetting(0)}
                    />
                )}

                {currentSetting === 5 &&
                    (accountType === 'ta' ? (
                        <section key="kotshi-ta-gate" className="panel panel-full">
                            <div className="ta-panel-center">
                                <TaFeatureNotice
                                    title={t('taAccount.featureGateTitle')}
                                    message={t('taAccount.featureGateKotshi', {
                                        required: requiredPlaytime,
                                    })}
                                    actionLabel={t('taAccount.goOverview')}
                                    onAction={() => setCurrentSetting(0)}
                                />
                            </div>
                        </section>
                    ) : (
                        accountDataLoaded && (
                            <AccountKotshiPanel
                                key="kotshi"
                                quota={kotshiQuota}
                                usage={kotshiUsage}
                                recentUsage={kotshiRecentUsage}
                                byChannel={kotshiByChannel}
                                isLoading={isLoadingKotshi}
                                feedback={kotshiFeedback}
                                feedbackType={kotshiFeedbackType}
                                kotshiQueryEnabled={kotshiQueryEnabled}
                                kotshiQuerySettingLoaded={kotshiQuerySettingLoaded}
                                kotshiQuerySettingSaving={kotshiQuerySettingSaving}
                                qbotActiveResponseEnabled={qbotActiveResponseEnabled}
                                qbotActiveResponseSettingLoaded={qbotActiveResponseSettingLoaded}
                                qbotActiveResponseSettingSaving={qbotActiveResponseSettingSaving}
                                onRefresh={() => void queryKotshiData()}
                                onUpdateKotshiQueryEnabled={val => void updateKotshiQueryEnabled(val)}
                                onUpdateQbotActiveResponseEnabled={val =>
                                    void updateQbotActiveResponseEnabled(val)
                                }
                            />
                        )
                    ))}
            </section>
        </div>
    )
}

export default AccountCenterPage
