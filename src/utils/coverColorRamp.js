import {
    Contrast,
    Hct,
    argbFromHex,
    hexFromArgb,
} from '@material/material-color-utilities'

/**
 * @typedef {'light' | 'dark'} ColorTheme
 *
 * @typedef {object} ColorConfig
 * @property {string} sourceColor
 * @property {ColorTheme} theme
 * @property {number} contrastRatio
 * @property {number} toneRange
 * @property {number} chromaScale
 * @property {number} hueShift
 * @property {number} gamma
 *
 * @typedef {object} ColorRamp
 * @property {string} sourceColor
 * @property {ColorTheme} [theme]
 * @property {string} foreground
 * @property {number} contrastRatio
 * @property {string} darkForeground
 * @property {string} lightForeground
 * @property {string} background
 * @property {(t: number) => string} sample
 * @property {(count: number) => readonly string[]} quantize
 */

export const DEFAULT_COLOR_CONFIG = Object.freeze({
    sourceColor: '#557CB8',
    theme: 'light',
    contrastRatio: 7,
    toneRange: 40,
    chromaScale: 1,
    hueShift: 0,
    gamma: 1,
})

export const COVER_SOURCE_PRESETS = Object.freeze([
    Object.freeze({ name: 'blue', sourceColor: '#557CB8' }),
    Object.freeze({ name: 'cyan', sourceColor: '#45A7B7' }),
    Object.freeze({ name: 'green', sourceColor: '#A9D47A' }),
    Object.freeze({ name: 'violet', sourceColor: '#7D75B5' }),
    Object.freeze({ name: 'orange', sourceColor: '#D87840' }),
    Object.freeze({ name: 'amber', sourceColor: '#B27C46' }),
    Object.freeze({ name: 'sage', sourceColor: '#81966D' }),
    Object.freeze({ name: 'slateBlue', sourceColor: '#647DA8' }),
    Object.freeze({ name: 'dustyRose', sourceColor: '#B17B89' }),
])

const MIN_CONTRAST_RATIO = 4.5
const MAX_CONTRAST_RATIO = 21
const CONTRAST_SAFETY_MARGIN = 0.2
const MAX_QUANTIZED_COLORS = 4096

function normalizeHexColor(value) {
    if (typeof value !== 'string') {
        throw new TypeError('Source color must be a hexadecimal color string.')
    }

    const trimmed = value.trim()
    const sixDigitMatch = /^#?([0-9a-f]{6})$/i.exec(trimmed)
    if (sixDigitMatch) return `#${sixDigitMatch[1].toLowerCase()}`

    const threeDigitMatch = /^#?([0-9a-f]{3})$/i.exec(trimmed)
    if (threeDigitMatch) {
        const [red, green, blue] = threeDigitMatch[1].toLowerCase()
        return `#${red}${red}${green}${green}${blue}${blue}`
    }

    throw new RangeError('Source color must use three or six hexadecimal digits.')
}

function readNumber(value, fallback, name, minimum, maximum) {
    const resolved = value === undefined ? fallback : value
    if (
        typeof resolved !== 'number' ||
        !Number.isFinite(resolved) ||
        resolved < minimum ||
        resolved > maximum
    ) {
        throw new RangeError(`${name} must be between ${minimum} and ${maximum}.`)
    }
    return resolved
}

function normalizeConfig(config) {
    if (config === null || typeof config !== 'object' || Array.isArray(config)) {
        throw new TypeError('Color config must be an object.')
    }

    const sourceColor = normalizeHexColor(config.sourceColor ?? DEFAULT_COLOR_CONFIG.sourceColor)
    const theme = config.theme ?? DEFAULT_COLOR_CONFIG.theme
    if (theme !== 'light' && theme !== 'dark') {
        throw new RangeError('Color theme must be light or dark.')
    }

    return {
        sourceColor,
        theme,
        contrastRatio: readNumber(
            config.contrastRatio,
            DEFAULT_COLOR_CONFIG.contrastRatio,
            'Contrast ratio',
            MIN_CONTRAST_RATIO,
            MAX_CONTRAST_RATIO
        ),
        toneRange: readNumber(
            config.toneRange,
            DEFAULT_COLOR_CONFIG.toneRange,
            'Tone range',
            0,
            100
        ),
        chromaScale: readNumber(
            config.chromaScale,
            DEFAULT_COLOR_CONFIG.chromaScale,
            'Chroma scale',
            0,
            2
        ),
        hueShift: readNumber(config.hueShift, DEFAULT_COLOR_CONFIG.hueShift, 'Hue shift', -8, 8),
        gamma: readNumber(config.gamma, DEFAULT_COLOR_CONFIG.gamma, 'Gamma', 0.25, 4),
    }
}

function minimumReadableTone(foregroundTone, contrastRatio) {
    let minimum = 0
    let maximum = 100
    for (let iteration = 0; iteration < 16; iteration += 1) {
        const midpoint = (minimum + maximum) / 2
        if (Contrast.ratioOfTones(foregroundTone, midpoint) >= contrastRatio) {
            maximum = midpoint
        } else {
            minimum = midpoint
        }
    }
    return Math.min(100, Math.ceil(maximum))
}

function maximumReadableTone(foregroundTone, contrastRatio) {
    let minimum = 0
    let maximum = 100
    for (let iteration = 0; iteration < 16; iteration += 1) {
        const midpoint = (minimum + maximum) / 2
        if (Contrast.ratioOfTones(foregroundTone, midpoint) >= contrastRatio) {
            minimum = midpoint
        } else {
            maximum = midpoint
        }
    }
    return Math.max(0, Math.floor(minimum))
}

/**
 * Creates a continuous monochromatic HCT ramp whose complete tone interval meets
 * the requested contrast ratio against its source-colored foreground.
 *
 * @param {Partial<ColorConfig>} config
 * @returns {ColorRamp}
 */
export function generateColorRamp(config = {}) {
    const normalized = normalizeConfig(config)
    const sourceArgb = argbFromHex(normalized.sourceColor)
    const sourceHct = Hct.fromInt(sourceArgb)
    const safeContrastRatio = Math.min(
        MAX_CONTRAST_RATIO,
        normalized.contrastRatio + CONTRAST_SAFETY_MARGIN
    )
    const foregroundTone = normalized.theme === 'light'
        ? Math.min(20, maximumReadableTone(100, safeContrastRatio))
        : Math.max(90, minimumReadableTone(0, safeContrastRatio))
    const foreground = hexFromArgb(Hct.from(sourceHct.hue, sourceHct.chroma, foregroundTone).toInt())
    const darkForeground = normalized.theme === 'light'
        ? foreground
        : hexFromArgb(Hct.from(sourceHct.hue, sourceHct.chroma, 20).toInt())
    const lightForeground = normalized.theme === 'dark'
        ? foreground
        : hexFromArgb(Hct.from(sourceHct.hue, sourceHct.chroma, 90).toInt())
    const actualForegroundTone = Hct.fromInt(argbFromHex(foreground)).tone

    let minimumTone
    let maximumTone
    if (normalized.theme === 'light') {
        minimumTone = minimumReadableTone(actualForegroundTone, safeContrastRatio)
        maximumTone = Math.min(100, minimumTone + normalized.toneRange)
    } else {
        maximumTone = maximumReadableTone(actualForegroundTone, safeContrastRatio)
        minimumTone = Math.max(0, maximumTone - normalized.toneRange)
    }

    const sample = (value) => {
        if (!Number.isFinite(value)) {
            throw new TypeError('Color ramp position must be a finite number.')
        }

        const position = Math.min(1, Math.max(0, value))
        const centeredPosition = 2 * position - 1
        const hue = ((sourceHct.hue + normalized.hueShift * centeredPosition) % 360 + 360) % 360
        const chroma =
            sourceHct.chroma *
            normalized.chromaScale *
            (1 - 0.5 * centeredPosition * centeredPosition)
        const tone =
            minimumTone +
            (maximumTone - minimumTone) * Math.pow(position, normalized.gamma)

        return hexFromArgb(Hct.from(hue, chroma, tone).toInt())
    }

    const quantize = (count) => {
        if (!Number.isInteger(count) || count < 2 || count > MAX_QUANTIZED_COLORS) {
            throw new RangeError(`Color count must be an integer from 2 to ${MAX_QUANTIZED_COLORS}.`)
        }

        return Object.freeze(
            Array.from({ length: count }, (_, index) => sample(index / (count - 1)))
        )
    }

    return Object.freeze({
        sourceColor: normalized.sourceColor,
        theme: normalized.theme,
        foreground,
        contrastRatio: normalized.contrastRatio,
        darkForeground,
        lightForeground,
        background: sample(0),
        sample,
        quantize,
    })
}
