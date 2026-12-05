import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import path from 'node:path'
import { createServer } from 'vite'
import { COVER_EFFECTS, createCoverBackground } from './coverGenerator.js'

const vite = await createServer({
    configFile: false,
    root: path.resolve('src'),
    appType: 'custom',
    server: { middlewareMode: true },
    optimizeDeps: { noDiscovery: true, entries: [] },
    ssr: { noExternal: ['@material/material-color-utilities'] },
})

const { COVER_SOURCE_PRESETS, DEFAULT_COLOR_CONFIG, generateColorRamp } =
    await vite.ssrLoadModule('/utils/coverColorRamp.js')

if (!globalThis.ImageData) {
    globalThis.ImageData = class ImageData {
        constructor(data, width, height) {
            this.data = data
            this.width = width
            this.height = height
        }
    }
}

after(async () => {
    await vite.close()
})

function luminance(hex) {
    const channels = [1, 3, 5]
        .map((index) => Number.parseInt(hex.slice(index, index + 2), 16) / 255)
        .map((channel) =>
            channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
        )
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function contrastRatio(first, second) {
    const firstLuminance = luminance(first)
    const secondLuminance = luminance(second)
    return (
        (Math.max(firstLuminance, secondLuminance) + 0.05) /
        (Math.min(firstLuminance, secondLuminance) + 0.05)
    )
}

function assertImageContrast(imageData, ramp, label) {
    for (let offset = 0; offset < imageData.data.length; offset += 4) {
        const color = `#${[0, 1, 2]
            .map((channel) => imageData.data[offset + channel].toString(16).padStart(2, '0'))
            .join('')}`
        assert.ok(
            contrastRatio(ramp.foreground, color) >= DEFAULT_COLOR_CONFIG.contrastRatio,
            `${label} pixel ${offset / 4} ${color}`
        )
    }
}

test('continuous color ramps preserve the requested contrast for common and extreme sources', () => {
    const sourceColors = [
        ...new Set([
            ...COVER_SOURCE_PRESETS.map(({ sourceColor }) => sourceColor),
            '#FFFFFF',
            '#000000',
            '#808080',
            '#00FF00',
        ]),
    ]

    for (const theme of ['light', 'dark']) {
        for (const sourceColor of sourceColors) {
            const ramp = generateColorRamp({ ...DEFAULT_COLOR_CONFIG, sourceColor, theme })
            assert.equal(ramp.sourceColor, sourceColor.toLowerCase())
            assert.equal(ramp.background, ramp.sample(0))
            assert.equal(ramp.foreground, theme === 'light' ? ramp.darkForeground : ramp.lightForeground)

            for (let index = 0; index <= 1000; index += 1) {
                assert.ok(
                    contrastRatio(ramp.foreground, ramp.sample(index / 1000)) >=
                        DEFAULT_COLOR_CONFIG.contrastRatio,
                    `${theme} ${sourceColor} at ${index / 1000}`
                )
            }

            assert.equal(ramp.sample(-1), ramp.sample(0))
            assert.equal(ramp.sample(2), ramp.sample(1))
            assert.equal(ramp.quantize(6).length, 6)
            assert.ok(Object.isFrozen(ramp.quantize(6)))
        }
    }
})

test('colored sources produce distinct theme-colored foregrounds for both backgrounds', () => {
    for (const theme of ['light', 'dark']) {
        const foregrounds = COVER_SOURCE_PRESETS.map(({ sourceColor }) =>
            generateColorRamp({ sourceColor, theme }).foreground
        )
        assert.equal(new Set(foregrounds).size, foregrounds.length)
        for (const foreground of foregrounds) {
            const channels = [1, 3, 5].map((index) => Number.parseInt(foreground.slice(index, index + 2), 16))
            assert.ok(Math.max(...channels) - Math.min(...channels) >= 5, `${theme} ${foreground}`)
        }
    }
})

test('all legacy and reference presets select one source color each', () => {
    const presetColors = new Map(
        COVER_SOURCE_PRESETS.map(({ name, sourceColor }) => [name, sourceColor])
    )
    assert.deepEqual(presetColors, new Map([
        ['blue', '#557CB8'],
        ['cyan', '#45A7B7'],
        ['green', '#A9D47A'],
        ['violet', '#7D75B5'],
        ['orange', '#D87840'],
        ['amber', '#B27C46'],
        ['sage', '#81966D'],
        ['slateBlue', '#647DA8'],
        ['dustyRose', '#B17B89'],
    ]))
})

test('color ramp options reject invalid contrast and out-of-range hue shifts', () => {
    assert.throws(() => generateColorRamp({ sourceColor: 'not-a-color' }), RangeError)
    assert.throws(() => generateColorRamp({ theme: 'auto' }), RangeError)
    assert.throws(() => generateColorRamp({ contrastRatio: 4.49 }), RangeError)
    assert.throws(() => generateColorRamp({ contrastRatio: 21.1 }), RangeError)
    assert.throws(() => generateColorRamp({ hueShift: 8.1 }), RangeError)
    assert.throws(() => generateColorRamp({ gamma: 0 }), RangeError)
    assert.throws(() => generateColorRamp().sample(Number.NaN), TypeError)
    assert.throws(() => generateColorRamp().quantize(1), RangeError)
})

test('maximum contrast and tone requests remain inside the safe endpoint', () => {
    for (const theme of ['light', 'dark']) {
        const ramp = generateColorRamp({
            sourceColor: '#ff0000',
            theme,
            contrastRatio: 21,
            toneRange: 100,
            chromaScale: 2,
            hueShift: 8,
            gamma: 0.25,
        })
        const expected = theme === 'light' ? '#FFFFFF' : '#000000'

        for (let index = 0; index <= 100; index += 1) {
            const color = ramp.sample(index / 100)
            assert.equal(color.toLowerCase(), expected.toLowerCase())
            assert.ok(contrastRatio(ramp.foreground, color) >= 21)
        }
    }
})

test('all renderers and animated gradient frames retain ramp contrast', () => {
    const ramp = generateColorRamp({ sourceColor: '#B27C46', theme: 'dark' })

    for (const effect of COVER_EFFECTS) {
        const background = createCoverBackground(96, 72, 'hct-ramp-integration', effect, ramp)
        assertImageContrast(background.imageData, ramp, effect)
        assertImageContrast(background.renderFrame(137), ramp, `${effect} dynamic`)
    }
})
