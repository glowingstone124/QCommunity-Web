import assert from 'node:assert/strict'
import test from 'node:test'

import {
    COVER_EFFECTS,
    createCoverBackground,
    generateCoverScalarField,
    generateCoverBackground,
    getCoverComposition,
    isValidCoverDimensions,
} from './coverGenerator.js'

if (!globalThis.ImageData) {
    globalThis.ImageData = class ImageData {
        constructor(data, width, height) {
            this.data = data
            this.width = width
            this.height = height
        }
    }
}

function createTestRamp(start, end) {
    const sample = (position) => {
        const channel = Math.round(start + (end - start) * Math.min(1, Math.max(0, position)))
            .toString(16)
            .padStart(2, '0')
        return `#${channel}${channel}${channel}`
    }

    return Object.freeze({
        sourceColor: '#647da8',
        foreground: '#000000',
        background: sample(0),
        sample,
        quantize(count) {
            return Object.freeze(
                Array.from({ length: count }, (_, index) => sample(index / (count - 1)))
            )
        },
    })
}

const TEST_RAMP = createTestRamp(45, 220)
const ALTERNATE_TEST_RAMP = createTestRamp(20, 180)

function assertPixelsUseRamp(imageData, ramp) {
    const colors = new Set(ramp.quantize(256))
    for (let offset = 0; offset < imageData.data.length; offset += 4) {
        const color = `#${[0, 1, 2]
            .map((channel) => imageData.data[offset + channel].toString(16).padStart(2, '0'))
            .join('')}`
        assert.ok(colors.has(color), color)
    }
}

test('cover output and composition are stable for a seed, effect, and size', () => {
    for (const effect of COVER_EFFECTS) {
        const first = generateCoverBackground(
            128,
            72,
            'stable-example-seed',
            effect,
            TEST_RAMP
        )
        const repeated = generateCoverBackground(
            128,
            72,
            'stable-example-seed',
            effect,
            TEST_RAMP
        )
        assert.equal(
            getCoverComposition('stable-example-seed', 128, 72),
            getCoverComposition('stable-example-seed', 128, 72)
        )
        assert.deepEqual(repeated.data, first.data, effect)
    }
})

test('different seeds change composition and generated pixels', () => {
    const seeds = ['aurora-21', 'field-104', 'drift-7', 'vector-630', 'quiet-88']
    const compositions = new Set(seeds.map((seed) => getCoverComposition(seed, 128, 72)))
    assert.ok(compositions.size > 1, 'Seeds should vary composition')
    for (const effect of COVER_EFFECTS) {
        const images = seeds.map((seed) =>
            Buffer.from(generateCoverBackground(128, 72, seed, effect, TEST_RAMP).data).toString(
                'base64'
            )
        )
        assert.equal(new Set(images).size, seeds.length, `${effect} should vary by seed`)
    }
})

test('each effect renders its own pixels for the same seed', () => {
    const images = COVER_EFFECTS.map((effect) =>
        Buffer.from(generateCoverBackground(128, 72, 'effect-matrix', effect, TEST_RAMP).data).toString(
            'base64'
        )
    )
    assert.equal(new Set(images).size, COVER_EFFECTS.length)
})

test('seeded scalar fields stay independent from the selected color ramp', () => {
    const firstField = generateCoverScalarField(128, 72, 'fixed-seed')
    const repeatedField = generateCoverScalarField(128, 72, 'fixed-seed')
    const firstBackground = createCoverBackground(128, 72, 'fixed-seed', 'aurora', TEST_RAMP)
    const alternateBackground = createCoverBackground(
        128,
        72,
        'fixed-seed',
        'aurora',
        ALTERNATE_TEST_RAMP
    )

    assert.deepEqual(firstField, repeatedField)
    assert.deepEqual(firstBackground.scalarField, alternateBackground.scalarField)
    assert.notDeepEqual(firstBackground.imageData.data, alternateBackground.imageData.data)
})

test('flowing gradients use a broad range of the color ramp across different seeds', () => {
    for (const seed of ['aurora-21', 'field-104', 'drift-7', 'vector-630', 'quiet-88']) {
        const field = generateCoverScalarField(256, 144, seed, 'aurora')
        const sorted = [...field].sort((first, second) => first - second)
        const lower = sorted[Math.floor(sorted.length * 0.05)]
        const upper = sorted[Math.floor(sorted.length * 0.95)]
        assert.ok(upper - lower >= 155, `${seed}: ${lower} to ${upper}`)
    }
})

test('renderers and animated lighting only emit colors from the supplied ramp', () => {
    for (const effect of COVER_EFFECTS) {
        const background = createCoverBackground(128, 72, 'ramp-map', effect, TEST_RAMP)
        assertPixelsUseRamp(background.imageData, TEST_RAMP)
        assertPixelsUseRamp(background.renderFrame(137), TEST_RAMP)
    }
})

test('diamond wave keeps open space, hue-aware ink, and a stable ground in video', () => {
    const width = 320
    const height = 180
    const seed = 'night-wave'
    const dark = { ...TEST_RAMP, theme: 'dark' }
    const light = { ...ALTERNATE_TEST_RAMP, theme: 'light' }
    const alt = { ...ALTERNATE_TEST_RAMP, theme: 'dark' }
    const night = createCoverBackground(width, height, seed, 'diamondWave', dark)
    const day = createCoverBackground(width, height, seed, 'diamondWave', light)
    const tinted = createCoverBackground(width, height, seed, 'diamondWave', alt)

    assert.deepEqual(night.scalarField, day.scalarField)
    assert.deepEqual(night.scalarField, tinted.scalarField)
    assert.notDeepEqual(night.imageData.data, tinted.imageData.data)
    const firstEmpty = night.scalarField.indexOf(0)
    assert.ok(firstEmpty >= 0)
    let groundPixels = 0
    for (const value of night.scalarField) {
        if (value === 0) groundPixels += 1
    }
    assert.ok(groundPixels > width * height * 0.45)
    const pixel = (image, index) => Array.from(image.data.slice(index * 4, index * 4 + 3))
    const expected = (hex) => hex.slice(1).match(/../g).map((channel) => Number.parseInt(channel, 16))
    assert.deepEqual(pixel(night.imageData, firstEmpty), expected(dark.sample(0)))
    assert.deepEqual(pixel(day.imageData, firstEmpty), expected(light.sample(1)))
    const frame = night.renderFrame(137)
    assert.deepEqual(pixel(frame, firstEmpty), expected(dark.sample(0)))
    assert.notDeepEqual(frame.data, night.imageData.data)
})

test('diamond motion curls the lattice and closes its loop without changing the poster', () => {
    const background = createCoverBackground(320, 180, 'loop', 'diamondWave', TEST_RAMP)
    assert.deepEqual(background.renderFrame(null, 0).data, background.imageData.data)
    assert.deepEqual(background.renderFrame(null, 1).data, background.imageData.data)
    assert.notDeepEqual(background.renderFrame(null, 0.23).data, background.imageData.data)
    assert.deepEqual(background.renderFrame().data, background.imageData.data)
})

test('glitch is opt-in, localized and quiet between scheduled shifts', () => {
    const plain = createCoverBackground(320, 180, 'glitch', 'diamondWave', TEST_RAMP)
    const glitch = createCoverBackground(320, 180, 'glitch', 'diamondWave', TEST_RAMP, { glitch: 'strips' })
    assert.notDeepEqual(glitch.imageData.data, plain.imageData.data)
    assert.notDeepEqual(glitch.renderFrame(null, 0.21).data, plain.renderFrame(null, 0.21).data)
    assert.deepEqual(glitch.renderFrame(null, 0).data, plain.renderFrame(null, 0).data)
    assert.deepEqual(glitch.renderFrame(null, 1).data, glitch.renderFrame(null, 0).data)
    const changed = new Set()
    const field = plain.scalarField
    for (let index = 0; index < field.length; index += 1) {
        if (field[index] !== glitch.scalarField[index]) changed.add(Math.floor(index / 320))
    }
    assert.ok(changed.size > 0 && changed.size < 60, 'avoid full-frame shifts')
    assert.deepEqual(
        createCoverBackground(128, 72, 'grain', 'halftone', TEST_RAMP, { glitch: 'strips' }).imageData.data,
        createCoverBackground(128, 72, 'grain', 'halftone', TEST_RAMP).renderFrame(null, 0.21).data
    )
})

test('melting glitch drips vertically, preserves dark space, and loops', () => {
    const args = [320, 180, 'liquid', 'diamondWave', TEST_RAMP]
    const plain = createCoverBackground(...args)
    const stripes = createCoverBackground(...args, { glitch: 'strips' })
    const melted = createCoverBackground(...args, { glitch: 'melt' })
    assert.notDeepEqual(melted.scalarField, plain.scalarField)
    assert.notDeepEqual(melted.scalarField, stripes.scalarField)
    assert.deepEqual(melted.imageData.data, createCoverBackground(...args, { glitch: 'melt' }).imageData.data)
    assert.deepEqual(melted.renderFrame(null, 0).data, melted.renderFrame(null, 1).data)
    assert.notDeepEqual(melted.renderFrame(null, 0.38).data, melted.renderFrame(null, 0.65).data)

    const longestColumn = (field) => {
        let longest = 0
        for (let x = 0; x < 320; x += 1) {
            let run = 0
            for (let y = 0; y < 180; y += 1) {
                run = field[y * 320 + x] > 22 ? run + 1 : 0
                longest = Math.max(longest, run)
            }
        }
        return longest
    }
    assert.ok(longestColumn(melted.scalarField) > longestColumn(plain.scalarField))
    assert.ok(melted.scalarField.filter((pixel) => pixel === 0).length > 320 * 180 * 0.35)
})

test('unknown effects and invalid color ramps are rejected', () => {
    assert.throws(
        () => generateCoverBackground(128, 72, 'seed', 'unknown', TEST_RAMP),
        RangeError
    )
    assert.throws(() => generateCoverBackground(128, 72, 'seed', 'aurora'), TypeError)
})

test('cover dimensions retain their safety bounds', () => {
    assert.equal(isValidCoverDimensions(2560, 1440), true)
    assert.equal(isValidCoverDimensions(3840, 2160), true)
    assert.equal(isValidCoverDimensions(7680, 4320), true)
    assert.equal(isValidCoverDimensions(63, 630), false)
    assert.equal(isValidCoverDimensions(8193, 2160), false)
    assert.equal(isValidCoverDimensions(8192, 8192), false)
})

test('4K background generation returns full-resolution pixels for every effect', () => {
    for (const effect of COVER_EFFECTS) {
        const image = generateCoverBackground(3840, 2160, '4k-cover', effect, TEST_RAMP)
        assert.equal(image.width, 3840)
        assert.equal(image.height, 2160)
        assert.equal(image.data.length, 3840 * 2160 * 4)
    }
})
