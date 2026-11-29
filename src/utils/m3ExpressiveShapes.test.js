import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MODULE_PATH = path.join(__dirname, 'm3ExpressiveShapes.js')

async function loadShapesModule() {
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

test('M3_EXPRESSIVE_SHAPES share uniform 16-segment closed cubic Bezier topology within [2, 98]', async () => {
	const mod = await loadShapesModule()
	const shapeEntries = Object.entries(mod.M3_EXPRESSIVE_SHAPES)
	assert.equal(shapeEntries.length, 6)

	const uniquePaths = new Set()
	for (const [name, d] of shapeEntries) {
		assert.match(d, /^M\s+[\d.]+\s+[\d.]+(\s+C(\s+[\d.]+){6}){16}\s+Z$/, `${name} must have 16 cubic C segments`)
		uniquePaths.add(d)
		const nums = d.match(/-?\d+(?:\.\d+)?/g).map(Number)
		assert.equal(nums.length, 2 + 16 * 6)
		for (const coord of nums) {
			assert.ok(Number.isFinite(coord) && coord >= 2 && coord <= 98, `${name} coordinate ${coord} out of bounds`)
		}
	}
	assert.equal(uniquePaths.size, 6)
})

test('buildExpressiveTiles fills non-overlapping cells inside 6x3 grid with valid tones and cycles', async () => {
	const mod = await loadShapesModule()
	const tiles = mod.buildExpressiveTiles()
	assert.equal(tiles.length, 11)

	const validTones = new Set(mod.M3_EXPRESSIVE_TONES)
	const validShapes = new Set(mod.M3_SHAPE_NAMES)
	const occupied = new Set()
	const orders = new Set()

	for (const tile of tiles) {
		assert.ok(validTones.has(tile.tone), `Invalid tone ${tile.tone}`)
		assert.ok(Array.isArray(tile.cycle) && tile.cycle.length >= 2)
		for (const shapeName of tile.cycle) {
			assert.ok(validShapes.has(shapeName), `Invalid shape ${shapeName}`)
		}
		assert.ok(tile.col >= 1 && tile.col + tile.colSpan - 1 <= 6, `${tile.id} col out of 6x3`)
		assert.ok(tile.row >= 1 && tile.row + tile.rowSpan - 1 <= 3, `${tile.id} row out of 6x3`)
		assert.ok(!orders.has(tile.order), `Duplicate stagger order ${tile.order}`)
		orders.add(tile.order)

		for (let c = tile.col; c < tile.col + tile.colSpan; c++) {
			for (let r = tile.row; r < tile.row + tile.rowSpan; r++) {
				const cell = `${c},${r}`
				assert.ok(!occupied.has(cell), `Overlapping cell ${cell} on ${tile.id}`)
				occupied.add(cell)
			}
		}
	}
})

test('buildExpressiveTiles keeps the hero title lane (row 2, columns 1-3) empty', async () => {
	const mod = await loadShapesModule()
	for (const tile of mod.buildExpressiveTiles()) {
		for (let c = tile.col; c < tile.col + tile.colSpan; c++) {
			for (let r = tile.row; r < tile.row + tile.rowSpan; r++) {
				assert.ok(!(r === 2 && c <= 3), `${tile.id} intrudes into the title lane at ${c},${r}`)
			}
		}
	}
})
