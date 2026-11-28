import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PREFS_PATH = path.join(__dirname, '../composables/useUiPreferences.js')
const CARD_THEME_PATH = path.join(__dirname, '../composables/usePlayerCardTheme.js')

async function loadModule(entryPath) {
	const result = await build({
		entryPoints: [entryPath],
		bundle: true,
		write: false,
		format: 'cjs',
		platform: 'browser',
		define: { 'import.meta.env': 'undefined' },
	})
	const moduleObj = { exports: {} }
	const fn = new Function('module', 'exports', result.outputFiles[0].text)
	fn(moduleObj, moduleObj.exports)
	return moduleObj.exports
}

function createMemoryStorage(initial = {}) {
	const data = new Map(Object.entries(initial))
	return {
		getItem: (key) => (data.has(key) ? data.get(key) : null),
		setItem: (key, value) => data.set(key, String(value)),
		removeItem: (key) => data.delete(key),
	}
}

test('readPlayerCardThemeCache validates username, cardId, swatches and fallback', async () => {
	const mod = await loadModule(CARD_THEME_PATH)
	const storage = createMemoryStorage()

	const sample = {
		username: 'Alice',
		profileUuid: 'uuid-1',
		cardId: 7,
		cardName: 'Crimson Peak',
		fileUrl: 'https://bucket.glowingstone.cn/cards/crimson.png',
		swatches: ['#D9462F', '#1B8A5A'],
		selectedHex: '#1b8a5a',
		savedAt: 1700000000000,
	}

	mod.writePlayerCardThemeCache(storage, sample)

	const loadedAlice = mod.readPlayerCardThemeCache(storage, 'Alice')
	assert.equal(loadedAlice.cardId, 7)
	assert.equal(loadedAlice.selectedHex, '#1b8a5a')
	assert.deepEqual(loadedAlice.swatches, ['#d9462f', '#1b8a5a'])

	assert.equal(mod.readPlayerCardThemeCache(storage, 'Bob'), null)

	mod.clearPlayerCardThemeCache(storage)
	assert.equal(mod.readPlayerCardThemeCache(storage, 'Alice'), null)
})

test('effectiveHomeSeedHex only applies card seed on active Home route in Modern UI when enabled', async () => {
	const prefs = await loadModule(PREFS_PATH)

	prefs.setHomeSeedOverride('#d9462f', { animate: false })
	prefs.setHomeCardThemeEnabled(true, { animate: false })
	prefs.setUiMode('modern', { animate: false })
	prefs.setHomeRouteActive(false)
	assert.equal(prefs.effectiveHomeSeedHex.value, '#0B57D0')

	prefs.setHomeRouteActive(true)
	assert.equal(prefs.effectiveHomeSeedHex.value, '#d9462f')

	prefs.setHomeCardThemeEnabled(false, { animate: false })
	assert.equal(prefs.effectiveHomeSeedHex.value, '#0B57D0')

	prefs.setHomeCardThemeEnabled(true, { animate: false })
	assert.equal(prefs.effectiveHomeSeedHex.value, '#d9462f')

	prefs.setUiMode('classic', { animate: false })
	assert.equal(prefs.effectiveHomeSeedHex.value, '#0B57D0')
})
