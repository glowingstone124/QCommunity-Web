import { ref } from 'vue'
import { extractM3PaletteFromImageUrl, normalizeHexColor, M3_SEED_COLOR } from '../utils/m3Theme.js'
import {
	homeCardThemeEnabled,
	setHomeCardThemeEnabled,
	setHomeSeedOverride,
} from './useUiPreferences.js'

export const CARD_THEME_CACHE_KEY = 'qhub.home-card-theme.v1'

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || 'https://api.qoriginal.vip').replace(/\/$/, '')

export const playerCardTheme = ref(null)
export const playerCardThemeLoading = ref(false)
export const playerCardThemeError = ref('')

let inflightRefresh = null
let storageListenerAttached = false

function normalizeSwatches(swatches) {
	if (!Array.isArray(swatches)) return []
	const unique = []
	for (const raw of swatches) {
		if (typeof raw !== 'string') continue
		const trimmed = raw.trim()
		if (!/^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(trimmed)) continue
		const hex = normalizeHexColor(trimmed, M3_SEED_COLOR)
		if (!unique.includes(hex)) unique.push(hex)
	}
	return unique
}

export function readPlayerCardThemeCache(storage, currentUsername = '') {
	if (!storage || typeof storage.getItem !== 'function') return null
	try {
		const raw = storage.getItem(CARD_THEME_CACHE_KEY)
		if (!raw) return null
		const parsed = JSON.parse(raw)
		const cardId = Number(parsed?.cardId || 0)
		const swatches = normalizeSwatches(parsed?.swatches)
		if (cardId <= 0 || !parsed?.fileUrl || swatches.length === 0) return null
		if (currentUsername && parsed.username && parsed.username !== currentUsername) {
			return null
		}
		const selectedHex = swatches.includes(normalizeHexColor(parsed.selectedHex, swatches[0]))
			? normalizeHexColor(parsed.selectedHex, swatches[0])
			: swatches[0]
		return {
			username: typeof parsed.username === 'string' ? parsed.username : '',
			profileUuid: typeof parsed.profileUuid === 'string' ? parsed.profileUuid : '',
			cardId,
			cardName: typeof parsed.cardName === 'string' ? parsed.cardName : `#${cardId}`,
			special: typeof parsed.special === 'string' ? parsed.special : '',
			rarity: Number(parsed.rarity || 0),
			fileUrl: String(parsed.fileUrl),
			swatches,
			selectedHex,
			savedAt: Number(parsed.savedAt || 0),
		}
	} catch {
		return null
	}
}

export function writePlayerCardThemeCache(storage, entry) {
	if (!storage || typeof storage.setItem !== 'function' || !entry) return
	try {
		storage.setItem(CARD_THEME_CACHE_KEY, JSON.stringify(entry))
	} catch {
		// Ignore quota or storage restriction failures; live state remains active.
	}
}

export function clearPlayerCardThemeCache(storage) {
	if (!storage || typeof storage.removeItem !== 'function') return
	try {
		storage.removeItem(CARD_THEME_CACHE_KEY)
	} catch {
		// Ignore restricted storage environments.
	}
}

function attachStorageListener() {
	if (storageListenerAttached || typeof window === 'undefined') return
	storageListenerAttached = true
	window.addEventListener('storage', (event) => {
		if (event.key === 'token' && !event.newValue) {
			playerCardTheme.value = null
			setHomeSeedOverride(null, { animate: false })
			return
		}
		if (event.key === CARD_THEME_CACHE_KEY) {
			hydrateCachedPlayerCardTheme()
		}
	})
}

export function hydrateCachedPlayerCardTheme() {
	if (typeof window === 'undefined') return null
	attachStorageListener()
	const token = localStorage.getItem('token')
	if (!token) {
		playerCardTheme.value = null
		setHomeSeedOverride(null, { animate: false })
		return null
	}
	const storedUsername = localStorage.getItem('username') || ''
	const cached = readPlayerCardThemeCache(localStorage, storedUsername)
	if (!cached) {
		playerCardTheme.value = null
		setHomeSeedOverride(null, { animate: false })
		return null
	}
	playerCardTheme.value = cached
	setHomeSeedOverride(cached.selectedHex || cached.swatches[0], { animate: false })
	return cached
}

async function fetchJsonSafely(url, options) {
	const response = await fetch(url, options)
	const data = await response.json().catch(() => null)
	return { ok: response.ok, status: response.status, data }
}

export async function refreshPlayerCardTheme({ force = false } = {}) {
	if (typeof window === 'undefined') return null
	attachStorageListener()
	if (inflightRefresh && !force) return inflightRefresh

	const run = async () => {
		const token = localStorage.getItem('token') || ''
		if (!token) {
			playerCardTheme.value = null
			playerCardThemeError.value = ''
			setHomeSeedOverride(null, { animate: false })
			return null
		}

		playerCardThemeLoading.value = true
		playerCardThemeError.value = ''
		try {
			const accountRes = await fetchJsonSafely(`${API_BASE_URL}/qo/authorization/account`, {
				cache: 'no-store',
				headers: { token },
			})
			const account = accountRes.data
			if (
				!accountRes.ok ||
				!account ||
				account.error ||
				!account.username ||
				!account.profile_id
			) {
				playerCardTheme.value = null
				setHomeSeedOverride(null, { animate: false })
				return null
			}

			const username = String(account.username)
			const profileUuid = String(account.profile_id)
			const cardRes = await fetchJsonSafely(
				`${API_BASE_URL}/qo/authorization/account/card?profileUuid=${encodeURIComponent(profileUuid)}`
			)
			const cardId = Number(cardRes.data?.cardId || 0)
			if (!cardRes.ok || cardRes.data?.error || cardId <= 0) {
				playerCardTheme.value = null
				setHomeSeedOverride(null, { animate: false })
				return null
			}

			const existing = playerCardTheme.value || readPlayerCardThemeCache(localStorage, username)
			if (
				!force &&
				existing &&
				existing.username === username &&
				existing.cardId === cardId &&
				existing.swatches.length > 0
			) {
				playerCardTheme.value = existing
				setHomeSeedOverride(existing.selectedHex || existing.swatches[0], { animate: false })
				return existing
			}

			const infoRes = await fetchJsonSafely(
				`${API_BASE_URL}/qo/authorization/cards/info?id=${encodeURIComponent(cardId)}`
			)
			const info = infoRes.data
			if (!infoRes.ok || !info || info.error || !info.file_url) {
				return playerCardTheme.value
			}

			const { swatches } = await extractM3PaletteFromImageUrl(info.file_url, {
				maxDimension: 112,
				maxColors: 4,
				fallbackHex: M3_SEED_COLOR,
			})
			const normalizedSwatches = normalizeSwatches(swatches)
			const usableSwatches =
				normalizedSwatches.length > 0 ? normalizedSwatches : [normalizeHexColor(M3_SEED_COLOR)]

			const previousSelected =
				existing && existing.cardId === cardId && existing.selectedHex
					? normalizeHexColor(existing.selectedHex, usableSwatches[0])
					: ''
			const selectedHex = usableSwatches.includes(previousSelected)
				? previousSelected
				: usableSwatches[0]

			const nextEntry = {
				username,
				profileUuid,
				cardId,
				cardName: typeof info.name === 'string' && info.name.trim() ? info.name.trim() : `#${cardId}`,
				special: typeof info.special === 'string' ? info.special : '',
				rarity: Number(info.rarity || 0),
				fileUrl: String(info.file_url),
				swatches: usableSwatches,
				selectedHex,
				savedAt: Date.now(),
			}

			playerCardTheme.value = nextEntry
			writePlayerCardThemeCache(localStorage, nextEntry)
			setHomeSeedOverride(selectedHex, { animate: false })
			return nextEntry
		} catch (error) {
			playerCardThemeError.value = error?.message || 'Failed to extract player card palette'
			return playerCardTheme.value
		} finally {
			playerCardThemeLoading.value = false
		}
	}

	const promise = run().finally(() => {
		if (inflightRefresh === promise) {
			inflightRefresh = null
		}
	})
	inflightRefresh = promise
	return promise
}

export function selectPlayerCardSwatch(hex, { animate = true, origin = null } = {}) {
	if (!playerCardTheme.value) return
	const normalized = normalizeHexColor(hex, M3_SEED_COLOR)
	const updated = {
		...playerCardTheme.value,
		selectedHex: normalized,
		swatches: playerCardTheme.value.swatches.includes(normalized)
			? playerCardTheme.value.swatches
			: [normalized, ...playerCardTheme.value.swatches],
		savedAt: Date.now(),
	}
	playerCardTheme.value = updated
	if (typeof window !== 'undefined') {
		writePlayerCardThemeCache(localStorage, updated)
	}
	if (!homeCardThemeEnabled.value) {
		setHomeCardThemeEnabled(true, { animate: false })
	}
	setHomeSeedOverride(normalized, { animate, origin })
}

export async function syncAppliedPlayerCard(card) {
	if (typeof window === 'undefined') return
	const current = playerCardTheme.value || readPlayerCardThemeCache(localStorage)
	clearPlayerCardThemeCache(localStorage)
	const cardId = Number(card?.id || card?.cardId || 0)
	const fileUrl = card?.file_url || ''
	if (cardId <= 0 || !fileUrl) {
		playerCardTheme.value = null
		setHomeSeedOverride(null, { animate: false })
		return
	}

	try {
		const timeoutPromise = new Promise((_, reject) => {
			window.setTimeout(() => reject(new Error('Palette extraction timeout')), 1500)
		})
		const { swatches } = await Promise.race([
			extractM3PaletteFromImageUrl(fileUrl, {
				maxDimension: 112,
				maxColors: 4,
				fallbackHex: M3_SEED_COLOR,
			}),
			timeoutPromise,
		])
		const usableSwatches = normalizeSwatches(swatches)
		if (usableSwatches.length === 0) return

		const nextEntry = {
			username: localStorage.getItem('username') || current?.username || '',
			profileUuid: current?.profileUuid || '',
			cardId,
			cardName: typeof card.name === 'string' && card.name.trim() ? card.name.trim() : `#${cardId}`,
			special: typeof card.special === 'string' ? card.special : '',
			rarity: Number(card.rarity || 0),
			fileUrl: String(fileUrl),
			swatches: usableSwatches,
			selectedHex: usableSwatches[0],
			savedAt: Date.now(),
		}
		playerCardTheme.value = nextEntry
		writePlayerCardThemeCache(localStorage, nextEntry)
		setHomeSeedOverride(nextEntry.selectedHex, { animate: false })
	} catch {
		playerCardTheme.value = null
		setHomeSeedOverride(null, { animate: false })
	}
}

export function usePlayerCardTheme() {
	return {
		playerCardTheme,
		playerCardThemeLoading,
		playerCardThemeError,
		hydrateCachedPlayerCardTheme,
		refreshPlayerCardTheme,
		selectPlayerCardSwatch,
		syncAppliedPlayerCard,
	}
}
