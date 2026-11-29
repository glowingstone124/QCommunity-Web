import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import AdvancementComponent, { type AdvancementItem } from '@/components/AdvancementComponent.tsx'
import UiButton from '@/components/ui/UiButton.tsx'
import UiPageHeader from '@/components/ui/UiPageHeader.tsx'
import UiSearchField from '@/components/ui/UiSearchField.tsx'
import UiStatCard from '@/components/ui/UiStatCard.tsx'
import UiStatGrid from '@/components/ui/UiStatGrid.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import UiTabs from '@/components/ui/UiTabs.tsx'
import '@/views/AdvancementView.css'

type AdvancementFilter = 'all' | 'pending' | 'completed'

export function AdvancementPage() {
    const { t } = useTranslation()
    const username = localStorage.getItem('username') || ''

    const [fullAdvancementList, setFullAdvancementList] = useState<AdvancementItem[]>([])
    const [completedAdvancementList, setCompletedAdvancementList] = useState<AdvancementItem[]>([])
    const [pendingAdvancementList, setPendingAdvancementList] = useState<AdvancementItem[]>([])
    const [loginstat, setLoginstat] = useState<boolean>(false)
    const [isCheckingLogin, setIsCheckingLogin] = useState<boolean>(true)
    const [isLoading, setIsLoading] = useState<boolean>(false)
    const [loadError, setLoadError] = useState<string>('')
    const [searchText, setSearchText] = useState<string>('')
    const [statusFilter, setStatusFilter] = useState<AdvancementFilter>('all')

    const mountedRef = useRef<boolean>(true)

    const normalizedSearch = searchText.trim().toLowerCase()

    const filterAdvancements = useCallback(
        (list: AdvancementItem[]): AdvancementItem[] => {
            if (!normalizedSearch) return list
            return list.filter((adv) =>
                `${adv.name} ${adv.description}`.toLowerCase().includes(normalizedSearch)
            )
        },
        [normalizedSearch]
    )

    const filteredPendingList = useMemo(
        () => filterAdvancements(pendingAdvancementList),
        [filterAdvancements, pendingAdvancementList]
    )
    const filteredCompletedList = useMemo(
        () => filterAdvancements(completedAdvancementList),
        [completedAdvancementList, filterAdvancements]
    )

    const showPending = statusFilter === 'all' || statusFilter === 'pending'
    const showCompleted = statusFilter === 'all' || statusFilter === 'completed'

    const filterItems = useMemo(
        () => [
            {
                key: 'all',
                label: t('advancementPage.filterAll'),
                badge: filteredPendingList.length + filteredCompletedList.length,
            },
            {
                key: 'pending',
                label: t('advancementPage.pending'),
                badge: filteredPendingList.length,
            },
            {
                key: 'completed',
                label: t('advancementPage.completed'),
                badge: filteredCompletedList.length,
            },
        ],
        [filteredCompletedList.length, filteredPendingList.length, t]
    )

    const toggleStatusFilter = (next: 'pending' | 'completed') => {
        setStatusFilter((prev) => (prev === next ? 'all' : next))
    }

    const fetchAdvancements = useCallback(async () => {
        setIsLoading(true)
        setLoadError('')
        try {
            const completedResponse = await fetch(
                `https://api.qoriginal.vip/qo/advancement/completed?name=${username}`
            )
            if (!completedResponse.ok) {
                throw new Error(`请求 /completed 失败: ${completedResponse.status}`)
            }
            const completedRaw = (await completedResponse.json()) as unknown
            const completedData: AdvancementItem[] = Array.isArray(completedRaw)
                ? (completedRaw as AdvancementItem[])
                : []

            const allResponse = await fetch('https://api.qoriginal.vip/qo/advancement/all')
            if (!allResponse.ok) {
                throw new Error(`请求 /all失败: ${allResponse.status}`)
            }
            const allRaw = (await allResponse.json()) as unknown
            const allData: AdvancementItem[] = Array.isArray(allRaw)
                ? (allRaw as AdvancementItem[])
                : []

            if (!mountedRef.current) return
            setCompletedAdvancementList(completedData)
            setFullAdvancementList(allData)

            const completedIdSet = new Set(completedData.map((a) => a.id))
            setPendingAdvancementList(allData.filter((adv) => !completedIdSet.has(adv.id)))
        } catch (error) {
            console.error('加载成就失败:', error)
            if (mountedRef.current) {
                setLoadError(t('advancementPage.loadFailed'))
            }
        } finally {
            if (mountedRef.current) {
                setIsLoading(false)
            }
        }
    }, [t, username])

    useEffect(() => {
        mountedRef.current = true
        const checkLogin = async () => {
            const token = localStorage.getItem('token') || ''
            let authenticated = false
            try {
                const res = await fetch('https://api.qoriginal.vip/qo/authorization/account', {
                    headers: { token },
                })
                const data = (await res.json()) as { error?: number }
                authenticated = !(data.error === 1 || data.error === 3)
                if (mountedRef.current) {
                    setLoginstat(authenticated)
                }
            } catch (err) {
                console.error('登录检查失败', err)
                if (mountedRef.current) {
                    setLoginstat(false)
                }
            } finally {
                if (mountedRef.current) {
                    setIsCheckingLogin(false)
                }
            }

            if (authenticated && mountedRef.current) {
                void fetchAdvancements()
            }
        }

        void checkLogin()
        return () => {
            mountedRef.current = false
        }
    }, [fetchAdvancements])

    return (
        <div className="advancement-page page-shell">
            <UiPageHeader
                title={t('advancementPage.title')}
                subtitle={
                    loginstat && username
                        ? t('advancementPage.currentAccount', { username })
                        : ''
                }
                actions={
                    loginstat ? (
                        <UiButton
                            variant="tonal"
                            icon="refresh"
                            loading={isLoading}
                            disabled={isLoading}
                            onClick={() => void fetchAdvancements()}
                        >
                            {isLoading ? t('common.refreshing') : t('common.refresh')}
                        </UiButton>
                    ) : undefined
                }
            />

            {isCheckingLogin ? (
                <UiStatePanel state="loading" message={t('advancementPage.checkingLogin')} />
            ) : !loginstat ? (
                <UiStatePanel
                    state="info"
                    icon="lock"
                    title={t('advancementPage.loginRequired')}
                    actionLabel={t('fortunePage.loginNow')}
                    actionTo="/login"
                />
            ) : (
                <>
                    <UiStatGrid columns={3} aria-label={t('advancementPage.overview')}>
                        <UiStatCard
                            label={t('advancementPage.completed')}
                            value={completedAdvancementList.length}
                            icon="check_circle"
                            tone="success"
                            interactive
                            active={statusFilter === 'completed'}
                            onSelect={() => toggleStatusFilter('completed')}
                        />
                        <UiStatCard
                            label={t('advancementPage.pending')}
                            value={pendingAdvancementList.length}
                            icon="schedule"
                            interactive
                            active={statusFilter === 'pending'}
                            onSelect={() => toggleStatusFilter('pending')}
                        />
                        <UiStatCard
                            label={t('advancementPage.total')}
                            value={fullAdvancementList.length}
                            icon="workspace_premium"
                            tone="primary"
                            interactive
                            active={statusFilter === 'all'}
                            onSelect={() => setStatusFilter('all')}
                        />
                    </UiStatGrid>

                    <div className="toolbar">
                        <UiSearchField
                            value={searchText}
                            onChange={setSearchText}
                            label={t('advancementPage.search')}
                            placeholder={t('advancementPage.searchPlaceholder')}
                        />
                        <UiTabs
                            value={statusFilter}
                            variant="chips"
                            items={filterItems}
                            ariaLabel={t('advancementPage.filterLabel')}
                            onChange={(next) => setStatusFilter(next as AdvancementFilter)}
                        />
                    </div>

                    {loadError ? (
                        <UiStatePanel
                            state="error"
                            title={loadError}
                            actionLabel={t('common.refresh')}
                            onAction={() => void fetchAdvancements()}
                        />
                    ) : isLoading ? (
                        <UiStatePanel state="loading" message={t('advancementPage.loading')} />
                    ) : (
                        <div
                            className={`achievement-layout${statusFilter !== 'all' ? ' achievement-layout--single' : ''}`}
                        >
                            {showPending ? (
                                <section className="achievement-section pending-section">
                                    <div className="section-head">
                                        <h2>{t('advancementPage.pending')}</h2>
                                        <span>{filteredPendingList.length}</span>
                                    </div>
                                    {filteredPendingList.length ? (
                                        <div className="card-grid">
                                            {filteredPendingList.map((adv) => (
                                                <AdvancementComponent
                                                    key={adv.id}
                                                    advancement={adv}
                                                    status="pending"
                                                />
                                            ))}
                                        </div>
                                    ) : (
                                        <UiStatePanel
                                            state="empty"
                                            icon="hourglass_empty"
                                            compact
                                            message={
                                                normalizedSearch
                                                    ? t('advancementPage.noMatches')
                                                    : t('advancementPage.noPending')
                                            }
                                        />
                                    )}
                                </section>
                            ) : null}

                            {showCompleted ? (
                                <section className="achievement-section completed-section">
                                    <div className="section-head">
                                        <h2>{t('advancementPage.completed')}</h2>
                                        <span>{filteredCompletedList.length}</span>
                                    </div>
                                    {filteredCompletedList.length ? (
                                        <div className="card-grid">
                                            {filteredCompletedList.map((adv) => (
                                                <AdvancementComponent
                                                    key={adv.id}
                                                    advancement={adv}
                                                    status="completed"
                                                />
                                            ))}
                                        </div>
                                    ) : (
                                        <UiStatePanel
                                            state="empty"
                                            icon="verified"
                                            compact
                                            message={
                                                normalizedSearch
                                                    ? t('advancementPage.noMatches')
                                                    : t('advancementPage.noCompleted')
                                            }
                                        />
                                    )}
                                </section>
                            ) : null}
                        </div>
                    )}
                </>
            )}
        </div>
    )
}

export default AdvancementPage
