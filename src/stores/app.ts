import { createSignal, useSignal } from '../utils/signals.ts'
import {
    initUiPreferences,
    resolvedTheme,
    setThemePreference,
    setUiMode,
    themePreference,
    toggleResolvedTheme,
    toggleUiMode,
    uiMode,
} from '../composables/useUiPreferences.ts'

export const appIsLoading = createSignal<boolean>(false)
export const appPageTitle = createSignal<string>('QHub')

export const appStoreActions = {
    setTheme(newTheme: string): void {
        setThemePreference(newTheme)
    },
    toggleTheme(): void {
        toggleResolvedTheme()
    },
    setUiMode,
    toggleUiMode,
    setLoading(value: boolean): void {
        appIsLoading.value = value
    },
    setPageTitle(title: string): void {
        const formatted: string = title ? `QHub | ${title}` : 'QHub'
        appPageTitle.value = formatted
        if (typeof document !== 'undefined') {
            document.title = formatted
        }
    },
    init(): void {
        initUiPreferences()
    },
}

export function useAppStore() {
    const theme = useSignal(resolvedTheme)
    const themePref = useSignal(themePreference)
    const mode = useSignal(uiMode)
    const isLoading = useSignal(appIsLoading)
    const pageTitle = useSignal(appPageTitle)

    return {
        theme,
        themePreference: themePref,
        uiMode: mode,
        isLoading,
        pageTitle,
        ...appStoreActions,
    }
}
