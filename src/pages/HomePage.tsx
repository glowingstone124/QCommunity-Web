import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
    type PointerEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { loadNewsFeed } from '@/utils/newsFeed'
import { initHomeShaderBackground } from '@/utils/homeShader'
import UiButton from '@/components/ui/UiButton.tsx'
import HomeCardThemeBar from '@/components/home/HomeCardThemeBar.tsx'
import HomeExpressiveBackdrop from '@/components/home/HomeExpressiveBackdrop.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import { refreshPlayerCardTheme } from '@/composables/usePlayerCardTheme.ts'
import { homeCampaign, regularHome } from '@/data/home'
import { collapseSchedule } from '@/data/collapse.js'
import '@/views/styles/home/content.css'
import '@/views/styles/home/news.css'
import '@/views/styles/home/effects.css'

const HOME_MOTION_PAUSED_KEY = 'qhub.home-motion-paused'

interface NewsFeedItemRaw {
    id: string
    date: string
    image?: string
    to: string
    type: Record<string, string>
    title: Record<string, string>
    description: Record<string, string>
}

interface LocalizedNewsItem {
    id: string
    date: string
    image?: string
    to: string
    isFeatured: boolean
    type: string
    title: string
    description: string
}

type HeroWordToken =
    | { space: true; text: string }
    | { space: false; chars: Array<{ ch: string; i: number }> }

function readInitialMotionPaused(): boolean {
    if (typeof window === 'undefined') return false
    try {
        return localStorage.getItem(HOME_MOTION_PAUSED_KEY) === '1'
    } catch {
        return false
    }
}

function XiaohongshuMark() {
    return (
        <svg viewBox="0 0 24 24" width="1.5em" height="1.5em" fill="currentColor" aria-hidden="true">
            <rect x="2.5" y="3.5" width="19" height="17" rx="4.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
            <path d="M6.6 15.2l2.1-6.4h1.6l-2.1 6.4H6.6zm4.6-6.4h1.5l1.1 3.3 1.1-3.3h1.5l-1.9 6.4h-1.4l-1.9-6.4zm5.1 0H18v6.4h-1.7V8.8z" />
        </svg>
    )
}

function BilibiliMark() {
    return (
        <svg viewBox="0 0 24 24" width="1.5em" height="1.5em" fill="currentColor" aria-hidden="true">
            <path d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906L17.813 4.653zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773H5.333zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c0-.373.129-.689.386-.947.258-.257.574-.386.947-.386zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373z" />
        </svg>
    )
}

export function HomePage() {
    const { t, i18n } = useTranslation()
    const localeKey = i18n.resolvedLanguage === 'en' ? 'en' : 'zh'
    const { isModernUi } = useUiPreferences()

    const shaderCanvasRef = useRef<HTMLCanvasElement | null>(null)
    const homeRootRef = useRef<HTMLDivElement | null>(null)
    const revealObserverRef = useRef<IntersectionObserver | null>(null)

    const [newsItems, setNewsItems] = useState<NewsFeedItemRaw[]>([])
    const [isMotionPaused, setIsMotionPaused] = useState<boolean>(readInitialMotionPaused)

    const currentYear = new Date().getFullYear()
    const activeHome = homeCampaign.enabled ? homeCampaign : regularHome
    const heroTitle = t(activeHome.titleKey)

    const heroWords = useMemo<HeroWordToken[]>(() => {
        const words = heroTitle.split(/(\s+)/)
        let index = 0
        return words.map(word => {
            if (/^\s+$/.test(word)) {
                return { space: true, text: word }
            }
            return {
                space: false,
                chars: Array.from(word).map(ch => ({ ch, i: index++ })),
            }
        })
    }, [heroTitle])

    const localizedNews = useMemo<LocalizedNewsItem[]>(() => {
        return newsItems.slice(0, 20).map((item, index) => ({
            id: item.id,
            date: item.date,
            image: item.image,
            to: item.to,
            isFeatured: homeCampaign.enabled
                ? item.id === homeCampaign.featuredNewsId || (!homeCampaign.featuredNewsId && index === 0)
                : index === 0,
            type: item.type[localeKey] || item.type.zh,
            title: item.title[localeKey] || item.title.zh,
            description: item.description[localeKey] || item.description.zh,
        }))
    }, [newsItems, localeKey])

    const featuredNews = useMemo<LocalizedNewsItem | null>(
        () => localizedNews.find(item => item.isFeatured) || localizedNews[0] || null,
        [localizedNews]
    )

    const regularNews = useMemo<LocalizedNewsItem[]>(
        () => localizedNews.filter(item => item.id !== featuredNews?.id),
        [localizedNews, featuredNews]
    )

    const toggleHomeMotion = useCallback((): void => {
        setIsMotionPaused(prev => {
            const next = !prev
            try {
                localStorage.setItem(HOME_MOTION_PAUSED_KEY, next ? '1' : '0')
            } catch {
                // Ignore restricted storage; state remains active for current session.
            }
            return next
        })
    }, [])

    function onFeaturedTilt(event: PointerEvent<HTMLElement>): void {
        if (
            !isModernUi ||
            !window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches ||
            window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
        ) {
            return
        }
        const el = event.currentTarget
        if (!el || el.classList.contains('news-item--collapse')) return
        const rect = el.getBoundingClientRect()
        if (!rect.width || !rect.height) return
        const px = (event.clientX - rect.left) / rect.width - 0.5
        const py = (event.clientY - rect.top) / rect.height - 0.5
        el.style.setProperty('--tilt-x', `${(py * -3).toFixed(2)}deg`)
        el.style.setProperty('--tilt-y', `${(px * 3).toFixed(2)}deg`)
    }

    function resetFeaturedTilt(event: PointerEvent<HTMLElement>): void {
        const el = event.currentTarget
        if (!el) return
        el.style.removeProperty('--tilt-x')
        el.style.removeProperty('--tilt-y')
    }

    const observeRevealItems = useCallback((): void => {
        const elements = homeRootRef.current?.querySelectorAll('.reveal-item:not(.is-observed)') || []
        for (const element of elements) {
            element.classList.add('is-observed')
            if (revealObserverRef.current) {
                revealObserverRef.current.observe(element)
            } else {
                element.classList.add('is-visible')
            }
        }
    }, [])

    useEffect(() => {
        if (isModernUi) return
        const canvas = shaderCanvasRef.current
        if (!canvas) return
        const cleanup = initHomeShaderBackground(canvas) || (() => {})
        return () => {
            cleanup()
        }
    }, [isModernUi])

    useEffect(() => {
        const rootEl = homeRootRef.current
        const stageEl = rootEl?.closest('.app-main')
        if (!rootEl || !stageEl) return
        function syncStage(): void {
            const rect = stageEl!.getBoundingClientRect()
            rootEl!.style.setProperty('--home-stage-top', `${rect.top}px`)
            rootEl!.style.setProperty('--home-stage-height', `${rect.height}px`)
        }
        syncStage()
        const observer = new ResizeObserver(syncStage)
        observer.observe(stageEl)
        window.addEventListener('resize', syncStage)
        return () => {
            observer.disconnect()
            window.removeEventListener('resize', syncStage)
        }
    }, [])

    useEffect(() => {
        const rootEl = homeRootRef.current
        const scrollContainer = rootEl?.closest('.app-main') || window
        let scrollTicking = false

        function handleScroll(): void {
            if (scrollTicking) return
            scrollTicking = true
            window.requestAnimationFrame(() => {
                const container = homeRootRef.current?.closest('.app-main') || document.documentElement
                const scrollY = container ? container.scrollTop : window.scrollY || 0
                const threshold = Math.max(window.innerHeight * 0.55, 200)
                const progress = Math.min(Math.max(scrollY / threshold, 0), 1)
                if (homeRootRef.current) {
                    homeRootRef.current.style.setProperty(
                        '--feed-scroll-progress',
                        progress.toFixed(3)
                    )
                }
                scrollTicking = false
            })
        }

        scrollContainer.addEventListener('scroll', handleScroll, { passive: true })
        window.addEventListener('scroll', handleScroll, { passive: true })
        handleScroll()

        if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
            revealObserverRef.current = new IntersectionObserver(
                entries => {
                    for (const entry of entries) {
                        if (!entry.isIntersecting) continue
                        entry.target.classList.add('is-visible')
                        revealObserverRef.current?.unobserve(entry.target)
                    }
                },
                { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
            )
        }

        let disposed = false
        async function syncNewsFeed(): Promise<void> {
            const items = (await loadNewsFeed()) as NewsFeedItemRaw[]
            if (!disposed) {
                setNewsItems(items)
            }
        }

        void Promise.all([syncNewsFeed(), refreshPlayerCardTheme()])
        const newsRefreshTimer = window.setInterval(() => {
            void syncNewsFeed()
        }, 15000)

        return () => {
            disposed = true
            scrollContainer.removeEventListener('scroll', handleScroll)
            window.removeEventListener('scroll', handleScroll)
            window.clearInterval(newsRefreshTimer)
            revealObserverRef.current?.disconnect()
            revealObserverRef.current = null
        }
    }, [])

    useEffect(() => {
        observeRevealItems()
    }, [localizedNews, observeRevealItems])

    const rootClassName = [
        'home page-shell',
        homeCampaign.enabled ? 'home--campaign' : '',
        isMotionPaused ? 'home--motion-paused' : '',
    ]
        .filter(Boolean)
        .join(' ')

    const collapseLaunchText = t(
        localeKey === 'zh' ? 'homeCampaign.launches' : 'homeCampaign.launchesEn',
        {
            date:
                (collapseSchedule.startDateShortText as Record<string, string>)[localeKey] ||
                collapseSchedule.startDateShortText.zh,
        }
    )

    return (
        <div ref={homeRootRef} className={rootClassName}>
            {isModernUi ? (
                <HomeExpressiveBackdrop paused={isMotionPaused} />
            ) : (
                <>
                    <canvas
                        ref={shaderCanvasRef}
                        className="shader-background"
                        aria-hidden="true"
                    />
                    <div className="shader-scroll-overlay" aria-hidden="true" />
                </>
            )}

            <div className="home-content">
                <section
                    className="home-hero"
                    aria-labelledby="home-title"
                    data-guide-target="home-hero"
                >
                    <div className="hero-copy">
                        <h1 id="home-title" aria-label={heroTitle}>
                            {isModernUi
                                ? heroWords.map((word, wordIdx) =>
                                      word.space ? (
                                          word.text
                                      ) : (
                                          <span key={wordIdx} className="hero-word" aria-hidden="true">
                                              {word.chars.map(charItem => (
                                                  <span
                                                      key={charItem.i}
                                                      className="hero-char"
                                                      style={{ '--ci': charItem.i } as CSSProperties}
                                                  >
                                                      {charItem.ch}
                                                  </span>
                                              ))}
                                          </span>
                                      )
                                  )
                                : heroTitle}
                        </h1>
                        {isModernUi && <HomeCardThemeBar />}
                        {homeCampaign.enabled && (
                            <div className="collapse-choice-prompt">
                                <div className="choice-prompt-signal" aria-hidden="true">
                                    <span />
                                    <span />
                                    <span />
                                </div>
                                <div className="choice-prompt-copy">
                                    <strong>{collapseLaunchText}</strong>
                                    <p>
                                        {t(
                                            localeKey === 'zh'
                                                ? 'homeCampaign.description'
                                                : 'homeCampaign.descriptionEn'
                                        )}
                                    </p>
                                </div>
                                <UiButton
                                    className="choice-prompt-action"
                                    variant="filled"
                                    to="/collapse"
                                    trailingIcon="arrow_forward"
                                >
                                    <span>
                                        {t(
                                            localeKey === 'zh'
                                                ? 'homeCampaign.explore'
                                                : 'homeCampaign.exploreEn'
                                        )}
                                    </span>
                                    {!isModernUi && <span aria-hidden="true">&rarr;</span>}
                                </UiButton>
                            </div>
                        )}
                    </div>

                    <a
                        className="scroll-cue"
                        href="#home-news"
                        aria-label={t('homePage.scroll_to_feed')}
                    >
                        <span>{t('homePage.scroll_to_feed')}</span>
                        <span className="scroll-cue-line" aria-hidden="true" />
                    </a>

                    {isModernUi && (
                        <button
                            type="button"
                            className="hero-motion-toggle"
                            data-testid="home-motion-toggle"
                            aria-label={
                                isMotionPaused ? t('homePage.motion_play') : t('homePage.motion_pause')
                            }
                            title={
                                isMotionPaused ? t('homePage.motion_play') : t('homePage.motion_pause')
                            }
                            onClick={toggleHomeMotion}
                        >
                            <md-ripple />
                            <span className="material-symbols-rounded" aria-hidden="true">
                                {isMotionPaused ? 'play_arrow' : 'pause'}
                            </span>
                        </button>
                    )}
                </section>

                <section
                    id="home-news"
                    className="news-feed"
                    aria-labelledby="news-title"
                    data-guide-target="home-news"
                >
                    <header className="section-heading">
                        <h2 id="news-title">{t('homePage.latest_news')}</h2>
                    </header>

                    {featuredNews && (
                        <article
                            className={[
                                'news-item news-item--featured reveal-item',
                                !featuredNews.image ? 'news-item--text-only' : '',
                                featuredNews.id === '2026collapse' ? 'news-item--collapse' : '',
                            ]
                                .filter(Boolean)
                                .join(' ')}
                            onPointerMove={onFeaturedTilt}
                            onPointerLeave={resetFeaturedTilt}
                        >
                            {featuredNews.image && (
                                <div className="news-image">
                                    <img
                                        src={featuredNews.image}
                                        alt={featuredNews.title}
                                        loading="lazy"
                                    />
                                </div>
                            )}
                            <div className="news-body">
                                <h3>{featuredNews.title}</h3>
                                <div className="news-meta">
                                    <span>{featuredNews.type}</span>
                                    <time dateTime={featuredNews.date}>{featuredNews.date}</time>
                                </div>
                                {featuredNews.id === '2026collapse' && (
                                    <p className="news-deck">{featuredNews.description}</p>
                                )}
                                <UiButton
                                    className="news-link"
                                    variant={featuredNews.id === '2026collapse' ? 'danger' : 'tonal'}
                                    size="sm"
                                    to={featuredNews.to}
                                    trailingIcon="arrow_forward"
                                >
                                    <span>{t('homePage.read_more')}</span>
                                    {!isModernUi && (
                                        <span className="news-link-arrow" aria-hidden="true" />
                                    )}
                                </UiButton>
                            </div>
                        </article>
                    )}

                    {regularNews.length > 0 && (
                        <div className="news-list">
                            {regularNews.map((item, index) => (
                                <article
                                    key={item.id}
                                    className={[
                                        'news-item reveal-item',
                                        !item.image ? 'news-item--text-only' : '',
                                        item.id === '2026collapse' ? 'news-item--collapse' : '',
                                    ]
                                        .filter(Boolean)
                                        .join(' ')}
                                    style={{ '--reveal-order': Math.min(index, 5) } as CSSProperties}
                                >
                                    {item.image && (
                                        <div className="news-image">
                                            <img src={item.image} alt={item.title} loading="lazy" />
                                        </div>
                                    )}
                                    <div className="news-body">
                                        <h3>{item.title}</h3>
                                        <div className="news-meta">
                                            <span>{item.type}</span>
                                            <time dateTime={item.date}>{item.date}</time>
                                        </div>
                                        <UiButton
                                            className="news-link"
                                            variant="tonal"
                                            size="sm"
                                            to={item.to}
                                            trailingIcon="arrow_forward"
                                        >
                                            <span>{t('homePage.read_more')}</span>
                                            {!isModernUi && (
                                                <span className="news-link-arrow" aria-hidden="true" />
                                            )}
                                        </UiButton>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>

                <footer className="home-footer reveal-item">
                    <div className="footer-brand">
                        <strong>Quantum Original</strong>
                        <div className="logos">
                            <a
                                className="logo"
                                href="https://www.xiaohongshu.com/user/profile/68d2279d000000001a0061da"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={t('homePage.social_xiaohongshu')}
                                title={t('homePage.social_xiaohongshu')}
                            >
                                <XiaohongshuMark />
                            </a>
                            <a
                                className="logo"
                                href="https://space.bilibili.com/1092677075"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={t('homePage.social_bilibili')}
                                title={t('homePage.social_bilibili')}
                            >
                                <BilibiliMark />
                            </a>
                        </div>
                        <p>
                            Copyright {currentYear} Quantum Original &amp; Holographic Lab. All
                            rights reserved.
                        </p>
                    </div>
                </footer>
            </div>
        </div>
    )
}

export default HomePage
