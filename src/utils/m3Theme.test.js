import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MODULE_PATH = path.join(__dirname, 'm3Theme.js')

async function loadM3ThemeModule() {
	const result = await build({
		entryPoints: [MODULE_PATH],
		bundle: true,
		write: false,
		format: 'cjs',
		platform: 'browser',
	})
	const moduleObj = { exports: {} }
	const fn = new Function('module', 'exports', result.outputFiles[0].text)
	fn(moduleObj, moduleObj.exports)
	return moduleObj.exports
}

const CONTRAST_PAIRS = [
	['--md-sys-color-on-primary', '--md-sys-color-primary'],
	['--md-sys-color-on-primary-container', '--md-sys-color-primary-container'],
	['--md-sys-color-on-secondary', '--md-sys-color-secondary'],
	['--md-sys-color-on-secondary-container', '--md-sys-color-secondary-container'],
	['--md-sys-color-on-tertiary', '--md-sys-color-tertiary'],
	['--md-sys-color-on-tertiary-container', '--md-sys-color-tertiary-container'],
	['--md-sys-color-on-surface', '--md-sys-color-surface'],
	['--md-sys-color-on-surface', '--md-sys-color-surface-container-lowest'],
	['--md-sys-color-on-surface', '--md-sys-color-surface-container-low'],
	['--md-sys-color-on-surface', '--md-sys-color-surface-container'],
	['--md-sys-color-on-surface', '--md-sys-color-surface-container-high'],
	['--md-sys-color-on-surface', '--md-sys-color-surface-container-highest'],
	['--md-sys-color-on-surface-variant', '--md-sys-color-surface'],
	['--md-sys-color-on-surface-variant', '--md-sys-color-surface-container'],
	['--md-sys-color-inverse-on-surface', '--md-sys-color-inverse-surface'],
	['--md-sys-color-on-error', '--md-sys-color-error'],
	['--md-sys-color-on-error-container', '--md-sys-color-error-container'],
	['--md-sys-color-on-success', '--md-sys-color-success'],
	['--md-sys-color-on-success-container', '--md-sys-color-success-container'],
	['--md-sys-color-on-warning', '--md-sys-color-warning'],
	['--md-sys-color-on-warning-container', '--md-sys-color-warning-container'],
]

test('Material 3 SchemeVibrant generates complete light & dark tokens meeting WCAG AA contrast', async () => {
	const m3Theme = await loadM3ThemeModule()

	for (const isDark of [false, true]) {
		const tokens = m3Theme.generateM3ColorTokens({ isDark })
		for (const [fgKey, bgKey] of CONTRAST_PAIRS) {
			assert.ok(tokens[fgKey], `Missing token ${fgKey}`)
			assert.ok(tokens[bgKey], `Missing token ${bgKey}`)
			const ratio = m3Theme.measureM3ToneContrast(tokens[fgKey], tokens[bgKey])
			assert.ok(
				ratio >= 4.5,
				`${isDark ? 'dark' : 'light'} pair ${fgKey} (${tokens[fgKey]}) on ${bgKey} (${tokens[bgKey]}) has contrast ${ratio.toFixed(2)} < 4.5`
			)
		}
	}
})

test('applyM3ThemeToDocument sets --md-sys-color-* in modern mode and clears them in classic mode', async () => {
	const m3Theme = await loadM3ThemeModule()
	const styles = new Map()
	const mockRoot = {
		style: {
			setProperty: (k, v) => styles.set(k, v),
			removeProperty: (k) => styles.delete(k),
		},
	}

	m3Theme.applyM3ThemeToDocument({ uiMode: 'modern', resolvedTheme: 'light', root: mockRoot })
	assert.equal(styles.get('--md-sys-color-primary'), '#0056d2')

	m3Theme.applyM3ThemeToDocument({ uiMode: 'modern', resolvedTheme: 'dark', root: mockRoot })
	assert.equal(styles.get('--md-sys-color-primary'), '#b2c5ff')

	m3Theme.applyM3ThemeToDocument({ uiMode: 'classic', resolvedTheme: 'light', root: mockRoot })
	assert.equal(styles.size, 0)
})

test('Material 3 CONTRAST_PAIRS maintain >= 4.5 contrast across diverse card seed hues and contrast levels', async () => {
	const m3Theme = await loadM3ThemeModule()
	const sampleSeeds = ['#d9462f', '#d48806', '#1b8a5a', '#00838f', '#7b2cbf', '#c2185b', '#607d8b']

	for (const seedHex of sampleSeeds) {
		for (const isDark of [false, true]) {
			for (const contrastLevel of [0, 0.5]) {
				const tokens = m3Theme.generateM3ColorTokens({ seedHex, isDark, contrastLevel })
				for (const [fgKey, bgKey] of CONTRAST_PAIRS) {
					const ratio = m3Theme.measureM3ToneContrast(tokens[fgKey], tokens[bgKey])
					assert.ok(
						ratio >= 4.5,
						`seed=${seedHex} dark=${isDark} contrast=${contrastLevel} ${fgKey} (${tokens[fgKey]}) on ${bgKey} (${tokens[bgKey]}) ratio=${ratio.toFixed(2)} < 4.5`
					)
				}
			}
		}
	}
})

test('extractM3SeedsFromRgbaBytes extracts saturated card hues and falls back safely', async () => {
	const m3Theme = await loadM3ThemeModule()

	assert.deepEqual(m3Theme.extractM3SeedsFromRgbaBytes(null), ['#0b57d0'])
	assert.deepEqual(m3Theme.extractM3SeedsFromRgbaBytes(new Uint8Array(16)), ['#0b57d0'])

	// 20x20 image: 65% vivid amber-coral (#e85d24), 35% deep emerald teal (#0f766e)
	const width = 20
	const height = 20
	const bytes = new Uint8Array(width * height * 4)
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const idx = (y * width + x) * 4
			if (x < 13) {
				bytes[idx] = 232
				bytes[idx + 1] = 93
				bytes[idx + 2] = 36
				bytes[idx + 3] = 255
			} else {
				bytes[idx] = 15
				bytes[idx + 1] = 118
				bytes[idx + 2] = 110
				bytes[idx + 3] = 255
			}
		}
	}

	const swatches = m3Theme.extractM3SeedsFromRgbaBytes(bytes, { maxColors: 4 })
	assert.ok(swatches.length >= 2)
	assert.match(swatches[0], /^#[0-9a-f]{6}$/)
	assert.notEqual(swatches[0], '#0b57d0')
	assert.ok(swatches.includes('#e85d24'))
	assert.ok(swatches.includes('#0f766e'))
})

test('generateM3ShaderPalette preserves default stops and generates 6-step RGB ramps for card seeds', async () => {
	const m3Theme = await loadM3ThemeModule()
	const defaultPalette = m3Theme.generateM3ShaderPalette(null)
	assert.deepEqual(defaultPalette.dark, m3Theme.DEFAULT_DARK_SHADER_STOPS)
	assert.deepEqual(defaultPalette.light, m3Theme.DEFAULT_LIGHT_SHADER_STOPS)
	assert.deepEqual(m3Theme.generateM3ShaderPalette('#0B57D0'), defaultPalette)

	const warmPalette = m3Theme.generateM3ShaderPalette('#e85d24')
	assert.equal(warmPalette.light.length, 6)
	assert.equal(warmPalette.dark.length, 6)
	for (const stop of [...warmPalette.light, ...warmPalette.dark]) {
		assert.equal(stop.length, 3)
		for (const channel of stop) {
			assert.ok(channel >= 0 && channel <= 1, `Channel ${channel} out of [0, 1]`)
		}
	}
	assert.ok(warmPalette.dark[5][0] > warmPalette.dark[5][2], 'Warm dark highlight should favor red over blue')
})
