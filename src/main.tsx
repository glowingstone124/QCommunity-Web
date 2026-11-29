import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { I18nextProvider } from 'react-i18next'
import App from './App.tsx'
import i18n from './i18n.ts'
import './assets/colors.css'
import './plugins/material3.ts'
import { appStoreActions } from './stores/app.ts'
import { userStoreActions } from './stores/user.ts'
import { loadCoreAssets } from './utils/assetLoader.js'
import { hydrateCachedPlayerCardTheme } from './composables/usePlayerCardTheme.ts'
import { initUiPreferences, setHomeRouteActive } from './composables/useUiPreferences.ts'

setHomeRouteActive(typeof window !== 'undefined' && window.location.pathname === '/')
hydrateCachedPlayerCardTheme()
initUiPreferences()

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
        },
    },
})

function updateAssetLoader(percent: number): void {
    const normalizedPercent = Math.min(Math.max(percent, 0), 100)
    const percentText = document.getElementById('asset-loader-percent')
    const progressBar = document.getElementById('asset-loader-bar')

    if (percentText) {
        percentText.textContent = `${normalizedPercent}%`
    }

    if (progressBar) {
        progressBar.style.width = `${normalizedPercent}%`
    }
}

function hideAssetLoader(): void {
    const loader = document.getElementById('asset-loader')
    if (!loader) return
    loader.classList.add('is-hidden')
    window.setTimeout(() => loader.remove(), 220)
}

async function bootstrap(): Promise<void> {
    await loadCoreAssets(updateAssetLoader)

    appStoreActions.init()
    userStoreActions.init()

    const rootElement = document.getElementById('app')
    if (!rootElement) {
        hideAssetLoader()
        return
    }

    createRoot(rootElement).render(
        <StrictMode>
            <QueryClientProvider client={queryClient}>
                <I18nextProvider i18n={i18n}>
                    <BrowserRouter>
                        <App />
                    </BrowserRouter>
                </I18nextProvider>
            </QueryClientProvider>
        </StrictMode>
    )
    hideAssetLoader()
}

bootstrap().catch((error: unknown) => {
    console.error(error)
    hideAssetLoader()
})
