import {
	Blend,
	Contrast,
	Hct,
	MaterialDynamicColors,
	QuantizerCelebi,
	SchemeVibrant,
	Score,
	TonalPalette,
	argbFromHex,
	argbFromRgb,
	blueFromArgb,
	greenFromArgb,
	hexFromArgb,
	redFromArgb,
} from '@material/material-color-utilities'

export const M3_SEED_COLOR = '#0B57D0'
const SUCCESS_SOURCE_ARGB = argbFromHex('#146C2E')
const WARNING_SOURCE_ARGB = argbFromHex('#8F4E00')

export const DEFAULT_DARK_SHADER_STOPS = [
	[0.003, 0.006, 0.015],
	[0.008, 0.024, 0.070],
	[0.018, 0.060, 0.160],
	[0.035, 0.120, 0.320],
	[0.070, 0.240, 0.520],
	[0.140, 0.400, 0.700],
]

export const DEFAULT_LIGHT_SHADER_STOPS = [
	[0.90, 0.93, 0.96],
	[0.83, 0.88, 0.93],
	[0.76, 0.83, 0.90],
	[0.68, 0.77, 0.86],
	[0.60, 0.70, 0.81],
	[0.52, 0.63, 0.76],
]

const dynamicColors = new MaterialDynamicColors()

export function normalizeHexColor(value, fallback = M3_SEED_COLOR) {
	const fallbackMatch = typeof fallback === 'string' && /^#?([0-9a-fA-F]{6})$/.exec(fallback.trim())
	const normalizedFallback = fallbackMatch ? `#${fallbackMatch[1].toLowerCase()}` : '#0b57d0'
	if (typeof value !== 'string') return normalizedFallback
	const trimmed = value.trim()
	const sixMatch = /^#?([0-9a-fA-F]{6})$/.exec(trimmed)
	if (sixMatch) {
		return `#${sixMatch[1].toLowerCase()}`
	}
	const threeMatch = /^#?([0-9a-fA-F]{3})$/.exec(trimmed)
	if (threeMatch) {
		const [r, g, b] = threeMatch[1].toLowerCase()
		return `#${r}${r}${g}${g}${b}${b}`
	}
	return normalizedFallback
}

const ROLE_ACCESSORS = {
	primary: () => dynamicColors.primary(),
	'on-primary': () => dynamicColors.onPrimary(),
	'primary-container': () => dynamicColors.primaryContainer(),
	'on-primary-container': () => dynamicColors.onPrimaryContainer(),
	secondary: () => dynamicColors.secondary(),
	'on-secondary': () => dynamicColors.onSecondary(),
	'secondary-container': () => dynamicColors.secondaryContainer(),
	'on-secondary-container': () => dynamicColors.onSecondaryContainer(),
	tertiary: () => dynamicColors.tertiary(),
	'on-tertiary': () => dynamicColors.onTertiary(),
	'tertiary-container': () => dynamicColors.tertiaryContainer(),
	'on-tertiary-container': () => dynamicColors.onTertiaryContainer(),
	surface: () => dynamicColors.surface(),
	'surface-dim': () => dynamicColors.surfaceDim(),
	'surface-bright': () => dynamicColors.surfaceBright(),
	'surface-container-lowest': () => dynamicColors.surfaceContainerLowest(),
	'surface-container-low': () => dynamicColors.surfaceContainerLow(),
	'surface-container': () => dynamicColors.surfaceContainer(),
	'surface-container-high': () => dynamicColors.surfaceContainerHigh(),
	'surface-container-highest': () => dynamicColors.surfaceContainerHighest(),
	'on-surface': () => dynamicColors.onSurface(),
	'on-surface-variant': () => dynamicColors.onSurfaceVariant(),
	outline: () => dynamicColors.outline(),
	'outline-variant': () => dynamicColors.outlineVariant(),
	'inverse-surface': () => dynamicColors.inverseSurface(),
	'inverse-on-surface': () => dynamicColors.inverseOnSurface(),
	'inverse-primary': () => dynamicColors.inversePrimary(),
	error: () => dynamicColors.error(),
	'on-error': () => dynamicColors.onError(),
	'error-container': () => dynamicColors.errorContainer(),
	'on-error-container': () => dynamicColors.onErrorContainer(),
}

function buildHarmonizedSemanticGroup({ sourceArgb, seedArgb, isDark, name }) {
	const harmonizedArgb = Blend.harmonize(sourceArgb, seedArgb)
	const palette = TonalPalette.fromInt(harmonizedArgb)
	if (isDark) {
		return {
			[`--md-sys-color-${name}`]: hexFromArgb(palette.tone(80)),
			[`--md-sys-color-on-${name}`]: hexFromArgb(palette.tone(20)),
			[`--md-sys-color-${name}-container`]: hexFromArgb(palette.tone(30)),
			[`--md-sys-color-on-${name}-container`]: hexFromArgb(palette.tone(90)),
		}
	}
	const onFgHex = hexFromArgb(palette.tone(100))
	let fgTone = 40
	let fgHex = hexFromArgb(palette.tone(fgTone))
	while (fgTone > 30 && measureM3ToneContrast(fgHex, onFgHex) < 4.52) {
		fgTone -= 1
		fgHex = hexFromArgb(palette.tone(fgTone))
	}
	const harmonizedHct = Hct.fromInt(harmonizedArgb)
	const containerArgb = Hct.from(harmonizedHct.hue, Math.min(harmonizedHct.chroma, 22), 93).toInt()
	const containerHex = hexFromArgb(containerArgb)
	let onContainerTone = 12
	let onContainerHex = hexFromArgb(palette.tone(onContainerTone))
	while (onContainerTone > 4 && measureM3ToneContrast(onContainerHex, containerHex) < 4.52) {
		onContainerTone -= 1
		onContainerHex = hexFromArgb(palette.tone(onContainerTone))
	}
	return {
		[`--md-sys-color-${name}`]: fgHex,
		[`--md-sys-color-on-${name}`]: onFgHex,
		[`--md-sys-color-${name}-container`]: containerHex,
		[`--md-sys-color-on-${name}-container`]: onContainerHex,
	}
}

export function generateM3ColorTokens({
	seedHex = M3_SEED_COLOR,
	isDark = false,
	contrastLevel = 0,
} = {}) {
	const normalizedSeed = normalizeHexColor(seedHex, M3_SEED_COLOR)
	const seedArgb = argbFromHex(normalizedSeed)
	const scheme = new SchemeVibrant(Hct.fromInt(seedArgb), Boolean(isDark), contrastLevel)
	const tokens = {}

	for (const [role, getColor] of Object.entries(ROLE_ACCESSORS)) {
		tokens[`--md-sys-color-${role}`] = hexFromArgb(getColor().getArgb(scheme))
	}

	if (normalizedSeed !== normalizeHexColor(M3_SEED_COLOR)) {
		const primaryPalette = TonalPalette.fromInt(seedArgb)
		tokens['--primary-dark'] = hexFromArgb(primaryPalette.tone(isDark ? 88 : 30))
		tokens['--primary-light'] = hexFromArgb(primaryPalette.tone(isDark ? 92 : 70))
	}

	Object.assign(
		tokens,
		buildHarmonizedSemanticGroup({
			sourceArgb: SUCCESS_SOURCE_ARGB,
			seedArgb,
			isDark,
			name: 'success',
		}),
		buildHarmonizedSemanticGroup({
			sourceArgb: WARNING_SOURCE_ARGB,
			seedArgb,
			isDark,
			name: 'warning',
		})
	)

	return tokens
}

export function getContrastingIndicatorHex(bgHex) {
	const normalized = normalizeHexColor(bgHex, M3_SEED_COLOR)
	return Hct.fromInt(argbFromHex(normalized)).tone > 58 ? '#111318' : '#ffffff'
}

export function extractM3SeedsFromRgbaBytes(
	imageBytes,
	{ maxColors = 4, fallbackHex = M3_SEED_COLOR } = {}
) {
	const safeFallback = normalizeHexColor(fallbackHex, M3_SEED_COLOR)
	if (!imageBytes || typeof imageBytes.length !== 'number' || imageBytes.length < 4) {
		return [safeFallback]
	}

	const pixelCount = Math.floor(imageBytes.length / 4)
	const stride = Math.max(1, Math.floor(pixelCount / (112 * 112)))
	const pixels = []

	for (let i = 0; i < pixelCount; i += stride) {
		const offset = i * 4
		const a = imageBytes[offset + 3]
		if (a < 200) continue
		const argb = argbFromRgb(imageBytes[offset], imageBytes[offset + 1], imageBytes[offset + 2])
		pixels.push(argb)
	}

	if (pixels.length === 0) {
		return [safeFallback]
	}

	const fallbackArgb = argbFromHex(safeFallback)
	const quantized = QuantizerCelebi.quantize(pixels, 128)
	const ranked = Score.score(quantized, {
		desired: maxColors,
		fallbackColorARGB: fallbackArgb,
		filter: true,
	})

	const swatches = []
	for (const argb of ranked) {
		const hex = normalizeHexColor(hexFromArgb(argb), safeFallback)
		if (!swatches.includes(hex)) {
			swatches.push(hex)
			if (swatches.length >= maxColors) break
		}
	}

	return swatches.length > 0 ? swatches : [safeFallback]
}

async function decodeImageSource(imageUrl) {
	if (typeof fetch === 'function') {
		try {
			const response = await fetch(imageUrl, { mode: 'cors', credentials: 'omit' })
			if (response.ok) {
				const blob = await response.blob()
				if (typeof createImageBitmap === 'function') {
					const bitmap = await createImageBitmap(blob)
					return {
						source: bitmap,
						width: bitmap.width,
						height: bitmap.height,
						cleanup: () => bitmap.close?.(),
					}
				}
				const objectUrl = URL.createObjectURL(blob)
				const img = new Image()
				img.decoding = 'async'
				await new Promise((resolve, reject) => {
					img.onload = resolve
					img.onerror = () => reject(new Error('Blob image decode failed'))
					img.src = objectUrl
				})
				return {
					source: img,
					width: img.naturalWidth || img.width,
					height: img.naturalHeight || img.height,
					cleanup: () => URL.revokeObjectURL(objectUrl),
				}
			}
		} catch {
			// Fall back to direct Image() CORS load when fetch() is unavailable or blocked.
		}
	}

	const img = new Image()
	img.crossOrigin = 'anonymous'
	img.decoding = 'async'
	await new Promise((resolve, reject) => {
		img.onload = resolve
		img.onerror = () => reject(new Error('Image load failed'))
		img.src = imageUrl
	})
	return {
		source: img,
		width: img.naturalWidth || img.width,
		height: img.naturalHeight || img.height,
		cleanup: () => {},
	}
}

export async function extractM3PaletteFromImageUrl(
	imageUrl,
	{ maxDimension = 112, maxColors = 4, fallbackHex = M3_SEED_COLOR } = {}
) {
	const safeFallback = normalizeHexColor(fallbackHex, M3_SEED_COLOR)
	if (typeof document === 'undefined' || !imageUrl) {
		return { seedHex: safeFallback, swatches: [safeFallback] }
	}

	const decoded = await decodeImageSource(imageUrl)
	try {
		const rawWidth = Math.max(1, decoded.width || 1)
		const rawHeight = Math.max(1, decoded.height || 1)
		const scale = Math.min(1, maxDimension / Math.max(rawWidth, rawHeight))
		const targetW = Math.max(1, Math.round(rawWidth * scale))
		const targetH = Math.max(1, Math.round(rawHeight * scale))

		const canvas = document.createElement('canvas')
		canvas.width = targetW
		canvas.height = targetH
		const context = canvas.getContext('2d', { willReadFrequently: true })
		if (!context) {
			return { seedHex: safeFallback, swatches: [safeFallback] }
		}
		context.drawImage(decoded.source, 0, 0, targetW, targetH)
		const { data } = context.getImageData(0, 0, targetW, targetH)
		const swatches = extractM3SeedsFromRgbaBytes(data, { maxColors, fallbackHex: safeFallback })
		return {
			seedHex: swatches[0] || safeFallback,
			swatches,
		}
	} finally {
		decoded.cleanup()
	}
}

function lerpHue(h1, h2, t) {
	const diff = ((((h2 - h1) % 360) + 540) % 360) - 180
	return (h1 + diff * t + 360) % 360
}

function argbToUnitRgb(argb) {
	return [
		Number((redFromArgb(argb) / 255).toFixed(4)),
		Number((greenFromArgb(argb) / 255).toFixed(4)),
		Number((blueFromArgb(argb) / 255).toFixed(4)),
	]
}

export function generateM3ShaderPalette(seedHex = null) {
	const defaultHex = normalizeHexColor(M3_SEED_COLOR)
	if (!seedHex) {
		return {
			light: DEFAULT_LIGHT_SHADER_STOPS.map((stop) => [...stop]),
			dark: DEFAULT_DARK_SHADER_STOPS.map((stop) => [...stop]),
		}
	}
	const normalized = normalizeHexColor(seedHex, M3_SEED_COLOR)
	if (normalized === defaultHex) {
		return {
			light: DEFAULT_LIGHT_SHADER_STOPS.map((stop) => [...stop]),
			dark: DEFAULT_DARK_SHADER_STOPS.map((stop) => [...stop]),
		}
	}

	const sourceHct = Hct.fromInt(argbFromHex(normalized))
	const schemeLight = new SchemeVibrant(sourceHct, false, 0)
	const secondaryHue = Hct.fromInt(dynamicColors.secondary().getArgb(schemeLight)).hue
	const accentHue = lerpHue(sourceHct.hue, secondaryHue, 0.2)
	const chromaScale = sourceHct.chroma < 18 ? Math.max(0.35, sourceHct.chroma / 24) : 1

	const lightTones = [94, 89, 84, 78, 71, 64]
	const lightChromas = [8, 12, 16, 20, 24, 28]
	const darkTones = [3, 7, 13, 21, 32, 45]
	const darkChromas = [10, 18, 28, 38, 46, 52]

	const light = lightTones.map((tone, index) => {
		const hue = index === 5 ? accentHue : sourceHct.hue
		const chroma = lightChromas[index] * chromaScale
		return argbToUnitRgb(Hct.from(hue, chroma, tone).toInt())
	})

	const dark = darkTones.map((tone, index) => {
		const hue = index === 5 ? accentHue : sourceHct.hue
		const chroma = darkChromas[index] * chromaScale
		return argbToUnitRgb(Hct.from(hue, chroma, tone).toInt())
	})

	return { light, dark }
}

export function measureM3ToneContrast(hexA, hexB) {
	const toneA = Hct.fromInt(argbFromHex(hexA)).tone
	const toneB = Hct.fromInt(argbFromHex(hexB)).tone
	return Contrast.ratioOfTones(toneA, toneB)
}

const APPLIED_KEYS = new Set()

export function clearM3ThemeFromDocument(root = typeof document !== 'undefined' ? document.documentElement : null) {
	if (!root) return
	for (const key of APPLIED_KEYS) {
		root.style.removeProperty(key)
	}
	APPLIED_KEYS.clear()
}

export function applyM3ThemeToDocument({
	uiMode = 'modern',
	resolvedTheme = 'light',
	contrastLevel = 0,
	seedHex = M3_SEED_COLOR,
	root = typeof document !== 'undefined' ? document.documentElement : null,
} = {}) {
	if (!root) return
	if (uiMode === 'classic') {
		clearM3ThemeFromDocument(root)
		return
	}

	const tokens = generateM3ColorTokens({
		seedHex,
		isDark: resolvedTheme === 'dark',
		contrastLevel,
	})

	for (const existingKey of [...APPLIED_KEYS]) {
		if (!(existingKey in tokens)) {
			root.style.removeProperty(existingKey)
			APPLIED_KEYS.delete(existingKey)
		}
	}

	for (const [key, value] of Object.entries(tokens)) {
		root.style.setProperty(key, value)
		APPLIED_KEYS.add(key)
	}
}
