import { useEffect, useMemo, useRef, type MouseEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import NavBar from './components/NavBar.tsx'
import OnboardingGuide from './components/OnboardingGuide.tsx'
import TermsReviewGate from './components/TermsReviewGate.tsx'
import NotificationHost from './components/ui/NotificationHost.tsx'
import { AppRoutes, resolveRouteMeta } from './router/routes.tsx'
import {
    hasPendingOnboardingPrompt,
    hasSeenOnboarding,
    openPrompt,
} from './composables/useOnboardingGuide.ts'
import { refreshPlayerCardTheme } from './composables/usePlayerCardTheme.ts'
import { setHomeRouteActive } from './composables/useUiPreferences.ts'
import { setPageTitle } from './utils/store.ts'
import './App.css'

export function App() {
    const location = useLocation()
    const { t, i18n } = useTranslation()
    const mainContentRef = useRef<HTMLElement | null>(null)
    const onboardingPromptTimerRef = useRef<number>(0)

    const routeMeta = useMemo(() => resolveRouteMeta(location.pathname), [location.pathname])
    const showNavBar = routeMeta.showNavBar !== false
    const stageKey = useMemo(() => {
        if (routeMeta.name === 'guides' || routeMeta.name === 'news') {
            return routeMeta.name
        }
        return `${location.pathname}${location.search}`
    }, [routeMeta.name, location.pathname, location.search])

    function handleSkipToContent(event: MouseEvent<HTMLAnchorElement>): void {
        event.preventDefault()
        mainContentRef.current?.focus({ preventScroll: false })
    }

    useEffect(() => {
        setHomeRouteActive(location.pathname === '/')

        if (onboardingPromptTimerRef.current) {
            window.clearTimeout(onboardingPromptTimerRef.current)
            onboardingPromptTimerRef.current = 0
        }

        if (location.pathname === '/' && hasPendingOnboardingPrompt() && !hasSeenOnboarding()) {
            onboardingPromptTimerRef.current = window.setTimeout(() => {
                openPrompt()
            }, 650)
        }

        if (typeof window !== 'undefined' && !routeMeta.authPage && localStorage.getItem('token')) {
            void refreshPlayerCardTheme()
        }

        return () => {
            if (onboardingPromptTimerRef.current) {
                window.clearTimeout(onboardingPromptTimerRef.current)
                onboardingPromptTimerRef.current = 0
            }
        }
    }, [location.pathname, routeMeta.authPage])

    useEffect(() => {
        const title = routeMeta.pageTitleKey ? t(routeMeta.pageTitleKey) : ''
        document.title = title ? `QHub | ${title}` : 'QHub'
        setPageTitle(title)
    }, [routeMeta.pageTitleKey, t, i18n.resolvedLanguage])

    return (
        <>
            {showNavBar ? (
                <div className="app-shell">
                    <a className="skip-link" href="#main-content" onClick={handleSkipToContent}>
                        {t('common.skipToContent')}
                    </a>
                    <NavBar />
                    <main
                        id="main-content"
                        ref={mainContentRef}
                        className={routeMeta.containedScroll ? 'app-main app-main--contained' : 'app-main'}
                        tabIndex={-1}
                    >
                        <div key={stageKey} className="route-stage">
                            <AppRoutes />
                        </div>
                    </main>
                </div>
            ) : (
                <main
                    id="main-content"
                    ref={mainContentRef}
                    className="app-main-standalone"
                    tabIndex={-1}
                >
                    <div key={stageKey} className="route-stage">
                        <AppRoutes />
                    </div>
                </main>
            )}
            {!routeMeta.authPage && (
                <>
                    <OnboardingGuide />
                    <TermsReviewGate />
                </>
            )}
            <NotificationHost />
        </>
    )
}

export default App
