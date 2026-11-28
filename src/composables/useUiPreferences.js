import { computed, ref } from 'vue'
import { M3_SEED_COLOR, applyM3ThemeToDocument, normalizeHexColor } from '../utils/m3Theme.js'

export const UI_MODE_STORAGE_KEY = 'qhub.ui-mode'
export const THEME_STORAGE_KEY = 'theme'
export const HOME_CARD_THEME_ENABLED_KEY = 'qhub.home-card-theme-enabled'

function readStoredUiMode() {
	if (typeof window === 'undefined') return 'modern'
	try {
		return localStorage.getItem(UI_MODE_STORAGE_KEY) === 'classic' ? 'classic' : 'modern'
	} catch {
		return document.documentElement.dataset.ui === 'classic' ? 'classic' : 'modern'
	}
}

function readStoredThemePreference() {
	if (typeof window === 'undefined') return 'system'
	try {
		const saved = localStorage.getItem(THEME_STORAGE_KEY)
		return saved === 'light' || saved === 'dark' ? saved : 'system'
	} catch {
		return 'system'
	}
}

function readStoredHomeCardThemeEnabled() {
	if (typeof window === 'undefined') return true
	try {
		const saved = localStorage.getItem(HOME_CARD_THEME_ENABLED_KEY)
		return saved !== '0' && saved !== 'false'
	} catch {
		return true
	}
}

function queryOsPrefersDark() {
	if (typeof window === 'undefined' || !window.matchMedia) return false
	return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export const uiMode = ref(readStoredUiMode())
export const themePreference = ref(readStoredThemePreference())
export const osPrefersDark = ref(queryOsPrefersDark())
export const homeCardThemeEnabled = ref(readStoredHomeCardThemeEnabled())
export const homeSeedOverride = ref(null)
export const isHomeRouteActive = ref(false)

export const resolvedTheme = computed(() => {
	if (themePreference.value === 'light' || themePreference.value === 'dark') {
		return themePreference.value
	}
	return osPrefersDark.value ? 'dark' : 'light'
})

export const isModernUi = computed(() => uiMode.value === 'modern')

export const effectiveHomeSeedHex = computed(() => {
	if (
		uiMode.value === 'modern' &&
		isHomeRouteActive.value &&
		homeCardThemeEnabled.value &&
		homeSeedOverride.value
	) {
		return normalizeHexColor(homeSeedOverride.value, M3_SEED_COLOR)
	}
	return M3_SEED_COLOR
})

function queryContrastLevel() {
	if (typeof window === 'undefined' || !window.matchMedia) return 0
	return window.matchMedia('(prefers-contrast: more)').matches ? 0.5 : 0
}

function syncM3ThemeOnDom() {
	if (typeof document === 'undefined') return
	const root = document.documentElement
	const seedHex = effectiveHomeSeedHex.value
	const defaultNormalized = normalizeHexColor(M3_SEED_COLOR)
	const effectiveNormalized = normalizeHexColor(seedHex, M3_SEED_COLOR)
	if (
		uiMode.value === 'modern' &&
		isHomeRouteActive.value &&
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

function applyUiModeToDom(mode) {
	if (typeof document === 'undefined') return
	const normalized = mode === 'classic' ? 'classic' : 'modern'
	document.documentElement.dataset.ui = normalized
	syncM3ThemeOnDom()
}

function applyThemeToDom(pref, effective) {
	if (typeof document === 'undefined') return
	const meta = document.querySelector('meta[name="color-scheme"]')
	if (meta) {
		meta.setAttribute('content', pref === 'light' || pref === 'dark' ? pref : 'light dark')
	}
	const normalizedEffective = effective === 'dark' ? 'dark' : 'light'
	document.documentElement.dataset.theme = normalizedEffective
	syncM3ThemeOnDom()
}

export function runWithViewTransition(updateFn, enabled = true, origin = null) {
	if (typeof document === 'undefined') {
		updateFn()
		return
	}
	const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
	if (!enabled || reduced || typeof document.startViewTransition !== 'function') {
		updateFn()
		return
	}
	const root = document.documentElement
	const useReveal =
		origin &&
		typeof origin.x === 'number' &&
		typeof origin.y === 'number' &&
		root.dataset.ui === 'modern'
	try {
		if (useReveal) {
			root.dataset.vt = 'reveal'
		}
		const transition = document.startViewTransition(() => {
			updateFn()
		})
		if (useReveal) {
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

export function setUiMode(nextMode, { animate = true } = {}) {
	const normalized = nextMode === 'classic' ? 'classic' : 'modern'
	if (
		uiMode.value === normalized &&
		(typeof document === 'undefined' || document.documentElement?.dataset.ui === normalized)
	) {
		return
	}

	const apply = () => {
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

export function toggleUiMode({ animate = true } = {}) {
	setUiMode(uiMode.value === 'modern' ? 'classic' : 'modern', { animate })
}

export function setThemePreference(nextPref, { animate = false, origin = null } = {}) {
	const normalized = nextPref === 'light' || nextPref === 'dark' ? nextPref : 'system'

	const apply = () => {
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

export function setHomeRouteActive(active) {
	const normalized = Boolean(active)
	if (isHomeRouteActive.value === normalized && typeof document !== 'undefined') {
		syncM3ThemeOnDom()
		return
	}
	isHomeRouteActive.value = normalized
	syncM3ThemeOnDom()
}

export function setHomeSeedOverride(seedHex, { animate = false, origin = null } = {}) {
	const normalized = seedHex ? normalizeHexColor(seedHex, M3_SEED_COLOR) : null
	if (homeSeedOverride.value === normalized) {
		syncM3ThemeOnDom()
		return
	}
	const apply = () => {
		homeSeedOverride.value = normalized
		syncM3ThemeOnDom()
	}
	runWithViewTransition(apply, animate, origin)
}

export function setHomeCardThemeEnabled(enabled, { animate = true, origin = null } = {}) {
	const normalized = Boolean(enabled)
	if (homeCardThemeEnabled.value === normalized) {
		syncM3ThemeOnDom()
		return
	}
	const apply = () => {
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

export function toggleResolvedTheme({ animate = false, origin = null } = {}) {
	// Two-state chrome toggle: swap opposite to currently rendered theme, reverting to system if it matches OS.
	const target = resolvedTheme.value === 'dark' ? 'light' : 'dark'
	const osScheme = osPrefersDark.value ? 'dark' : 'light'
	setThemePreference(target === osScheme ? 'system' : target, { animate, origin })
}

let initialized = false

export function initUiPreferences() {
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
		const handleOsChange = (event) => {
			osPrefersDark.value = Boolean(event.matches)
			// Only update resolved palette when following system; never drop an explicit user override.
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
		const handleContrastChange = () => {
			syncM3ThemeOnDom()
		}
		if (typeof contrastQuery.addEventListener === 'function') {
			contrastQuery.addEventListener('change', handleContrastChange)
		} else if (typeof contrastQuery.addListener === 'function') {
			contrastQuery.addListener(handleContrastChange)
		}
	}

	window.addEventListener('storage', (event) => {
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
	return {
		uiMode,
		isModernUi,
		themePreference,
		resolvedTheme,
		osPrefersDark,
		homeCardThemeEnabled,
		homeSeedOverride,
		isHomeRouteActive,
		effectiveHomeSeedHex,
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
