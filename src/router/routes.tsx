import { Suspense, lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { Navigate, Route, Routes, matchPath, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'

export interface AppRouteMeta {
    name: string
    path: string
    pageTitleKey: string
    showNavBar: boolean
    authPage?: boolean
    containedScroll?: boolean
}

const HomePage = lazy(() => import('@/pages/HomePage.tsx'))
const FallenTeamPage = lazy(() => import('@/pages/FallenTeamPage.tsx'))
const CasLoginPage = lazy(() => import('@/pages/CasLoginPage.tsx'))
const CasPortalPage = lazy(() => import('@/pages/CasPortalPage.tsx'))
const QueryPage = lazy(() => import('@/pages/QueryPage.tsx'))
const MessagePage = lazy(() => import('@/pages/MessagePage.tsx'))
const ServerPage = lazy(() => import('@/pages/ServerPage.tsx'))
const DashboardPage = lazy(() => import('@/pages/DashboardPage.tsx'))
const RankingsPage = lazy(() => import('@/pages/RankingsPage.tsx'))
const NewsPage = lazy(() => import('@/pages/NewsPage.tsx'))
const TermsPage = lazy(() => import('@/pages/TermsPage.tsx'))
const GuidesPage = lazy(() => import('@/pages/GuidesPage.tsx'))
const RegisterPage = lazy(() => import('@/pages/RegisterPage.tsx'))
const AccountCenterPage = lazy(() => import('@/pages/AccountCenterPage.tsx'))
const SponsorsPage = lazy(() => import('@/pages/SponsorsPage.tsx'))
const MiscPage = lazy(() => import('@/pages/MiscPage.tsx'))
const AdvancementPage = lazy(() => import('@/pages/AdvancementPage.tsx'))
const TransportPage = lazy(() => import('@/pages/TransportPage.tsx'))
const CardSingletonPage = lazy(() => import('@/pages/CardSingletonPage.tsx'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage.tsx'))

export interface AppRouteConfig extends AppRouteMeta {
    Component: LazyExoticComponent<ComponentType<Record<string, never>>> | ComponentType<Record<string, never>>
}

function LoginRouteGate() {
    const location = useLocation()
    const params = new URLSearchParams(location.search)
    if (params.has('service') && !params.has('ticket')) {
        return <Navigate to={`/cas${location.search}`} replace />
    }
    return <CasLoginPage />
}

export const APP_ROUTES: AppRouteConfig[] = [
    {
        path: '/',
        name: 'home',
        Component: HomePage,
        pageTitleKey: '',
        showNavBar: true,
    },
    {
        path: '/collapse',
        name: 'collapse',
        Component: FallenTeamPage,
        pageTitleKey: 'collapsePage.title',
        showNavBar: true,
    },
    {
        path: '/login',
        name: 'login',
        Component: LoginRouteGate,
        pageTitleKey: 'auth.loginTitle',
        showNavBar: false,
        authPage: true,
    },
    {
        path: '/cas',
        name: 'cas-login',
        Component: CasPortalPage,
        pageTitleKey: 'loginPage.login',
        showNavBar: false,
        authPage: true,
    },
    {
        path: '/query',
        name: 'query',
        Component: QueryPage,
        pageTitleKey: 'queryPage.title',
        showNavBar: true,
    },
    {
        path: '/messages',
        name: 'messages',
        Component: MessagePage,
        pageTitleKey: 'messagesPage.title',
        showNavBar: true,
        containedScroll: true,
    },
    {
        path: '/server',
        name: 'server-intro',
        Component: ServerPage,
        pageTitleKey: 'serverPage.title',
        showNavBar: true,
    },
    {
        path: '/dashboard',
        name: 'dashboard',
        Component: DashboardPage,
        pageTitleKey: 'dashboardPage.title',
        showNavBar: true,
    },
    {
        path: '/rankings',
        name: 'rankings',
        Component: RankingsPage,
        pageTitleKey: 'rankingsPage.title',
        showNavBar: true,
    },
    {
        path: '/news/:id?',
        name: 'news',
        Component: NewsPage,
        pageTitleKey: 'newsPage.title',
        showNavBar: true,
    },
    {
        path: '/terms',
        name: 'terms',
        Component: TermsPage,
        pageTitleKey: 'termsPage.title',
        showNavBar: true,
    },
    {
        path: '/guides/:id?',
        name: 'guides',
        Component: GuidesPage,
        pageTitleKey: 'guidesPage.title',
        showNavBar: true,
    },
    {
        path: '/register',
        name: 'register',
        Component: RegisterPage,
        pageTitleKey: 'register.title',
        showNavBar: true,
    },
    {
        path: '/account',
        name: 'account',
        Component: AccountCenterPage,
        pageTitleKey: 'accountPage.title',
        showNavBar: true,
        containedScroll: true,
    },
    {
        path: '/sponsors',
        name: 'sponsors',
        Component: SponsorsPage,
        pageTitleKey: 'sponsorsPage.title',
        showNavBar: true,
    },
    {
        path: '/miscs',
        name: 'miscs',
        Component: MiscPage,
        pageTitleKey: 'miscPage.title',
        showNavBar: true,
    },
    {
        path: '/advancements',
        name: 'advancements',
        Component: AdvancementPage,
        pageTitleKey: 'advancementPage.title',
        showNavBar: true,
    },
    {
        path: '/transport',
        name: 'transport',
        Component: TransportPage,
        pageTitleKey: 'transportPage.title',
        showNavBar: true,
    },
    {
        path: '/card/:username',
        name: 'card',
        Component: CardSingletonPage,
        pageTitleKey: 'avatarPage.cardPageTitle',
        showNavBar: false,
    },
]

const NOT_FOUND_META: AppRouteMeta = {
    path: '*',
    name: 'not-found',
    pageTitleKey: 'notFoundPage.title',
    showNavBar: true,
}

export function resolveRouteMeta(pathname: string): AppRouteMeta {
    if (pathname === '/guides/things_to_know') {
        return APP_ROUTES.find(item => item.name === 'terms') || NOT_FOUND_META
    }

    for (const route of APP_ROUTES) {
        if (matchPath({ path: route.path, end: true }, pathname)) {
            return route
        }
    }

    return NOT_FOUND_META
}

function RouteLoadingFallback() {
    const { t } = useTranslation()
    return (
        <div className="route-fallback">
            <UiStatePanel state="loading" title={t('common.loading')} compact />
        </div>
    )
}

export function AppRoutes() {
    return (
        <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
                <Route path="/guides/things_to_know" element={<Navigate to="/terms" replace />} />
                {APP_ROUTES.map(({ path, Component }) => (
                    <Route key={path} path={path} element={<Component />} />
                ))}
                <Route path="*" element={<NotFoundPage />} />
            </Routes>
        </Suspense>
    )
}
