import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
    qpluginTabs,
    quickSteps,
    serverHighlights,
    serverMetrics,
    serverModes,
    serverScenes,
    serverSpecs,
} from '@/data/server.js'
import UiButton from '@/components/ui/UiButton.tsx'
import UiTabs from '@/components/ui/UiTabs.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import '@/views/ServerView.css'

const SCENE_COUNT = serverScenes.length
const SCENE_SPAN_RATIO = 0.75

interface SkylineColumn {
    id: number
    height: number
    delay: number
}

const SKYLINE: SkylineColumn[] = Array.from({ length: 28 }, (_, index) => {
    const wave = Math.abs(Math.sin(index * 0.62) * Math.cos(index * 0.27))
    const height = 14 + Math.round(wave * 58) + ((index * 7) % 5) * 3
    return { id: index, height, delay: ((index * 53) % 17) * 55 }
})

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value))
}

function formatCounted(value: number, decimals: number): string {
    return decimals > 0 ? value.toFixed(decimals) : String(Math.round(value))
}

export function ServerPage() {
    const { t, i18n } = useTranslation()
    const locale = i18n.resolvedLanguage === 'en' ? 'en' : 'zh'
    const { isModernUi } = useUiPreferences()

    const [copyStatus, setCopyStatus] = useState<string>('')
    const [activeQPluginTabId, setActiveQPluginTabId] = useState<string>('mechanics')
    const [activeSceneIndex, setActiveSceneIndex] = useState<number>(0)
    const [tickerPaused, setTickerPaused] = useState<boolean>(false)
    const [isPinned, setIsPinned] = useState<boolean>(false)
    const [wipeKey, setWipeKey] = useState<number>(0)
    const [displayMetrics, setDisplayMetrics] = useState<string[]>(() =>
        serverMetrics.map(metric => metric.value)
    )

    const rootElRef = useRef<HTMLDivElement | null>(null)
    const stageElRef = useRef<HTMLElement | null>(null)
    const pinElRef = useRef<HTMLDivElement | null>(null)
    const metricsElRef = useRef<HTMLElement | null>(null)
    const layerElsRef = useRef<Array<HTMLElement | null>>([])

    const copyTimerRef = useRef<number>(0)
    const scrollerElRef = useRef<Element | null>(null)
    const isPinnedRef = useRef<boolean>(false)
    const activeSceneIndexRef = useRef<number>(0)
    const scrollFrameRef = useRef<number>(0)
    const metricsFrameRef = useRef<number>(0)
    const lastStageProgressRef = useRef<number>(-1)
    const lastSceneFractionRef = useRef<number>(-1)
    const didMountSceneRef = useRef<boolean>(false)

    useEffect(() => {
        isPinnedRef.current = isPinned
        activeSceneIndexRef.current = activeSceneIndex
    }, [activeSceneIndex, isPinned])

    const qpluginTabItems = useMemo(
        () =>
            qpluginTabs.map(tab => ({
                key: tab.id,
                label: t(tab.labelKey),
            })),
        [t]
    )

    const activeQPluginTab = useMemo(
        () => qpluginTabs.find(tab => tab.id === activeQPluginTabId) || qpluginTabs[0],
        [activeQPluginTabId]
    )

    const heroWords = useMemo(
        () => t('serverPage.heroTitle').split(' ').filter(Boolean),
        [t]
    )
    const domainChars = useMemo(() => Array.from(serverSpecs.domain), [])

    const tickerItems = useMemo(
        () => [
            serverSpecs.version,
            serverSpecs.maxRailSpeed,
            t('serverPage.specs.authDesc'),
            'QPlugin',
            '20.0 TPS',
            t('serverPage.badgeVanillaSpec'),
            t('serverPage.badgeRelaySync'),
            t('serverPage.survivalName'),
        ],
        [t]
    )

    function layerState(index: number): string {
        if (index === activeSceneIndex) return 'is-active'
        return index < activeSceneIndex ? 'is-past' : 'is-next'
    }

    const stageGeometry = useCallback(() => {
        if (!stageElRef.current || !pinElRef.current) return null
        const scroller = scrollerElRef.current
        const viewport = scroller ? scroller.getBoundingClientRect().top : 0
        const top = stageElRef.current.getBoundingClientRect().top - viewport
        const total = Math.max(1, stageElRef.current.offsetHeight - pinElRef.current.offsetHeight)
        return { scrolled: clamp(-top, 0, total), total }
    }, [])

    const updateStage = useCallback(() => {
        scrollFrameRef.current = 0
        const scroller = scrollerElRef.current

        if (!isPinnedRef.current) {
            const viewportTop = scroller ? scroller.getBoundingClientRect().top : 0
            const threshold = viewportTop + window.innerHeight * 0.35
            let nearest = 0
            layerElsRef.current.forEach((element, index) => {
                if (element && element.getBoundingClientRect().top <= threshold) {
                    nearest = index
                }
            })
            if (nearest !== activeSceneIndexRef.current) {
                setActiveSceneIndex(nearest)
            }
            return
        }

        const geometry = stageGeometry()
        if (!geometry || !pinElRef.current) return

        const progress = geometry.scrolled / geometry.total
        const scaled = progress * SCENE_COUNT
        const index = clamp(Math.floor(scaled), 0, SCENE_COUNT - 1)
        const fraction = clamp(scaled - index, 0, 1)

        if (index !== activeSceneIndexRef.current) {
            setActiveSceneIndex(index)
        }
        if (Math.abs(progress - lastStageProgressRef.current) > 0.0015) {
            lastStageProgressRef.current = progress
            pinElRef.current.style.setProperty('--stage-p', progress.toFixed(4))
        }
        if (Math.abs(fraction - lastSceneFractionRef.current) > 0.003) {
            lastSceneFractionRef.current = fraction
            pinElRef.current.style.setProperty('--scene-f', fraction.toFixed(4))
        }
    }, [stageGeometry])

    const requestStageUpdate = useCallback(() => {
        if (scrollFrameRef.current) return
        scrollFrameRef.current = window.requestAnimationFrame(updateStage)
    }, [updateStage])

    const goToScene = useCallback(
        (index: number) => {
            const target = clamp(index, 0, SCENE_COUNT - 1)
            if (!isPinnedRef.current) {
                layerElsRef.current[target]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                return
            }
            const geometry = stageGeometry()
            if (!geometry) return
            const desired = ((target + 0.5) / SCENE_COUNT) * geometry.total
            const delta = desired - geometry.scrolled
            const options: ScrollToOptions = { top: delta, behavior: 'smooth' }
            if (scrollerElRef.current) {
                scrollerElRef.current.scrollBy(options)
            } else {
                window.scrollBy(options)
            }
        },
        [stageGeometry]
    )

    async function copyText(text: string, label = ''): Promise<void> {
        try {
            await navigator.clipboard.writeText(text)
            setCopyStatus(label || text)
            if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
            copyTimerRef.current = window.setTimeout(() => {
                setCopyStatus('')
            }, 2000)
        } catch (error) {
            console.error('Failed to copy to clipboard:', error)
        }
    }

    useEffect(() => {
        if (!didMountSceneRef.current) {
            didMountSceneRef.current = true
            return
        }
        setWipeKey(prev => prev + 1)
    }, [activeSceneIndex])

    useEffect(() => {
        const scroller = rootElRef.current?.closest('.app-main') || null
        scrollerElRef.current = scroller
        const scrollTarget = scroller || window

        const measureStage = (): void => {
            if (!rootElRef.current) return
            const height = scroller ? scroller.clientHeight : window.innerHeight
            rootElRef.current.style.setProperty(
                '--stage-h',
                `${Math.max(480, Math.round(height))}px`
            )
            if (pinElRef.current) {
                const nextPinned = getComputedStyle(pinElRef.current).position === 'sticky'
                isPinnedRef.current = nextPinned
                setIsPinned(nextPinned)
            }
            requestStageUpdate()
        }

        scrollTarget.addEventListener('scroll', requestStageUpdate, { passive: true })
        window.addEventListener('resize', measureStage)

        let resizeObserver: ResizeObserver | null = null
        if ('ResizeObserver' in window) {
            resizeObserver = new ResizeObserver(measureStage)
            resizeObserver.observe(scroller || document.documentElement)
        }
        measureStage()

        const runMetricCounters = (): void => {
            const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
            if (reduce) {
                setDisplayMetrics(serverMetrics.map(metric => metric.value))
                return
            }

            const duration = 1500
            const start = performance.now()
            const parsed = serverMetrics.map(metric =>
                metric.value.split(/(\d+(?:\.\d+)?)/).map((part, partIndex) => {
                    if (partIndex % 2 === 0) return { text: part }
                    const target = Number(part)
                    const decimals = part.includes('.') ? part.split('.')[1].length : 0
                    const from = target >= 1900 ? target - 28 : 0
                    return { target, from, decimals }
                })
            )

            const tick = (now: number): void => {
                const raw = clamp((now - start) / duration, 0, 1)
                const eased = 1 - Math.pow(1 - raw, 4)
                setDisplayMetrics(
                    parsed.map(tokens =>
                        tokens
                            .map(token => {
                                if ('text' in token && token.text !== undefined) return token.text
                                return formatCounted(
                                    token.from + (token.target - token.from) * eased,
                                    token.decimals
                                )
                            })
                            .join('')
                    )
                )
                if (raw < 1) {
                    metricsFrameRef.current = window.requestAnimationFrame(tick)
                }
            }
            metricsFrameRef.current = window.requestAnimationFrame(tick)
        }

        let metricsObserver: IntersectionObserver | null = null
        if (metricsElRef.current && 'IntersectionObserver' in window) {
            setDisplayMetrics(serverMetrics.map(metric => metric.value.replace(/\d/g, '0')))
            metricsObserver = new IntersectionObserver(
                entries => {
                    if (!entries.some(entry => entry.isIntersecting)) return
                    metricsObserver?.disconnect()
                    runMetricCounters()
                },
                { root: scroller, threshold: 0.35 }
            )
            metricsObserver.observe(metricsElRef.current)
        }

        return () => {
            scrollTarget.removeEventListener('scroll', requestStageUpdate)
            window.removeEventListener('resize', measureStage)
            resizeObserver?.disconnect()
            metricsObserver?.disconnect()
            if (scrollFrameRef.current) window.cancelAnimationFrame(scrollFrameRef.current)
            if (metricsFrameRef.current) window.cancelAnimationFrame(metricsFrameRef.current)
            if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
        }
    }, [requestStageUpdate])

    return (
        <div ref={rootElRef} className="server-intro-page page-shell">
            <div className="page-progress" aria-hidden="true" />

            <header className="hero">
                <div className="hero-skyline" aria-hidden="true">
                    {SKYLINE.map(column => (
                        <span
                            key={column.id}
                            className="skyline-column"
                            style={
                                {
                                    '--col-h': `${column.height}%`,
                                    '--col-d': `${column.delay}ms`,
                                } as CSSProperties
                            }
                        />
                    ))}
                </div>
                <p className="hero-year mono" aria-hidden="true">
                    2022
                </p>

                <div className="wrap hero-body">
                    <h1 className="hero-title">
                        {heroWords.map((word, idx) => (
                            <span key={`${word}-${idx}`} className="hero-word">
                                <span style={{ '--i': idx } as CSSProperties}>{word}</span>
                            </span>
                        ))}
                    </h1>
                    <p className="hero-description">{t('serverPage.heroDescription')}</p>

                    <div
                        className="quick-connect-strip"
                        aria-label={t('serverPage.quickSpecsLabel')}
                    >
                        <div className="spec-cell">
                            <span className="spec-label">{t('serverPage.gameVersion')}</span>
                            <strong className="spec-value mono">{serverSpecs.version}</strong>
                        </div>

                        <div className="spec-cell ip-cell">
                            <span className="spec-label">{t('serverPage.serverAddress')}</span>
                            <div className="ip-row">
                                <strong className="spec-value mono">{serverSpecs.domain}</strong>
                                <UiButton
                                    variant={copyStatus === serverSpecs.domain ? 'filled' : 'tonal'}
                                    size="sm"
                                    icon={copyStatus === serverSpecs.domain ? 'check' : 'content_copy'}
                                    className={`copy-btn${copyStatus === serverSpecs.domain ? ' is-copied' : ''}`}
                                    ariaLabel={t('serverPage.copyIp')}
                                    onClick={() => void copyText(serverSpecs.domain, serverSpecs.domain)}
                                >
                                    {copyStatus === serverSpecs.domain
                                        ? t('serverPage.copied')
                                        : t('serverPage.copyIp')}
                                </UiButton>
                            </div>
                        </div>

                        <div className="spec-cell">
                            <span className="spec-label">{t('serverPage.protocolType')}</span>
                            <strong className="spec-value">{serverSpecs.protocolNote}</strong>
                        </div>

                        <div className="spec-cell">
                            <span className="spec-label">{t('serverPage.authAccess')}</span>
                            <strong className="spec-value auth-badge">
                                {t('serverPage.specs.authDesc')}
                            </strong>
                        </div>

                        <div className="spec-action">
                            <UiButton
                                to="/dashboard"
                                variant="filled"
                                fullWidth
                                className="action-btn-primary"
                            >
                                {t('serverPage.viewStatus')}
                            </UiButton>
                        </div>
                    </div>
                </div>

                <div className="scroll-cue" aria-hidden="true">
                    <span className="scroll-cue-label mono">{t('serverPage.scrollHint')}</span>
                    <span className="scroll-cue-line" />
                </div>
            </header>

            <section className={`ticker${tickerPaused ? ' is-paused' : ''}`}>
                <div className="ticker-viewport" aria-hidden="true">
                    <div className="ticker-track">
                        {[1, 2].map(group => (
                            <div key={group} className="ticker-group">
                                {tickerItems.map((item, idx) => (
                                    <span key={`${group}-${idx}`} className="ticker-item">
                                        <span
                                            className={`ticker-text${idx % 2 === 1 ? ' is-outline' : ''}`}
                                        >
                                            {item}
                                        </span>
                                        <span className="ticker-sep" />
                                    </span>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>
                <button
                    type="button"
                    className="ticker-toggle"
                    aria-label={tickerPaused ? t('serverPage.tickerPlay') : t('serverPage.tickerPause')}
                    onClick={() => setTickerPaused(prev => !prev)}
                >
                    {isModernUi ? (
                        <>
                            <md-ripple />
                            <span className="material-symbols-rounded server-btn-icon" aria-hidden="true">
                                {tickerPaused ? 'play_arrow' : 'pause'}
                            </span>
                        </>
                    ) : !tickerPaused ? (
                        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                            <path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor" />
                        </svg>
                    ) : (
                        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                            <path d="M4 3l9 5-9 5z" fill="currentColor" />
                        </svg>
                    )}
                </button>
            </section>

            <section ref={metricsElRef} className="metrics-section">
                <div className="wrap">
                    <div className="metrics-strip" aria-label={t('serverPage.quickSpecsLabel')}>
                        {serverMetrics.map((metric, idx) => (
                            <article
                                key={metric.id}
                                className="metric-cell"
                                style={{ '--metric-index': idx } as CSSProperties}
                            >
                                <span className="metric-top-bar" aria-hidden="true" />
                                <span className="metric-label">{t(metric.labelKey)}</span>
                                <strong className="metric-value mono">{displayMetrics[idx]}</strong>
                                <span className="metric-sub">{t(metric.subKey)}</span>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className="wrap chapter-intro">
                <h2 className="display-title">{t('serverPage.sceneTitle')}</h2>
                <p className="chapter-intro-lead">{t('serverPage.sceneSubtitle')}</p>
            </section>

            <section
                ref={stageElRef}
                className={`theater${isPinned ? ' is-pinned' : ''}`}
                style={
                    {
                        '--scene-count': SCENE_COUNT,
                        '--scene-span-ratio': SCENE_SPAN_RATIO,
                    } as CSSProperties
                }
            >
                <div ref={pinElRef} className="theater-pin">
                    <div className="theater-bg" aria-hidden="true">
                        {serverScenes.map((scene, idx) => (
                            <span
                                key={scene.id}
                                className={`bg-numeral mono ${layerState(idx)}`}
                            >
                                {scene.index}
                            </span>
                        ))}
                    </div>

                    {wipeKey > 0 && <div key={wipeKey} className="stage-wipe" aria-hidden="true" />}

                    <div className="theater-layers">
                        {serverScenes.map((scene, idx) => (
                            <article
                                key={scene.id}
                                ref={element => {
                                    layerElsRef.current[idx] = element
                                }}
                                className={`scene-layer ${layerState(idx)}`}
                                aria-hidden={isPinned && idx !== activeSceneIndex ? true : undefined}
                                inert={isPinned && idx !== activeSceneIndex ? true : undefined}
                            >
                                <div className="layer-grid">
                                    <div className="layer-narrative">
                                        <div
                                            className="layer-meta reveal-item"
                                            style={{ '--k': 0 } as CSSProperties}
                                        >
                                            <span className="layer-era mono">
                                                {locale === 'zh' ? scene.period : scene.periodEn}
                                            </span>
                                            <span className="layer-count mono">
                                                {scene.index} / {String(SCENE_COUNT).padStart(2, '0')}
                                            </span>
                                        </div>

                                        <h3 className="layer-headline">
                                            <span>{t(scene.titleKey)}</span>
                                        </h3>
                                        <p
                                            className="layer-lead reveal-item"
                                            style={{ '--k': 2 } as CSSProperties}
                                        >
                                            {t(scene.leadKey)}
                                        </p>
                                        <p
                                            className="layer-desc reveal-item"
                                            style={{ '--k': 3 } as CSSProperties}
                                        >
                                            {t(scene.descKey)}
                                        </p>

                                        <div
                                            className="stage-badges reveal-item"
                                            style={{ '--k': 4 } as CSSProperties}
                                        >
                                            {scene.badges.map(badge => (
                                                <span key={badge.key} className="stage-badge">
                                                    <strong>{t(badge.key)}</strong>
                                                    <small className="mono">{badge.value}</small>
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    <div
                                        className="layer-visual reveal-item"
                                        style={{ '--k': 3 } as CSSProperties}
                                    >
                                        <div className="scene-photo-frame">
                                            <picture className="scene-photo-picture">
                                                <source srcSet={scene.imageWebp} type="image/webp" />
                                                <img
                                                    src={scene.image}
                                                    alt={t(scene.imageCaptionKey)}
                                                    className="scene-photo-img"
                                                    loading="lazy"
                                                    decoding="async"
                                                />
                                            </picture>
                                            <div className="photo-caption-bar mono">
                                                <span className="caption-index">{scene.index}</span>
                                                <span className="caption-text">
                                                    {t(scene.imageCaptionKey)}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="scene-specs-matrix mono">
                                            {scene.specs.map(spec => (
                                                <div key={spec.labelKey} className="matrix-cell">
                                                    <span className="matrix-label">
                                                        {t(spec.labelKey)}
                                                    </span>
                                                    <strong className="matrix-value">{spec.value}</strong>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>

                    <div className="theater-rail">
                        <button
                            type="button"
                            className="scene-nav-arrow"
                            aria-label={t('serverPage.prevScene')}
                            disabled={activeSceneIndex === 0}
                            onClick={() => goToScene(activeSceneIndex - 1)}
                        >
                            {isModernUi ? (
                                <>
                                    <md-ripple disabled={activeSceneIndex === 0} />
                                    <span
                                        className="material-symbols-rounded server-nav-icon"
                                        aria-hidden="true"
                                    >
                                        chevron_left
                                    </span>
                                </>
                            ) : (
                                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                                    <path
                                        d="M10 3L5 8l5 5"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.6"
                                    />
                                </svg>
                            )}
                        </button>

                        <div className="rail-segments" role="tablist">
                            {serverScenes.map((scene, idx) => (
                                <button
                                    key={scene.id}
                                    type="button"
                                    className={[
                                        'rail-seg',
                                        activeSceneIndex === idx ? 'is-active' : '',
                                        idx < activeSceneIndex ? 'is-done' : '',
                                    ]
                                        .filter(Boolean)
                                        .join(' ')}
                                    style={{ '--i': idx } as CSSProperties}
                                    role="tab"
                                    aria-selected={activeSceneIndex === idx}
                                    onClick={() => goToScene(idx)}
                                >
                                    {isModernUi && <md-ripple />}
                                    <span className="rail-fill" aria-hidden="true" />
                                    <span className="rail-label">
                                        <span className="rail-num mono">{scene.index}</span>
                                        <span className="rail-name">{t(scene.tagKey)}</span>
                                    </span>
                                </button>
                            ))}
                        </div>

                        <button
                            type="button"
                            className="scene-nav-arrow"
                            aria-label={t('serverPage.nextScene')}
                            disabled={activeSceneIndex === SCENE_COUNT - 1}
                            onClick={() => goToScene(activeSceneIndex + 1)}
                        >
                            {isModernUi ? (
                                <>
                                    <md-ripple disabled={activeSceneIndex === SCENE_COUNT - 1} />
                                    <span
                                        className="material-symbols-rounded server-nav-icon"
                                        aria-hidden="true"
                                    >
                                        chevron_right
                                    </span>
                                </>
                            ) : (
                                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                                    <path
                                        d="M6 3l5 5-5 5"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.6"
                                    />
                                </svg>
                            )}
                        </button>
                    </div>
                </div>
            </section>

            <div className="wrap server-body">
                <section className="server-section">
                    <div className="section-heading">
                        <h2>{t('serverPage.qpluginTitle')}</h2>
                        <p>{t('serverPage.qpluginDescription')}</p>
                    </div>

                    <div className="qplugin-console-panel">
                        <UiTabs
                            value={activeQPluginTabId}
                            items={qpluginTabItems}
                            variant="tabs"
                            ariaLabel={t('serverPage.qpluginTitle')}
                            className="qplugin-tabs-nav"
                            onChange={key => setActiveQPluginTabId(String(key))}
                        />

                        <div
                            id={`qplugin-panel-${activeQPluginTabId}`}
                            className="qplugin-tab-content"
                            role="tabpanel"
                            aria-labelledby={`qplugin-tab-${activeQPluginTabId}`}
                            tabIndex={0}
                        >
                            <div className="qplugin-cards">
                                {activeQPluginTab.items.map(item => (
                                    <article key={item.id} className="qplugin-item-card">
                                        <div className="qplugin-header">
                                            <h3>{t(item.titleKey)}</h3>
                                            <span className="qplugin-badge mono">{t(item.badgeKey)}</span>
                                        </div>
                                        <p className="qplugin-desc">{t(item.descKey)}</p>
                                        <div className="qplugin-terminal-line mono">
                                            <span className="terminal-prompt">$</span>
                                            <code>{item.code}</code>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                <section className="server-section">
                    <div className="section-heading">
                        <h2>{t('serverPage.modesTitle')}</h2>
                        <p>{t('serverPage.modesDescription')}</p>
                    </div>

                    <div className="modes-grid">
                        {serverModes.map((mode, idx) => (
                            <article
                                key={mode.id}
                                className="mode-card"
                                style={{ '--mode-index': idx } as CSSProperties}
                            >
                                <div className="mode-header">
                                    <div className="mode-identity">
                                        <h3>{t(mode.nameKey)}</h3>
                                        <span className="mode-tag">{t(mode.tagKey)}</span>
                                    </div>
                                    <button
                                        type="button"
                                        className="mode-command mono"
                                        title={t('serverPage.copyIp')}
                                        onClick={() => void copyText(mode.command, mode.command)}
                                    >
                                        {isModernUi && <md-ripple />}
                                        <code>{mode.command}</code>
                                        <span className="command-copy-tag">
                                            {copyStatus === mode.command
                                                ? t('serverPage.copied')
                                                : t('commandPage.copy')}
                                        </span>
                                    </button>
                                </div>

                                <p className="mode-desc">{t(mode.descKey)}</p>

                                <ul className="mode-features">
                                    {mode.features.map(featureKey => (
                                        <li key={featureKey}>
                                            <span className="feature-square" aria-hidden="true" />
                                            <span>{t(featureKey)}</span>
                                        </li>
                                    ))}
                                </ul>
                            </article>
                        ))}
                    </div>
                </section>

                <section className="server-section">
                    <div className="section-heading">
                        <h2>{t('serverPage.featuresTitle')}</h2>
                        <p>{t('serverPage.featuresDescription')}</p>
                    </div>

                    <div className="features-grid">
                        {serverHighlights.map((item, idx) => (
                            <article
                                key={item.id}
                                className="feature-card"
                                style={{ '--feat-index': idx } as CSSProperties}
                            >
                                <div className="feature-header">
                                    <h3>{t(item.nameKey)}</h3>
                                    {item.command && (
                                        <code className="feature-command mono">{item.command}</code>
                                    )}
                                </div>
                                <p className="feature-desc">{t(item.descKey)}</p>
                                {item.link && (
                                    <div className="feature-link-wrap">
                                        <UiButton
                                            to={item.link}
                                            variant="tonal"
                                            size="sm"
                                            trailingIcon="arrow_forward"
                                            className="feature-link"
                                        >
                                            {t('serverPage.exploreTitle')}
                                            {!isModernUi && (
                                                <span className="link-arrow" aria-hidden="true">
                                                    -&gt;
                                                </span>
                                            )}
                                        </UiButton>
                                    </div>
                                )}
                            </article>
                        ))}
                    </div>
                </section>

                <section className="server-section">
                    <div className="section-heading">
                        <h2>{t('serverPage.stepsTitle')}</h2>
                        <p>{t('serverPage.stepsDescription')}</p>
                    </div>

                    <div className="steps-grid">
                        {quickSteps.map((item, idx) => (
                            <article
                                key={item.step}
                                className="step-card"
                                style={{ '--step-index': idx } as CSSProperties}
                            >
                                <span className="step-num mono" aria-hidden="true">
                                    {item.step}
                                </span>
                                <div className="step-content">
                                    <h3>{t(item.titleKey)}</h3>
                                    <p>{t(item.descKey)}</p>
                                </div>
                                {item.link && item.actionKey && (
                                    <UiButton
                                        to={item.link}
                                        variant="filled"
                                        size="sm"
                                        className="step-action"
                                    >
                                        {t(item.actionKey)}
                                    </UiButton>
                                )}
                            </article>
                        ))}
                    </div>
                </section>

                <section className="server-section quick-links-section">
                    <div className="section-heading">
                        <h2>{t('serverPage.quickLinksTitle')}</h2>
                    </div>

                    <div className="quick-links-grid">
                        <Link to="/dashboard" className="quick-link-card">
                            {isModernUi && <md-ripple />}
                            <strong>{t('mainPage.dashboard')}</strong>
                            <span>{t('mainPage_description.dashboard')}</span>
                        </Link>
                        <Link to="/rankings" className="quick-link-card">
                            {isModernUi && <md-ripple />}
                            <strong>{t('mainPage.rankings')}</strong>
                            <span>{t('mainPage_description.rankings')}</span>
                        </Link>
                        <Link to="/transport" className="quick-link-card">
                            {isModernUi && <md-ripple />}
                            <strong>{t('mainPage.transport')}</strong>
                            <span>{t('mainPage_description.transport')}</span>
                        </Link>
                        <Link to="/guides" className="quick-link-card">
                            {isModernUi && <md-ripple />}
                            <strong>{t('nav.wiki_guides')}</strong>
                            <span>{t('nav.wiki_guides_description')}</span>
                        </Link>
                    </div>
                </section>
            </div>

            <section className="finale">
                <div className="wrap finale-inner">
                    <h2 className="finale-title">{t('serverPage.ctaTitle')}</h2>
                    <button
                        type="button"
                        className="finale-address mono"
                        aria-label={t('serverPage.ctaAddress')}
                        onClick={() => void copyText(serverSpecs.domain, serverSpecs.domain)}
                    >
                        {domainChars.map((char, idx) => (
                            <span
                                key={idx}
                                className="address-char"
                                style={{ '--ci': idx } as CSSProperties}
                                aria-hidden="true"
                            >
                                {char}
                            </span>
                        ))}
                        <span className="sr-only">{serverSpecs.domain}</span>
                    </button>
                    <div className="finale-actions">
                        <span className="finale-hint mono">
                            {copyStatus === serverSpecs.domain
                                ? t('serverPage.copied')
                                : t('serverPage.copyIp')}
                        </span>
                        <UiButton to="/register" variant="tonal" size="lg" className="finale-link">
                            {t('serverPage.step1Action')}
                        </UiButton>
                        <UiButton
                            to="/dashboard"
                            variant="outlined"
                            size="lg"
                            className="finale-link is-ghost"
                        >
                            {t('serverPage.viewStatus')}
                        </UiButton>
                    </div>
                </div>
            </section>
        </div>
    )
}

export default ServerPage
