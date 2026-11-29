import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import FallenLiveStatus, {
    type FallenActivityStatus,
} from '@/components/fallen/FallenLiveStatus.tsx'
import UiButton from '@/components/ui/UiButton.tsx'
import { SwitchTransition, Transition } from '@/components/ui/Transition.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { collapseSchedule } from '@/data/collapse.js'
import {
    getFallenActivityStatus,
    getFallenTeamSelection,
    selectFallenTeam,
} from '@/services/fallen.ts'
import type { CSSProperties } from 'react'
import '@/views/FallenTeamView.css'

interface LocalizedCopy {
    zh: string
    en: string
}

interface FallenTeamMeta {
    id: string
    name: LocalizedCopy
    location: LocalizedCopy
    perk: LocalizedCopy
    description: LocalizedCopy
    image: string
    accent: string
}

interface FallenSelectionRecord {
    selected?: boolean
    team?: string
    expectedTeam?: string
    finalized?: boolean
    selectedAt?: number
    message?: string
}

const STATUS_POLL_INTERVAL = 1_000

const TEAMS: FallenTeamMeta[] = [
    {
        id: 'A',
        name: { zh: '旧城同盟', en: 'Old City Alliance' },
        location: { zh: '旧主城 + 芙岛', en: 'Old Spawn + Fu Island' },
        perk: { zh: '领地内移动速度 +5%', en: '+5% movement speed in your territory' },
        description: {
            zh: '横跨旧主城与芙岛的双城阵线，依靠机动与固定传送站快速支援。',
            en: 'A two-city front built around mobility and fixed transit stations.',
        },
        image: 'https://bucket.glowingstone.cn/group_oldcity.png',
        accent: '#b85f4a',
    },
    {
        id: 'B',
        name: { zh: '主城守望', en: 'Main City' },
        location: { zh: '主城', en: 'Main City' },
        perk: { zh: '降低饥饿值消耗', en: 'Reduced hunger consumption' },
        description: {
            zh: '盘踞主城核心地带，以稳定补给和密集建筑群构筑持久防线。',
            en: 'A fortified central faction sustained by reliable supplies and dense city blocks.',
        },
        image: 'https://bucket.glowingstone.cn/group_maincity.png',
        accent: '#3978c5',
    },
    {
        id: 'C',
        name: { zh: '锡城联合', en: 'Tin City Union' },
        location: { zh: '锡城及周边区域', en: 'Tin City and surrounding territory' },
        perk: {
            zh: '木材、泥土与石质方块挖掘速度 +10%',
            en: '+10% mining speed for wood, dirt and stone',
        },
        description: {
            zh: '以锡城工业与资源区为腹地，用更高的采掘效率迅速扩张工事。',
            en: 'An industrial faction that turns faster resource gathering into rapid expansion.',
        },
        image: 'https://bucket.glowingstone.cn/group_hitcity.png',
        accent: '#3e9867',
    },
]

function localizedValue(copy: LocalizedCopy | Record<string, string>, locale: string): string {
    return (copy as Record<string, string>)[locale] || copy.zh || ''
}

export function FallenTeamPage() {
    const { i18n, t } = useTranslation()
    const navigate = useNavigate()
    const locale = i18n.language || 'zh'
    const isDevMode = Boolean(import.meta.env.DEV)

    const [loading, setLoading] = useState<boolean>(true)
    const [submitting, setSubmitting] = useState<boolean>(false)
    const [selection, setSelection] = useState<FallenSelectionRecord | null>(null)
    const [pendingTeam, setPendingTeam] = useState<string | null>(null)
    const [message, setMessage] = useState<string>('')
    const [errorMessage, setErrorMessage] = useState<string>('')
    const [celebrating, setCelebrating] = useState<boolean>(false)
    const [activityStatus, setActivityStatus] = useState<FallenActivityStatus | null>(null)
    const [activityChecked, setActivityChecked] = useState<boolean>(false)

    const mountedRef = useRef<boolean>(true)
    const celebrationTimerRef = useRef<number>(0)
    const statusPollingTimerRef = useRef<number>(0)
    const statusRequestInFlightRef = useRef<boolean>(false)

    const loggedIn = Boolean(localStorage.getItem('token'))
    const activityActive = activityStatus?.active === true

    const currentTeam = useMemo(
        () => TEAMS.find((team) => team.id === selection?.team) || null,
        [selection]
    )
    const expectedTeam = useMemo(
        () => TEAMS.find((team) => team.id === selection?.expectedTeam) || null,
        [selection]
    )
    const pending = useMemo(
        () => TEAMS.find((team) => team.id === pendingTeam) || null,
        [pendingTeam]
    )

    // Keep the last confirmed team so the dialog copy stays stable while it fades out.
    const [confirmTeam, setConfirmTeam] = useState<FallenTeamMeta | null>(pending)
    if (pending && pending !== confirmTeam) {
        setConfirmTeam(pending)
    }

    const selectionStage: 'loading' | 'locked' | 'select' =
        loading || !activityChecked ? 'loading' : currentTeam ? 'locked' : 'select'

    const text = useMemo(
        () => ({
            title: t('collapsePage.chooseFaction'),
            intro: t('collapsePage.registerPreference'),
            locked: selection?.finalized
                ? t('collapsePage.factionAssigned')
                : t('collapsePage.preferenceRegistered'),
            selected: selection?.finalized
                ? t('collapsePage.assignedDescription')
                : t('collapsePage.preferenceDescription', {
                      date: localizedValue(collapseSchedule.startDateShortText, locale),
                  }),
            choose: t('collapsePage.registerPreferred'),
            confirmTitle: t('collapsePage.confirmPreference'),
            confirmBody: t('collapsePage.confirmBody', {
                team: confirmTeam
                    ? localizedValue(confirmTeam.name, locale)
                    : t('collapsePage.factionOptions'),
            }),
            cancel: t('collapsePage.review'),
            confirm: t('collapsePage.confirmJoin'),
            login: t('collapsePage.loginToChoose'),
            rules: t('collapsePage.rules'),
        }),
        [locale, confirmTeam, selection?.finalized, t]
    )

    const heroText = useMemo(
        () =>
            activityActive
                ? {
                      title: t('collapsePage.liveTitle'),
                      intro: t('collapsePage.liveDescription'),
                  }
                : text,
        [activityActive, t, text]
    )

    const triggerCelebration = useCallback(() => {
        window.clearTimeout(celebrationTimerRef.current)
        setCelebrating(true)
        celebrationTimerRef.current = window.setTimeout(() => {
            if (mountedRef.current) {
                setCelebrating(false)
            }
        }, 1800)
    }, [])

    useEffect(() => {
        mountedRef.current = true

        const syncActivityStatus = async () => {
            if (statusRequestInFlightRef.current) return
            statusRequestInFlightRef.current = true
            try {
                const nextStatus = (await getFallenActivityStatus()) as FallenActivityStatus
                if (mountedRef.current) {
                    setActivityStatus(nextStatus)
                }
            } catch {
                if (mountedRef.current) {
                    setActivityStatus((prev) => (prev?.active ? { ...prev, stale: true } : prev))
                }
            } finally {
                if (mountedRef.current) {
                    setActivityChecked(true)
                }
                statusRequestInFlightRef.current = false
            }
        }

        const loadInitialSelection = async () => {
            void syncActivityStatus()
            statusPollingTimerRef.current = window.setInterval(
                () => void syncActivityStatus(),
                STATUS_POLL_INTERVAL
            )

            if (isDevMode || !localStorage.getItem('token')) {
                if (mountedRef.current) setLoading(false)
                return
            }

            try {
                const result = (await getFallenTeamSelection()) as FallenSelectionRecord
                if (mountedRef.current && result.selected) {
                    setSelection(result)
                }
            } catch (error) {
                const err = error as Error & { status?: number }
                if (err.status === 401) {
                    localStorage.removeItem('token')
                }
                if (mountedRef.current) {
                    setErrorMessage(err.message)
                }
            } finally {
                if (mountedRef.current) {
                    setLoading(false)
                }
            }
        }

        void loadInitialSelection()

        return () => {
            mountedRef.current = false
            window.clearTimeout(celebrationTimerRef.current)
            window.clearInterval(statusPollingTimerRef.current)
        }
    }, [isDevMode])

    const openConfirmation = (team: FallenTeamMeta) => {
        if (selection || submitting) return
        if (!isDevMode && !localStorage.getItem('token')) {
            navigate('/login?redirect=/collapse')
            return
        }
        setPendingTeam(team.id)
        setErrorMessage('')
    }

    const confirmSelection = async () => {
        if (!pendingTeam || submitting) return
        setSubmitting(true)
        setErrorMessage('')
        try {
            if (isDevMode) {
                await new Promise((resolve) => window.setTimeout(resolve, 520))
                if (!mountedRef.current) return
                setSelection({
                    selected: true,
                    team: pendingTeam,
                    expectedTeam: pendingTeam,
                    finalized: false,
                    selectedAt: Date.now(),
                })
                setMessage(t('collapsePage.devPreview'))
                triggerCelebration()
                setPendingTeam(null)
                return
            }

            const result = (await selectFallenTeam(pendingTeam)) as FallenSelectionRecord
            if (!mountedRef.current) return
            setSelection(result)
            setMessage(result.message || text.selected)
            triggerCelebration()
            setPendingTeam(null)
        } catch (error) {
            const err = error as Error & { status?: number; data?: FallenSelectionRecord }
            if (err.status === 401) {
                navigate('/login?redirect=/collapse')
                return
            }
            if (mountedRef.current) {
                if (err.status === 409 && err.data?.team) {
                    setSelection(err.data)
                    setPendingTeam(null)
                }
                setErrorMessage(err.message)
            }
        } finally {
            if (mountedRef.current) {
                setSubmitting(false)
            }
        }
    }

    const resetDevPreview = () => {
        if (!isDevMode) return
        setSelection(null)
        setPendingTeam(null)
        setMessage('')
        setErrorMessage('')
    }

    return (
        <div className="fallen-page">
            <div className="atmosphere" aria-hidden="true" />
            <header className="fallen-hero">
                <div>
                    <h1>{heroText.title}</h1>
                    <p className="intro">{heroText.intro}</p>
                    {isDevMode && !activityActive ? (
                        <p className="dev-banner">{t('collapsePage.devPreview')}</p>
                    ) : null}
                </div>
                <Link className="rules-link" to="/news/2026collapse">
                    {text.rules} <span>↗</span>
                </Link>
            </header>

            {activityActive && activityStatus ? (
                <FallenLiveStatus status={activityStatus} locale={locale} />
            ) : null}

            {!activityActive ? (
                <>
                    <section className="schedule-notice" aria-labelledby="collapse-schedule-title">
                        <div>
                            <h2 id="collapse-schedule-title">
                                {t('collapsePage.fullReleaseTitle')}
                            </h2>
                            <p>{t('collapsePage.fullReleaseNotice')}</p>
                            <span>{t('collapsePage.fullReleaseDescription')}</span>
                        </div>
                        <time dateTime={collapseSchedule.startDate}>
                            {localizedValue(collapseSchedule.startDateText, locale)}
                        </time>
                    </section>

                    <SwitchTransition name="selection-stage" itemKey={selectionStage}>
                        {selectionStage === 'loading' ? (
                            <div className="loading-state" role="status">
                                <span />
                                <span />
                                <span />
                            </div>
                        ) : selectionStage === 'locked' && currentTeam ? (
                            <section
                                className={`locked-panel${celebrating ? ' is-celebrating' : ''}`}
                                style={{ '--team-accent': currentTeam.accent } as CSSProperties}
                            >
                                <img
                                    src={currentTeam.image}
                                    alt={localizedValue(currentTeam.name, locale)}
                                />
                                <div className="locked-overlay" />
                                <div className="locked-content">
                                    <h2>{localizedValue(currentTeam.name, locale)}</h2>
                                    <p className="status-label">
                                        {text.locked} ({currentTeam.id})
                                    </p>
                                    <p>{localizedValue(currentTeam.location, locale)}</p>
                                    <strong>{localizedValue(currentTeam.perk, locale)}</strong>
                                    {selection?.finalized &&
                                    expectedTeam &&
                                    expectedTeam.id !== currentTeam.id ? (
                                        <small>
                                            {t('collapsePage.registeredPreference', {
                                                team: localizedValue(expectedTeam.name, locale),
                                            })}
                                        </small>
                                    ) : null}
                                    <span>{message || text.selected}</span>
                                    {isDevMode ? (
                                        <UiButton
                                            type="button"
                                            variant="outlined"
                                            className="reset-preview"
                                            onClick={resetDevPreview}
                                        >
                                            {t('collapsePage.resetPreview')}
                                        </UiButton>
                                    ) : null}
                                </div>
                            </section>
                        ) : (
                            <section
                                className="team-grid"
                                aria-label={t('collapsePage.factionOptions')}
                            >
                                {TEAMS.map((team, index) => (
                                    <article
                                        key={team.id}
                                        className={[
                                            'team-card',
                                            pendingTeam === team.id ? 'is-pending' : '',
                                            pendingTeam && pendingTeam !== team.id
                                                ? 'is-dimmed'
                                                : '',
                                        ]
                                            .filter(Boolean)
                                            .join(' ')}
                                        style={
                                            {
                                                '--team-accent': team.accent,
                                                '--team-index': index,
                                            } as CSSProperties
                                        }
                                    >
                                        <div className="team-image">
                                            <img
                                                src={team.image}
                                                alt={localizedValue(team.name, locale)}
                                            />
                                            <span className="team-code">
                                                0{team.id.charCodeAt(0) - 64}
                                            </span>
                                        </div>
                                        <div className="team-body">
                                            <h2>{localizedValue(team.name, locale)}</h2>
                                            <p className="team-location">
                                                {localizedValue(team.location, locale)}
                                            </p>
                                            <p className="team-description">
                                                {localizedValue(team.description, locale)}
                                            </p>
                                            <div className="perk">
                                                <span>◆</span>
                                                {localizedValue(team.perk, locale)}
                                            </div>
                                            <UiButton
                                                type="button"
                                                variant="outlined"
                                                fullWidth
                                                trailingIcon="arrow_forward"
                                                className="team-action-btn"
                                                onClick={() => openConfirmation(team)}
                                            >
                                                {loggedIn || isDevMode ? text.choose : text.login}
                                            </UiButton>
                                        </div>
                                    </article>
                                ))}
                            </section>
                        )}
                    </SwitchTransition>

                    {errorMessage ? (
                        <UiStatePanel
                            state="error"
                            compact
                            className="error-banner"
                            message={errorMessage}
                        />
                    ) : null}

                    <Transition name="confirm-pop" show={pending !== null}>
                        <div
                            className="modal-backdrop"
                            onClick={(event) => {
                                if (event.target === event.currentTarget && !submitting) {
                                    setPendingTeam(null)
                                }
                            }}
                        >
                            <section
                                className="confirm-modal"
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="confirm-title"
                            >
                                <h2 id="confirm-title">{text.confirmTitle}</h2>
                                <p>{text.confirmBody}</p>
                                <div className="modal-actions">
                                    <UiButton
                                        type="button"
                                        variant="outlined"
                                        className="secondary"
                                        disabled={submitting}
                                        onClick={() => setPendingTeam(null)}
                                    >
                                        {text.cancel}
                                    </UiButton>
                                    <UiButton
                                        type="button"
                                        variant="filled"
                                        className="primary"
                                        loading={submitting}
                                        disabled={submitting}
                                        onClick={() => void confirmSelection()}
                                    >
                                        {text.confirm}
                                    </UiButton>
                                </div>
                            </section>
                        </div>
                    </Transition>
                </>
            ) : null}
        </div>
    )
}

export default FallenTeamPage
