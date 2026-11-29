import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type FocusEvent,
    type MouseEvent,
} from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useHeaderProfile } from '../composables/useHeaderProfile.ts'
import { useOnboardingGuide } from '../composables/useOnboardingGuide.ts'
import { useUiPreferences } from '../composables/useUiPreferences.ts'
import { setAppLocale } from '../i18n.ts'
import AppNavigation, { type AppNavigationItem } from './ui/AppNavigation.tsx'
import { SwitchTransition, Transition } from './ui/Transition.tsx'
import './NavBar.css'
import './NavBarResponsive.css'

interface NavCategoryItem {
    path: string
    label: string
    description: string
    external?: boolean
    target?: string
}

interface NavCategory {
    key: string
    label: string
    title: string
    items: NavCategoryItem[]
}

function isExternalUrl(path: string): boolean {
    return /^[a-z][a-z0-9+.-]*:\/\//i.test(path) || path.startsWith('mailto:') || path.startsWith('tel:')
}

export function NavBar() {
    const location = useLocation()
    const navigate = useNavigate()
    const { i18n, t } = useTranslation()
    const { avatarUrl, loggedIn, playtime, username } = useHeaderProfile()
    const { isGuideButtonVisible, openGuide } = useOnboardingGuide()
    const { isModernUi, resolvedTheme, toggleUiMode, toggleResolvedTheme } = useUiPreferences()

    const [activeNavKey, setActiveNavKey] = useState<string | null>(null)
    const [megaPanelHeight, setMegaPanelHeight] = useState<string>('auto')
    const clearNavTimerRef = useRef<number>(0)

    const isNavHovered = activeNavKey !== null
    const nextLocaleLabel = t(i18n.language === 'zh' ? 'nav.language_english' : 'nav.language_chinese')
    const nextThemeLabel = t(resolvedTheme === 'dark' ? 'nav.theme_light' : 'nav.theme_dark')

    const navCategories: NavCategory[] = useMemo(
        () => [
            {
                key: 'community',
                label: t('nav.community'),
                title: loggedIn
                    ? t('nav.community_title_logged_in')
                    : t('nav.community_title_guest'),
                items: loggedIn
                    ? [
                          {
                              path: '/terms',
                              label: t('nav.terms'),
                              description: t('nav.terms_description'),
                          },
                          {
                              path: '/query',
                              label: t('mainPage.query'),
                              description: t('mainPage_description.query'),
                          },
                          {
                              path: '/messages',
                              label: t('mainPage.message_list'),
                              description: t('mainPage_description.message_list'),
                          },
                      ]
                    : [
                          {
                              path: '/terms',
                              label: t('nav.terms'),
                              description: t('nav.terms_description'),
                          },
                          {
                              path: '/login',
                              label: t('nav.sign_in'),
                              description: t('nav.sign_in_description'),
                          },
                          {
                              path: '/register',
                              label: t('mainPage.register'),
                              description: t('mainPage_description.register'),
                          },
                      ],
            },
            {
                key: 'server',
                label: t('nav.server'),
                title: t('nav.server_title'),
                items: [
                    {
                        path: '/server',
                        label: t('nav.server_intro'),
                        description: t('nav.server_intro_description'),
                    },
                    {
                        path: '/dashboard',
                        label: t('mainPage.dashboard'),
                        description: t('mainPage_description.dashboard'),
                    },
                    {
                        path: '/rankings',
                        label: t('mainPage.rankings'),
                        description: t('mainPage_description.rankings'),
                    },
                    {
                        path: '/transport',
                        label: t('mainPage.transport'),
                        description: t('mainPage_description.transport'),
                    },
                    {
                        path: '/sponsors',
                        label: t('mainPage.greetings'),
                        description: t('mainPage_description.greetings'),
                    },
                ],
            },
            {
                key: 'guides',
                label: t('nav.content'),
                title: t('nav.content_title'),
                items: [
                    {
                        path: '/collapse',
                        label: t('collapsePage.chooseFaction'),
                        description: t('collapsePage.registerPreference'),
                    },
                    {
                        path: '/news',
                        label: t('nav.news'),
                        description: t('nav.news_description'),
                    },
                    {
                        path: '/guides',
                        label: t('nav.wiki_guides'),
                        description: t('nav.wiki_guides_description'),
                    },
                ],
            },
            {
                key: 'explore',
                label: t('nav.explore'),
                title: loggedIn
                    ? t('nav.explore_title_logged_in')
                    : t('nav.explore_title_guest'),
                items: loggedIn
                    ? [
                          {
                              path: 'https://ai.qoriginal.vip',
                              external: true,
                              target: '_blank',
                              label: t('nav.ai_service'),
                              description: t('nav.ai_service_description'),
                          },
                          {
                              path: '/advancements',
                              label: t('mainPage.advancements'),
                              description: t('mainPage_description.advancements'),
                          },
                          {
                              path: '/miscs',
                              label: t('mainPage.miscs'),
                              description: t('mainPage_description.miscs'),
                          },
                      ]
                    : [
                          {
                              path: 'https://ai.qoriginal.vip',
                              external: true,
                              target: '_blank',
                              label: t('nav.ai_service'),
                              description: t('nav.ai_service_description'),
                          },
                          {
                              path: '/login',
                              label: t('nav.sign_in'),
                              description: t('nav.explore_sign_in_description'),
                          },
                          {
                              path: '/register',
                              label: t('mainPage.register'),
                              description: t('mainPage_description.register'),
                          },
                      ],
            },
            {
                key: 'join',
                label: t('nav.join_us'),
                title: t('nav.join_us_title'),
                items: [
                    {
                        path: 'https://qm.qq.com/q/ca25kxwf0k',
                        external: true,
                        label: t('nav.join_us_qq'),
                        description: t('nav.join_us_qq_description'),
                    },
                ],
            },
        ],
        [t, loggedIn]
    )

    const activeNavCategory = useMemo(
        () => navCategories.find((category) => category.key === activeNavKey) || null,
        [navCategories, activeNavKey]
    )

    // Keep the last open category rendered while the panel plays its leave transition.
    const [panelCategory, setPanelCategory] = useState<NavCategory | null>(activeNavCategory)
    if (activeNavCategory && activeNavCategory !== panelCategory) {
        setPanelCategory(activeNavCategory)
    }

    const isPathActive = useCallback(
        (itemPath: string): boolean => {
            if (!itemPath || isExternalUrl(itemPath)) return false
            if (itemPath === '/') return location.pathname === '/'
            return location.pathname === itemPath || location.pathname.startsWith(`${itemPath}/`)
        },
        [location.pathname]
    )

    const primaryNavItems: AppNavigationItem[] = useMemo(
        () =>
            navCategories.map((category) => ({
                key: category.key,
                label: category.label,
                hasSubmenu: true,
                current: category.items.some((item) => isPathActive(item.path)),
            })),
        [navCategories, isPathActive]
    )

    const activeMegaItems: AppNavigationItem[] = useMemo(
        () =>
            (panelCategory?.items || []).map((item) => ({
                key: item.path,
                path: item.path,
                external: item.external,
                target: item.target,
                label: item.label,
                description: item.description,
                current: isPathActive(item.path),
            })),
        [panelCategory, isPathActive]
    )

    // Callback ref: measures on mount and follows content size changes until the node unmounts.
    const megaPanelContentRef = useCallback((node: HTMLDivElement | null) => {
        if (!node) return undefined
        const measure = () => setMegaPanelHeight(`${node.offsetHeight}px`)
        measure()
        if (typeof ResizeObserver !== 'function') return undefined
        const observer = new ResizeObserver(measure)
        observer.observe(node)
        return () => observer.disconnect()
    }, [])

    const cancelClearActiveNav = useCallback(() => {
        if (clearNavTimerRef.current) {
            window.clearTimeout(clearNavTimerRef.current)
            clearNavTimerRef.current = 0
        }
    }, [])

    useEffect(() => () => cancelClearActiveNav(), [cancelClearActiveNav])

    const setActiveNav = (key: string) => {
        cancelClearActiveNav()
        setActiveNavKey(key)
    }

    const toggleActiveNav = (key: string) => {
        cancelClearActiveNav()
        setActiveNavKey((prev) => (prev === key ? null : key))
    }

    const closeNav = () => {
        cancelClearActiveNav()
        setActiveNavKey(null)
    }

    const clearActiveNav = (event?: FocusEvent<HTMLElement> | MouseEvent<HTMLElement>) => {
        if (event && 'relatedTarget' in event && event.currentTarget?.contains(event.relatedTarget as Node | null)) {
            return
        }
        clearNavTimerRef.current = window.setTimeout(() => {
            setActiveNavKey(null)
        }, 120)
    }

    const goTo = (item: AppNavigationItem) => {
        cancelClearActiveNav()
        setActiveNavKey(null)
        const path = item.path || ''
        if (!path) return
        if (item.external || isExternalUrl(path)) {
            window.open(path, item.target || '_blank', 'noopener,noreferrer')
            return
        }
        navigate(path)
    }

    const toggleLang = () => {
        const nextLang = i18n.language === 'zh' ? 'en' : 'zh'
        setAppLocale(nextLang)
    }

    const onThemeToggle = (event: MouseEvent<HTMLButtonElement>) => {
        let x = event.clientX || 0
        let y = event.clientY || 0
        if (!x && !y) {
            const rect = event.currentTarget.getBoundingClientRect()
            x = rect.left + rect.width / 2
            y = rect.top + rect.height / 2
        }
        toggleResolvedTheme({ animate: true, origin: { x, y } })
    }

    return (
        <>
            <div className={`background-blur${isNavHovered ? ' active' : ''}`} />
            <header className="app-header">
                <div className="header-content">
                    <button type="button" className="logo-section" onClick={() => navigate('/')}>
                        {isModernUi ? <md-ripple /> : null}
                        <img
                            className="logo-mark"
                            src="/images/qhub_icon_square_4096.png"
                            alt=""
                            aria-hidden="true"
                        />
                        <span className="logo-text">QHub</span>
                    </button>

                    <div
                        className="navigation-zone"
                        data-guide-target="navigation"
                        onMouseLeave={(e) => clearActiveNav(e)}
                        onBlur={(e) => clearActiveNav(e)}
                        onKeyDown={(e) => {
                            if (e.key === 'Escape') closeNav()
                        }}
                    >
                        <AppNavigation
                            activeKey={activeNavKey}
                            ariaLabel={t('common.mainNavigation')}
                            className="primary-nav"
                            density="header"
                            items={primaryNavItems}
                            orientation="horizontal"
                            onActivate={(item) => setActiveNav(String(item.key))}
                            onSelect={(item) => toggleActiveNav(String(item.key))}
                        />
                        <Transition name="mega-shell" show={activeNavCategory !== null}>
                            <div
                                className="mega-panel"
                                style={{ height: megaPanelHeight }}
                                onMouseEnter={cancelClearActiveNav}
                            >
                                {panelCategory ? (
                                    <SwitchTransition name="mega-content" itemKey={panelCategory.key}>
                                        <div ref={megaPanelContentRef} className="mega-panel-inner">
                                            <div className="mega-panel-heading">
                                                <strong>{panelCategory.title}</strong>
                                            </div>

                                            <AppNavigation
                                                className="mega-links"
                                                items={activeMegaItems}
                                                ariaLabel={t('common.mainNavigationLink')}
                                                density="compact"
                                                orientation="vertical"
                                                onSelect={goTo}
                                            />
                                        </div>
                                    </SwitchTransition>
                                ) : null}
                            </div>
                        </Transition>
                    </div>

                    <div className="user-section" data-guide-target="account">
                        {!loggedIn ? (
                            <button
                                type="button"
                                className="login-alert"
                                onClick={() => navigate('/login')}
                            >
                                {isModernUi ? <md-ripple /> : null}
                                {isModernUi ? (
                                    <span className="material-symbols-rounded" aria-hidden="true">
                                        login
                                    </span>
                                ) : null}
                                <span className="alert-text">{t('common.loginAlert')}</span>
                            </button>
                        ) : (
                            <>
                                <div className="user-info">
                                    <span className="user-name">{username}</span>
                                    <span className="user-role">
                                        {t('mainPage.greeting_text', { played: playtime })}
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    className="avatar-container"
                                    onClick={() => navigate('/account')}
                                >
                                    {isModernUi ? <md-ripple /> : null}
                                    <img src={avatarUrl} alt="User Avatar" className="user-avatar" />
                                    <span className="avatar-label">{t('mainPage.account_center')}</span>
                                </button>
                            </>
                        )}

                        <div className="header-actions">
                            <button
                                type="button"
                                className={`ui-mode-btn${isModernUi ? ' is-modern' : ''}`}
                                aria-pressed={isModernUi}
                                title={
                                    isModernUi
                                        ? t('nav.ui_switch_to_classic')
                                        : t('nav.ui_switch_to_modern')
                                }
                                aria-label={
                                    isModernUi
                                        ? t('nav.ui_switch_to_classic')
                                        : t('nav.ui_switch_to_modern')
                                }
                                onClick={() => toggleUiMode()}
                            >
                                {isModernUi ? <md-ripple /> : null}
                                {isModernUi ? (
                                    <span className="material-symbols-rounded" aria-hidden="true">
                                        palette
                                    </span>
                                ) : (
                                    <span className="ui-mode-indicator" aria-hidden="true" />
                                )}
                                <span className="ui-mode-text">
                                    {isModernUi ? t('nav.ui_mode_modern') : t('nav.ui_mode_classic')}
                                </span>
                            </button>

                            <button
                                type="button"
                                className="theme-btn"
                                title={nextThemeLabel}
                                aria-label={nextThemeLabel}
                                onClick={onThemeToggle}
                            >
                                {isModernUi ? <md-ripple /> : null}
                                {isModernUi ? (
                                    <SwitchTransition name="theme-icon" itemKey={resolvedTheme}>
                                        <span className="material-symbols-rounded" aria-hidden="true">
                                            {resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode'}
                                        </span>
                                    </SwitchTransition>
                                ) : resolvedTheme === 'dark' ? (
                                    <svg className="theme-icon" viewBox="0 0 24 24" aria-hidden="true">
                                        <circle
                                            cx="12"
                                            cy="12"
                                            r="4"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                        />
                                        <path
                                            d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                        />
                                    </svg>
                                ) : (
                                    <svg className="theme-icon" viewBox="0 0 24 24" aria-hidden="true">
                                        <path
                                            d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                )}
                            </button>

                            {isGuideButtonVisible ? (
                                <button
                                    type="button"
                                    className="guide-btn"
                                    title={t('onboardingPage.start')}
                                    aria-label={t('onboardingPage.start')}
                                    onClick={openGuide}
                                >
                                    {isModernUi ? <md-ripple /> : null}
                                    {isModernUi ? (
                                        <span className="material-symbols-rounded" aria-hidden="true">
                                            help
                                        </span>
                                    ) : (
                                        <span aria-hidden="true">?</span>
                                    )}
                                </button>
                            ) : null}

                            <button type="button" className="lang-btn" onClick={toggleLang}>
                                {isModernUi ? <md-ripple /> : null}
                                {isModernUi ? (
                                    <span className="material-symbols-rounded" aria-hidden="true">
                                        translate
                                    </span>
                                ) : null}
                                <span>{nextLocaleLabel}</span>
                            </button>
                        </div>
                    </div>
                </div>
            </header>
        </>
    )
}

export default NavBar
