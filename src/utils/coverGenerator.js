import { COVER_EFFECTS, renderCoverEffect, renderDiamondWave } from './coverEffects.js'

export { COVER_EFFECTS }

export const MIN_COVER_DIMENSION = 64
export const MAX_COVER_DIMENSION = 8192
export const MAX_COVER_PIXELS = 34_000_000

const COVER_COMPOSITIONS = Object.freeze([
    'diagonal',
    'corner_glow',
    'split',
    'edge_light',
    'cross_field',
])

export function createCoverSeed() {
    const values = new Uint32Array(2)
    if (globalThis.crypto?.getRandomValues) {
        globalThis.crypto.getRandomValues(values)
    } else {
        values[0] = Math.floor(Math.random() * 0x1_0000_0000)
        values[1] = (Date.now() ^ Math.floor(Math.random() * 0x1_0000_0000)) >>> 0
    }

    return Array.from(values, (value) => value.toString(16).padStart(8, '0')).join('')
}

export function isValidCoverDimensions(width, height) {
    return (
        Number.isInteger(width) &&
        Number.isInteger(height) &&
        width >= MIN_COVER_DIMENSION &&
        height >= MIN_COVER_DIMENSION &&
        width <= MAX_COVER_DIMENSION &&
        height <= MAX_COVER_DIMENSION &&
        width * height <= MAX_COVER_PIXELS
    )
}

function stableHash(value) {
    let hash = 2166136261
    for (let index = 0; index < value.length; index += 1) {
        hash ^= value.charCodeAt(index)
        hash = Math.imul(hash, 16777619)
    }

    hash ^= hash >>> 16
    hash = Math.imul(hash, 0x7feb352d)
    hash ^= hash >>> 15
    hash = Math.imul(hash, 0x846ca68b)
    hash ^= hash >>> 16
    return hash >>> 0
}

function createRandom(initialSeed) {
    let state = initialSeed >>> 0
    return () => {
        state += 0x6d2b79f5
        let value = state
        value = Math.imul(value ^ (value >>> 15), value | 1)
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
        return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000
    }
}

function createSeededRandom(seed, width, height) {
    return createRandom(stableHash(`${seed}\u0000${width}\u0000${height}`))
}

function createEffectRandom(seed, effect, width, height) {
    return createRandom(stableHash(`${seed}\u0000${effect}\u0000${width}\u0000${height}`))
}

function createDiamondRandom(seed) {
    // Preview and export use the same folds even at different resolutions.
    return createRandom(stableHash(`${seed}\u0000diamondWave`))
}

function chooseComposition(random) {
    return COVER_COMPOSITIONS[Math.floor(random() * COVER_COMPOSITIONS.length)]
}

function validateCoverRequest(width, height, effect = 'aurora') {
    if (!isValidCoverDimensions(width, height)) {
        throw new RangeError('Image dimensions are outside the supported range.')
    }
    if (!COVER_EFFECTS.includes(effect)) {
        throw new RangeError(`Unknown cover effect: ${effect}`)
    }
}

export function getCoverComposition(seed, width, height) {
    validateCoverRequest(width, height)
    return chooseComposition(createSeededRandom(seed, width, height))
}

function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value))
}

function pointAt(x, y, aspect) {
    return { x: (x - 0.5) * aspect, y: y - 0.5 }
}

function createCompositionLayout(composition, random, aspect) {
    const mirror = random() < 0.5 ? -1 : 1
    let anchors
    let fieldAngles
    let lightAnchor
    let darkAnchor

    switch (composition) {
        case 'corner_glow': {
            const cornerX = random() < 0.5 ? 0.12 : 0.88
            const cornerY = random() < 0.5 ? 0.12 : 0.88
            const opposite = pointAt(1 - cornerX, 1 - cornerY, aspect)
            anchors = [
                pointAt(cornerX, cornerY, aspect),
                pointAt(cornerX === 0.12 ? 0.28 : 0.72, cornerY === 0.12 ? 0.27 : 0.73, aspect),
                opposite,
                pointAt(0.5, 0.5, aspect),
            ]
            fieldAngles = [Math.PI / 4, -Math.PI / 4]
            lightAnchor = anchors[0]
            darkAnchor = opposite
            break
        }
        case 'split': {
            const normalAngle = [0, Math.PI / 2, Math.PI / 4, (Math.PI * 3) / 4][
                Math.floor(random() * 4)
            ]
            const normalX = Math.cos(normalAngle)
            const normalY = Math.sin(normalAngle)
            const distance = aspect * (0.28 + random() * 0.14)
            const first = { x: normalX * distance, y: normalY * distance }
            const second = { x: -first.x, y: -first.y }
            anchors = [
                first,
                second,
                { x: first.x * 0.62, y: first.y * 0.62 },
                { x: second.x * 0.7, y: second.y * 0.7 },
            ]
            fieldAngles = [normalAngle + Math.PI / 2, normalAngle + Math.PI / 2 + 0.25]
            lightAnchor = first
            darkAnchor = second
            break
        }
        case 'edge_light': {
            const edge = Math.floor(random() * 4)
            const edgePoints = [
                [pointAt(-0.12, 0.5, aspect), pointAt(0.17, 0.24, aspect)],
                [pointAt(1.12, 0.5, aspect), pointAt(0.83, 0.76, aspect)],
                [pointAt(0.5, -0.12, aspect), pointAt(0.25, 0.18, aspect)],
                [pointAt(0.5, 1.12, aspect), pointAt(0.75, 0.82, aspect)],
            ]
            anchors = [
                ...edgePoints[edge],
                pointAt(
                    edge < 2 ? (edge === 0 ? 0.82 : 0.18) : 0.5,
                    edge < 2 ? 0.5 : edge === 2 ? 0.82 : 0.18,
                    aspect
                ),
                pointAt(0.5, 0.5, aspect),
            ]
            fieldAngles = edge < 2 ? [Math.PI / 2, Math.PI / 2 + 0.3] : [0.3, -0.3]
            lightAnchor = anchors[0]
            darkAnchor = anchors[2]
            break
        }
        case 'cross_field':
            anchors = [
                pointAt(0.18, 0.18, aspect),
                pointAt(0.82, 0.82, aspect),
                pointAt(0.82, 0.18, aspect),
                pointAt(0.18, 0.82, aspect),
                pointAt(0.5, 0.5, aspect),
            ]
            fieldAngles = [Math.PI / 4, -Math.PI / 4]
            lightAnchor = pointAt(0.5, 0.5, aspect)
            darkAnchor = anchors[1]
            break
        default: {
            const startX = mirror > 0 ? 0.12 : 0.88
            const endX = 1 - startX
            anchors = [
                pointAt(startX, 0.82, aspect),
                pointAt(endX, 0.18, aspect),
                pointAt(mirror > 0 ? 0.34 : 0.66, 0.64, aspect),
                pointAt(mirror > 0 ? 0.66 : 0.34, 0.34, aspect),
            ]
            fieldAngles = [(mirror * Math.PI) / 4, (-mirror * Math.PI) / 4]
            lightAnchor = anchors[0]
            darkAnchor = anchors[1]
        }
    }

    return { anchors, fieldAngles, lightAnchor, darkAnchor }
}

function randomLightAngle(random, alternate = false) {
    if (alternate) return (Math.PI * (105 + random() * 55)) / 180
    return (Math.PI * (20 + random() * 55)) / 180
}

function createFields(random, aspect, composition) {
    const layout = createCompositionLayout(composition, random, aspect)
    const fieldCount = 4 + Math.floor(random() * 4)
    const valueCenters = [0.16, 0.84, 0.48, 0.72, 0.26, 0.94, 0.58]
    const fields = Array.from({ length: fieldCount }, (_, index) => {
        const anchor = layout.anchors[index % layout.anchors.length]
        const angle =
            layout.fieldAngles[index % layout.fieldAngles.length] + (random() - 0.5) * 0.64
        return {
            centerX: anchor.x + (random() - 0.5) * aspect * 0.56,
            centerY: anchor.y + (random() - 0.5) * 0.56,
            sigmaX: aspect * (0.3 + random() * 0.58),
            sigmaY: 0.3 + random() * 0.72,
            cosine: Math.cos(angle),
            sine: Math.sin(angle),
            intensity: 0.55 + random() * 0.85,
            value: clamp(valueCenters[index % valueCenters.length] + (random() - 0.5) * 0.18, 0, 1),
        }
    })

    const lightCount = 1 + Math.floor(random() * 3)
    const lights = Array.from({ length: lightCount }, (_, index) => {
        const angle = randomLightAngle(random, index % 2 === 1)
        const normalX = Math.cos(angle)
        const normalY = Math.sin(angle)
        const sigma = aspect * (0.08 + random() * 0.2)
        const span = (Math.abs(normalX) * aspect) / 2 + Math.abs(normalY) / 2 + sigma
        const anchor = layout.lightAnchor
        const offset =
            composition === 'corner_glow' || composition === 'edge_light'
                ? -(normalX * anchor.x + normalY * anchor.y) + (random() - 0.5) * sigma * 1.4
                : (random() - 0.5) * 2 * span

        return {
            normalX,
            normalY,
            offset,
            sigma,
            intensity: 0.16 + random() * 0.21,
        }
    })

    const darkRoll = random()
    const darkCount = darkRoll < 0.05 ? 0 : darkRoll < 0.52 ? 1 : 2
    const darkFields = Array.from({ length: darkCount }, (_, index) => {
        const kind = random() < 0.58 ? 'gaussian' : 'directional'
        const anchor = layout.darkAnchor
        const strength = 0.2 + random() * 0.2
        if (kind === 'gaussian') {
            const angle = random() * Math.PI
            return {
                kind,
                centerX: anchor.x + (random() - 0.5) * aspect * 0.3,
                centerY: anchor.y + (random() - 0.5) * 0.4,
                sigmaX: aspect * (0.36 + random() * 0.5),
                sigmaY: 0.32 + random() * 0.68,
                cosine: Math.cos(angle),
                sine: Math.sin(angle),
                strength,
            }
        }

        const angle = randomLightAngle(random, index % 2 === 1)
        const normalX = Math.cos(angle)
        const normalY = Math.sin(angle)
        const sigma = aspect * (0.08 + random() * 0.2)
        return {
            kind,
            normalX,
            normalY,
            offset: -(normalX * anchor.x + normalY * anchor.y),
            sigma,
            strength,
        }
    })

    return { fields, lights, darkFields }
}

function createFieldSampler(fields, darkFields, lights) {
    const baseWeight = 0.28
    const vignette = 0.14

    return (normalizedX, normalizedY) => {
        let value = 0.48 * baseWeight
        let totalWeight = baseWeight

        for (const field of fields) {
            const deltaX = normalizedX - field.centerX
            const deltaY = normalizedY - field.centerY
            const rotatedX = field.cosine * deltaX + field.sine * deltaY
            const rotatedY = -field.sine * deltaX + field.cosine * deltaY
            const exponent =
                -0.5 * ((rotatedX / field.sigmaX) ** 2 + (rotatedY / field.sigmaY) ** 2)
            const weight = Math.exp(Math.max(exponent, -60)) * field.intensity
            value += field.value * weight
            totalWeight += weight
        }

        value /= totalWeight

        let darkness = 0
        for (const field of darkFields) {
            let weight
            if (field.kind === 'gaussian') {
                const deltaX = normalizedX - field.centerX
                const deltaY = normalizedY - field.centerY
                const rotatedX = field.cosine * deltaX + field.sine * deltaY
                const rotatedY = -field.sine * deltaX + field.cosine * deltaY
                const exponent =
                    -0.5 * ((rotatedX / field.sigmaX) ** 2 + (rotatedY / field.sigmaY) ** 2)
                weight = Math.exp(Math.max(exponent, -60)) * field.strength
            } else {
                const distance =
                    field.normalX * normalizedX + field.normalY * normalizedY + field.offset
                weight = Math.exp(-0.5 * (distance / field.sigma) ** 2) * field.strength
            }
            darkness = 1 - (1 - darkness) * (1 - weight)
        }
        value *= 1 - Math.min(0.58, darkness)

        for (const light of lights) {
            const distance =
                light.normalX * normalizedX + light.normalY * normalizedY + light.offset
            const weight = Math.exp(-0.5 * (distance / light.sigma) ** 2) * light.intensity
            value += (1 - value) * weight
        }

        if (vignette > 0) {
            const distance = Math.hypot(normalizedX, normalizedY)
            const falloff = Math.min(1, Math.max(0, (distance - 0.3) / 0.75))
            value *= 1 - vignette * falloff * falloff
        }

        return clamp(value, 0, 1)
    }
}

export function generateCoverScalarField(width, height, seed, effect = 'aurora', { glitch = 'none' } = {}) {
    validateCoverRequest(width, height, effect)
    if (effect === 'diamondWave') {
        return renderDiamondWave(width, height, createDiamondRandom(seed), null, glitch)
    }
    const random = createSeededRandom(seed, width, height)
    const composition = chooseComposition(random)
    const { fields, lights, darkFields } = createFields(random, width / height, composition)
    const sample = createFieldSampler(fields, darkFields, lights)
    const scalarField = new Uint8Array(width * height)

    for (let y = 0; y < height; y += 1) {
        const normalizedY = (y + 0.5 - height / 2) / height
        for (let x = 0; x < width; x += 1) {
            const normalizedX = (x + 0.5 - width / 2) / height
            scalarField[y * width + x] = Math.round(sample(normalizedX, normalizedY) * 255)
        }
    }

    if (effect === 'aurora') {
        let minimum = 255
        let maximum = 0
        for (const value of scalarField) {
            minimum = Math.min(minimum, value)
            maximum = Math.max(maximum, value)
        }
        if (maximum > minimum) {
            const scale = Math.min(4, 230 / (maximum - minimum))
            const midpoint = (minimum + maximum) / 2
            for (let index = 0; index < scalarField.length; index += 1) {
                scalarField[index] = Math.round(clamp(127.5 + (scalarField[index] - midpoint) * scale, 0, 255))
            }
        }
    }

    if (effect !== 'aurora') {
        renderCoverEffect(effect, {
            width,
            height,
            field: scalarField,
            random: createEffectRandom(seed, effect, width, height),
        })
    }

    return scalarField
}

function createRampLookup(colorRamp) {
    if (
        !colorRamp ||
        typeof colorRamp.sample !== 'function' ||
        typeof colorRamp.quantize !== 'function' ||
        typeof colorRamp.sourceColor !== 'string' ||
        typeof colorRamp.foreground !== 'string' ||
        typeof colorRamp.background !== 'string'
    ) {
        throw new TypeError('A valid ColorRamp is required to render the cover.')
    }

    const lookup = new Uint8Array(256 * 3)
    for (let index = 0; index <= 255; index += 1) {
        const match = /^#?([0-9a-f]{6})$/i.exec(colorRamp.sample(index / 255))
        if (!match) {
            throw new RangeError('ColorRamp samples must be six-digit hexadecimal colors.')
        }

        lookup[index * 3] = Number.parseInt(match[1].slice(0, 2), 16)
        lookup[index * 3 + 1] = Number.parseInt(match[1].slice(2, 4), 16)
        lookup[index * 3 + 2] = Number.parseInt(match[1].slice(4, 6), 16)
    }
    return lookup
}

function createDynamicLight(width, height, angle) {
    if (angle === null || angle === undefined) return null
    if (!Number.isFinite(angle)) {
        throw new TypeError('Dynamic light angle must be a finite number.')
    }

    const radians = ((angle - 90) * Math.PI) / 180
    const distance = Math.hypot(width, height) * 0.62
    const centerX = width / 2 + Math.cos(radians) * distance
    const centerY = height / 2 + Math.sin(radians) * distance
    const radius = Math.hypot(width, height) * 0.9
    const shadowAngle = radians + Math.PI
    const shadowX = width / 2 + Math.cos(shadowAngle) * distance * 0.72
    const shadowY = height / 2 + Math.sin(shadowAngle) * distance * 0.72
    const directionX = centerX - shadowX
    const directionY = centerY - shadowY

    return {
        centerX,
        centerY,
        radius,
        shadowX,
        shadowY,
        directionX,
        directionY,
        directionLengthSquared: directionX * directionX + directionY * directionY,
    }
}

function radialLightWeight(distanceRatio) {
    if (distanceRatio <= 0.28) {
        return 0.22 + (0.09 - 0.22) * (distanceRatio / 0.28)
    }
    if (distanceRatio <= 0.72) {
        return 0.09 + (0.015 - 0.09) * ((distanceRatio - 0.28) / 0.44)
    }
    if (distanceRatio <= 1) {
        return 0.015 * (1 - (distanceRatio - 0.72) / 0.28)
    }
    return 0
}

function shadowWeightAt(x, y, light) {
    const offsetX = x - light.shadowX
    const offsetY = y - light.shadowY
    const progress = clamp(
        (offsetX * light.directionX + offsetY * light.directionY) /
            light.directionLengthSquared,
        0,
        1
    )
    if (progress <= 0.48) {
        return 0.16 + (0.035 - 0.16) * (progress / 0.48)
    }
    return 0.035 * (1 - (progress - 0.48) / 0.52)
}

function renderScalarField(width, height, scalarField, rampLookup, lightAngle, diamondWave, invert) {
    const pixelCount = width * height
    if (scalarField.length !== pixelCount) {
        throw new RangeError('Scalar field size must match the cover dimensions.')
    }

    const light = createDynamicLight(width, height, lightAngle)
    const data = new Uint8ClampedArray(pixelCount * 4)
    for (let index = 0; index < pixelCount; index += 1) {
        let scalar = scalarField[index] / 255
        if (light) {
            const x = index % width + 0.5
            const y = Math.floor(index / width) + 0.5
            const distanceRatio = Math.hypot(x - light.centerX, y - light.centerY) / light.radius
            const lightWeight = radialLightWeight(distanceRatio)
            const brighter = diamondWave
                ? scalar * (1 + lightWeight)
                : scalar + (1 - scalar) * lightWeight
            scalar = clamp(brighter * (1 - shadowWeightAt(x, y, light)), 0, 1)
        }

        const lookupOffset = Math.round((invert ? 1 - scalar : scalar) * 255) * 3
        const dataOffset = index * 4
        data[dataOffset] = rampLookup[lookupOffset]
        data[dataOffset + 1] = rampLookup[lookupOffset + 1]
        data[dataOffset + 2] = rampLookup[lookupOffset + 2]
        data[dataOffset + 3] = 255
    }

    return new ImageData(data, width, height)
}

/**
 * @param {import('./coverColorRamp.js').ColorRamp} colorRamp
 */
export function createCoverBackground(width, height, seed, effect = 'aurora', colorRamp, { glitch = 'none' } = {}) {
    validateCoverRequest(width, height, effect)
    const rampLookup = createRampLookup(colorRamp)
    const scalarField = generateCoverScalarField(width, height, seed, effect, { glitch })
    const diamondWave = effect === 'diamondWave'
    const invert = diamondWave && colorRamp.theme === 'light'
    /**
     * @param {number | null} [lightAngle]
     * @param {number | null} [motionProgress] Loop phase from 0 to 1.
     */
    const renderFrame = (lightAngle = null, motionProgress = null) => {
        const field = diamondWave && Number.isFinite(motionProgress)
            ? renderDiamondWave(
                width, height, createDiamondRandom(seed), motionProgress, glitch
            )
            : scalarField
        return renderScalarField(width, height, field, rampLookup, lightAngle, diamondWave, invert)
    }

    return Object.freeze({
        width,
        height,
        seed,
        effect,
        scalarField,
        colorRamp,
        imageData: renderFrame(),
        renderFrame,
    })
}

/**
 * @param {import('./coverColorRamp.js').ColorRamp} colorRamp
 */
export function generateCoverBackground(width, height, seed, effect = 'aurora', colorRamp) {
    return createCoverBackground(width, height, seed, effect, colorRamp).imageData
}
