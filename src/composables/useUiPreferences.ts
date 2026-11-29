import {
    M3_SEED_COLOR,
    applyM3ThemeToDocument,
    normalizeHexColor,
} from '../utils/m3Theme.js'
import { createComputed, createSignal, useSignal } from '../utils/signals.ts'

export type UiMode = 'modern' | 'classic'
export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export interface TransitionOrigin {
    x: number
    y: number
}

export interface UiTransitionOptions {
    animate?: boolean
    origin?: TransitionOrigin | null
}

export const UI_MODE_STORAGE_KEY = 'qhub.ui-mode'
export const THEME_STORAGE_KEY = 'theme'
export const HOME_CARD_THEME_ENABLED_KEY = 'qhub.home-card-theme-enabled'

function readStoredUiMode(): UiMode {
    if (typeof window === 'undefined') return 'modern'
    try {
        return localStorage.getItem(UI_MODE_STORAGE_KEY) === 'classic' ? 'classic' : 'modern'
    } catch {
        return document.documentElement.dataset.ui === 'classic' ? 'classic' : 'modern'
    }
}

function readStoredThemePreference(): ThemePreference {
    if (typeof window === 'undefined') return 'system'
    try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY)
        return saved === 'light' || saved === 'dark' ? saved : 'system'
    } catch {
        return 'system'
    }
}

function readStoredHomeCardThemeEnabled(): boolean {
    if (typeof window === 'undefined') return true
    try {
        const saved = localStorage.getItem(HOME_CARD_THEME_ENABLED_KEY)
        return saved !== '0' && saved !== 'false'
    } catch {
        return true
    }
}

function queryOsPrefersDark(): boolean {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export const uiMode = createSignal<UiMode>(readStoredUiMode())
export const themePreference = createSignal<ThemePreference>(readStoredThemePreference())
export const osPrefersDark = createSignal<boolean>(queryOsPrefersDark())
export const homeCardThemeEnabled = createSignal<boolean>(readStoredHomeCardThemeEnabled())
export const homeSeedOverride = createSignal<string | null>(null)
export const isHomeRouteActive = createSignal<boolean>(false)

export const resolvedTheme = createComputed<ResolvedTheme>(() => {
    if (themePreference.value === 'light' || themePreference.value === 'dark') {
        return themePreference.value
    }
    return osPrefersDark.value ? 'dark' : 'light'
}, [themePreference, osPrefersDark])

export const isModernUi = createComputed<boolean>(() => uiMode.value === 'modern', [uiMode])

export const effectiveHomeSeedHex = createComputed<string>(() => {
    if (
        uiMode.value === 'modern' &&
        homeCardThemeEnabled.value &&
        homeSeedOverride.value
    ) {
        return normalizeHexColor(homeSeedOverride.value, M3_SEED_COLOR)
    }
    return M3_SEED_COLOR
}, [uiMode, homeCardThemeEnabled, homeSeedOverride])

function queryContrastLevel(): number {
    if (typeof window === 'undefined' || !window.matchMedia) return 0
    return window.matchMedia('(prefers-contrast: more)').matches ? 0.5 : 0
}

function syncM3ThemeOnDom(): void {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    const seedHex = effectiveHomeSeedHex.value
    const defaultNormalized = normalizeHexColor(M3_SEED_COLOR)
    const effectiveNormalized = normalizeHexColor(seedHex, M3_SEED_COLOR)

    if (
        uiMode.value === 'modern' &&
        homeCardThemeEnabled.value &&
        homeSeedOverride.value &&
        effectiveNormalized !== defaultNormalized
    ) {
        root.dataset.homeSeed = effectiveNormalized
    } else {
        delete root.dataset.homeSeed
    }

    applyM3ThemeToDocument({
        uiMode: uiMode.value,
        resolvedTheme: resolvedTheme.value,
        contrastLevel: queryContrastLevel(),
        seedHex: effectiveNormalized,
        root,
    })
}

function applyUiModeToDom(mode: UiMode): void {
    if (typeof document === 'undefined') return
    const normalized: UiMode = mode === 'classic' ? 'classic' : 'modern'
    document.documentElement.dataset.ui = normalized
    syncM3ThemeOnDom()
}

function applyThemeToDom(pref: ThemePreference, effective: ResolvedTheme): void {
    if (typeof document === 'undefined') return
    const meta = document.querySelector('meta[name="color-scheme"]')
    if (meta) {
        meta.setAttribute('content', pref === 'light' || pref === 'dark' ? pref : 'light dark')
    }
    const normalizedEffective: ResolvedTheme = effective === 'dark' ? 'dark' : 'light'
    document.documentElement.dataset.theme = normalizedEffective
    syncM3ThemeOnDom()
}

export function runWithViewTransition(
    updateFn: () => void,
    enabled = true,
    origin: TransitionOrigin | null = null
): void {
    if (typeof document === 'undefined') {
        updateFn()
        return
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    const docWithTransition = document as Document & {
        startViewTransition?: (cb: () => void) => {
            ready: Promise<void>
            finished: Promise<void>
        }
    }
    if (!enabled || reduced || typeof docWithTransition.startViewTransition !== 'function') {
        updateFn()
        return
    }
    const root = document.documentElement
    const useReveal =
        Boolean(origin) &&
        typeof origin?.x === 'number' &&
        typeof origin?.y === 'number' &&
        root.dataset.ui === 'modern'
    try {
        if (useReveal) {
            root.dataset.vt = 'reveal'
        }
        const transition = docWithTransition.startViewTransition(() => {
            updateFn()
        })
        if (useReveal && origin) {
            const radius = Math.hypot(
                Math.max(origin.x, window.innerWidth - origin.x),
                Math.max(origin.y, window.innerHeight - origin.y)
            )
            transition.ready
                .then(() => {
                    root.animate(
                        {
                            clipPath: [
                                `circle(0px at ${origin.x}px ${origin.y}px)`,
                                `circle(${radius}px at ${origin.x}px ${origin.y}px)`,
                            ],
                        },
                        {
                            duration: 560,
                            easing: 'cubic-bezier(0.2, 0, 0, 1)',
                            pseudoElement: '::view-transition-new(root)',
                        }
                    )
                })
                .catch(() => {})
            transition.finished.finally(() => {
                delete root.dataset.vt
            })
        }
    } catch {
        if (useReveal) {
            delete root.dataset.vt
        }
        updateFn()
    }
}

export function setUiMode(nextMode: string, { animate = true }: { animate?: boolean } = {}): void {
    const normalized: UiMode = nextMode === 'classic' ? 'classic' : 'modern'
    if (
        uiMode.value === normalized &&
        (typeof document === 'undefined' || document.documentElement?.dataset.ui === normalized)
    ) {
        return
    }

    const apply = (): void => {
        uiMode.value = normalized
        try {
            localStorage.setItem(UI_MODE_STORAGE_KEY, normalized)
        } catch {
            // Ignore storage failures in restricted contexts; live DOM state still updates.
        }
        applyUiModeToDom(normalized)
    }

    runWithViewTransition(apply, animate)
}

export function toggleUiMode({ animate = true }: { animate?: boolean } = {}): void {
    setUiMode(uiMode.value === 'modern' ? 'classic' : 'modern', { animate })
}

export function setThemePreference(
    nextPref: string,
    { animate = false, origin = null }: UiTransitionOptions = {}
): void {
    const normalized: ThemePreference =
        nextPref === 'light' || nextPref === 'dark' ? nextPref : 'system'

    const apply = (): void => {
        themePreference.value = normalized
        try {
            if (normalized === 'system') {
                localStorage.removeItem(THEME_STORAGE_KEY)
            } else {
                localStorage.setItem(THEME_STORAGE_KEY, normalized)
            }
        } catch {
            // Ignore storage failures; theme still applies for the active session.
        }
        applyThemeToDom(normalized, resolvedTheme.value)
    }

    runWithViewTransition(apply, animate, origin)
}

export function setHomeRouteActive(active: boolean): void {
    const normalized = Boolean(active)
    if (isHomeRouteActive.value === normalized && typeof document !== 'undefined') {
        syncM3ThemeOnDom()
        return
    }
    isHomeRouteActive.value = normalized
    syncM3ThemeOnDom()
}

export function setHomeSeedOverride(
    seedHex: string | null,
    { animate = false, origin = null }: UiTransitionOptions = {}
): void {
    const normalized = seedHex ? normalizeHexColor(seedHex, M3_SEED_COLOR) : null
    if (homeSeedOverride.value === normalized) {
        syncM3ThemeOnDom()
        return
    }
    const apply = (): void => {
        homeSeedOverride.value = normalized
        syncM3ThemeOnDom()
    }
    runWithViewTransition(apply, animate, origin)
}

export function setHomeCardThemeEnabled(
    enabled: boolean,
    { animate = true, origin = null }: UiTransitionOptions = {}
): void {
    const normalized = Boolean(enabled)
    if (homeCardThemeEnabled.value === normalized) {
        syncM3ThemeOnDom()
        return
    }
    const apply = (): void => {
        homeCardThemeEnabled.value = normalized
        try {
            localStorage.setItem(HOME_CARD_THEME_ENABLED_KEY, normalized ? '1' : '0')
        } catch {
            // Ignore storage failures; preference still applies for this session.
        }
        syncM3ThemeOnDom()
    }
    runWithViewTransition(apply, animate, origin)
}

export function toggleResolvedTheme({ animate = false, origin = null }: UiTransitionOptions = {}): void {
    const target: ResolvedTheme = resolvedTheme.value === 'dark' ? 'light' : 'dark'
    const osScheme: ResolvedTheme = osPrefersDark.value ? 'dark' : 'light'
    setThemePreference(target === osScheme ? 'system' : target, { animate, origin })
}

let initialized = false

export function initUiPreferences(): void {
    osPrefersDark.value = queryOsPrefersDark()
    uiMode.value = readStoredUiMode()
    themePreference.value = readStoredThemePreference()
    homeCardThemeEnabled.value = readStoredHomeCardThemeEnabled()
    applyUiModeToDom(uiMode.value)
    applyThemeToDom(themePreference.value, resolvedTheme.value)

    if (initialized || typeof window === 'undefined') return
    initialized = true

    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (mediaQuery) {
        const handleOsChange = (event: MediaQueryListEvent): void => {
            osPrefersDark.value = Boolean(event.matches)
            if (themePreference.value === 'system') {
                applyThemeToDom('system', resolvedTheme.value)
            }
        }
        if (typeof mediaQuery.addEventListener === 'function') {
            mediaQuery.addEventListener('change', handleOsChange)
        } else if (typeof mediaQuery.addListener === 'function') {
            mediaQuery.addListener(handleOsChange)
        }
    }

    const contrastQuery = window.matchMedia?.('(prefers-contrast: more)')
    if (contrastQuery) {
        const handleContrastChange = (): void => {
            syncM3ThemeOnDom()
        }
        if (typeof contrastQuery.addEventListener === 'function') {
            contrastQuery.addEventListener('change', handleContrastChange)
        } else if (typeof contrastQuery.addListener === 'function') {
            contrastQuery.addListener(handleContrastChange)
        }
    }

    window.addEventListener('storage', (event: StorageEvent) => {
        if (event.key === UI_MODE_STORAGE_KEY) {
            uiMode.value = event.newValue === 'classic' ? 'classic' : 'modern'
            applyUiModeToDom(uiMode.value)
        } else if (event.key === THEME_STORAGE_KEY) {
            themePreference.value =
                event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : 'system'
            applyThemeToDom(themePreference.value, resolvedTheme.value)
        } else if (event.key === HOME_CARD_THEME_ENABLED_KEY) {
            homeCardThemeEnabled.value = event.newValue !== '0' && event.newValue !== 'false'
            syncM3ThemeOnDom()
        }
    })
}

export function useUiPreferences() {
    const currentUiMode = useSignal(uiMode)
    const modernUi = useSignal(isModernUi)
    const currentThemePreference = useSignal(themePreference)
    const currentResolvedTheme = useSignal(resolvedTheme)
    const darkOs = useSignal(osPrefersDark)
    const cardThemeEnabled = useSignal(homeCardThemeEnabled)
    const seedOverride = useSignal(homeSeedOverride)
    const homeActive = useSignal(isHomeRouteActive)
    const effectiveSeed = useSignal(effectiveHomeSeedHex)

    return {
        uiMode: currentUiMode,
        isModernUi: modernUi,
        themePreference: currentThemePreference,
        resolvedTheme: currentResolvedTheme,
        osPrefersDark: darkOs,
        homeCardThemeEnabled: cardThemeEnabled,
        homeSeedOverride: seedOverride,
        isHomeRouteActive: homeActive,
        effectiveHomeSeedHex: effectiveSeed,
        setUiMode,
        toggleUiMode,
        setThemePreference,
        toggleResolvedTheme,
        setHomeRouteActive,
        setHomeSeedOverride,
        setHomeCardThemeEnabled,
        initUiPreferences,
    }
}
