const BAYER_4X4 = Object.freeze([
    Object.freeze([0, 8, 2, 10]),
    Object.freeze([12, 4, 14, 6]),
    Object.freeze([3, 11, 1, 9]),
    Object.freeze([15, 7, 13, 5]),
])

const ASCII_RAMP = Object.freeze([' ', '.', ':', '-', '=', '+', '*', '#', '%', '@'])

const ASCII_GLYPHS = Object.freeze({
    ' ': Object.freeze(['.....', '.....', '.....', '.....', '.....', '.....', '.....']),
    '.': Object.freeze(['.....', '.....', '.....', '.....', '.....', '..#..', '..#..']),
    ':': Object.freeze(['.....', '.....', '..#..', '.....', '.....', '..#..', '.....']),
    '-': Object.freeze(['.....', '.....', '.....', '.###.', '.....', '.....', '.....']),
    '=': Object.freeze(['.....', '.....', '#####', '.....', '#####', '.....', '.....']),
    '+': Object.freeze(['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....']),
    '*': Object.freeze(['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....']),
    '#': Object.freeze(['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.']),
    '%': Object.freeze(['##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##']),
    '@': Object.freeze(['.###.', '#...#', '#.###', '#.#.#', '#.###', '#...#', '.###.']),
})

const ASCII_GLYPH_WIDTH = 5
const ASCII_GLYPH_HEIGHT = 7
const ASCII_TARGET_COLUMNS = 64
const ASCII_CELL_WIDTH = 6
const ASCII_CELL_HEIGHT = 9

function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value))
}

function normalize(value, minimum, maximum) {
    const span = maximum - minimum
    if (span <= 0.0001) return 0.5
    return clamp((value - minimum) / span, 0, 1)
}

function fillRect(field, width, height, left, top, right, bottom, value) {
    const startX = Math.max(0, Math.floor(left))
    const endX = Math.min(width, Math.ceil(right))
    const startY = Math.max(0, Math.floor(top))
    const endY = Math.min(height, Math.ceil(bottom))

    for (let y = startY; y < endY; y += 1) {
        field.fill(value, y * width + startX, y * width + endX)
    }
}

function blendScalar(field, index, value, alpha) {
    field[index] = Math.round(field[index] + (value - field[index]) * alpha)
}

function drawDisc(field, width, height, centerX, centerY, radius, value) {
    const startX = Math.max(0, Math.floor(centerX - radius - 1))
    const endX = Math.min(width - 1, Math.ceil(centerX + radius + 1))
    const startY = Math.max(0, Math.floor(centerY - radius - 1))
    const endY = Math.min(height - 1, Math.ceil(centerY + radius + 1))

    for (let y = startY; y <= endY; y += 1) {
        for (let x = startX; x <= endX; x += 1) {
            const distance = Math.hypot(x + 0.5 - centerX, y + 0.5 - centerY)
            const alpha = clamp(radius - distance + 0.5, 0, 1)
            if (alpha <= 0) continue
            blendScalar(field, y * width + x, value, alpha)
        }
    }
}

function drawDiamond(field, width, height, centerX, centerY, radius, value) {
    const left = Math.max(0, Math.floor(centerX - radius - 0.5))
    const right = Math.min(width, Math.ceil(centerX + radius + 0.5))
    const top = Math.max(0, Math.floor(centerY - radius - 0.5))
    const bottom = Math.min(height, Math.ceil(centerY + radius + 0.5))

    for (let y = top; y < bottom; y += 1) {
        const span = radius + 0.75 - Math.abs(y + 0.5 - centerY)
        for (let x = left; x < right; x += 1) {
            const coverage = clamp((span - Math.abs(x + 0.5 - centerX)) / 1.5, 0, 1)
            const index = y * width + x
            field[index] = Math.max(field[index], Math.round(value * coverage))
        }
    }
}

function drawMeltTrail(field, width, height, x, y, length, radius, value) {
    const bottom = Math.min(height, Math.ceil(y + length))
    for (let row = Math.max(0, Math.floor(y)); row < bottom; row += 1) {
        const fall = clamp((row + 0.5 - y) / length, 0, 1)
        const taper = Math.max(0.45, radius * (1 - fall * 0.86))
        const ink = value * (1 - fall * 0.78)
        const left = Math.max(0, Math.floor(x - taper))
        const right = Math.min(width, Math.ceil(x + taper))
        for (let column = left; column < right; column += 1) {
            const coverage = clamp(taper - Math.abs(column + 0.5 - x) + 0.5, 0, 1)
            const index = row * width + column
            field[index] = Math.max(field[index], Math.round(ink * coverage))
        }
    }
}

/** @param {number | null} [progress] */
export function renderDiamondWave(width, height, random, progress = null, glitch = 'none') {
    const field = new Uint8Array(width * height)
    const pitch = Math.max(4, Math.min(width, height) / 37)
    const rowPitch = pitch / 2
    const phase = random() * Math.PI * 2
    const bend = random() * Math.PI * 2
    const direction = random() < 0.5 ? -1 : 1
    const shift = random() * pitch
    const turn = (progress === null ? 0 : progress % 1) * Math.PI * 2
    const span = Math.min(width, height)
    const padding = Math.ceil(span * 0.08 / pitch) * pitch + 5 * pitch
    const strips = glitch === 'strips' ? [
        { top: 0.24 + random() * 0.07, height: 0.045, shift: 3.9, at: 0.21 },
        { top: 0.64 + random() * 0.09, height: 0.032, shift: -2.8, at: 0.71 },
        { top: 0.76 + random() * 0.08, height: 0.012, shift: 1.5, at: 0.76 },
    ].map((strip) => {
        const distance = progress === null ? 0 : Math.abs((progress % 1) - strip.at)
        const strength = progress === null ? 0.88 : clamp(1 - distance / 0.105, 0, 1) ** 2
        return { ...strip, offset: direction * strip.shift * pitch * strength, strength }
    }) : []

    const melts = glitch === 'melt' ? Array.from({ length: 6 }, (_, index) => {
        const phaseOffset = index * 0.173 + random() * 0.16
        const age = ((progress === null ? 0.43 : progress % 1) + phaseOffset) % 1
        return {
            center: (index + 0.22 + random() * 0.56) / 6,
            width: 0.026 + random() * 0.054,
            head: 0.11 + age * (0.68 + random() * 0.2),
            strength: Math.sin(Math.PI * age) ** 1.25,
            length: span * (0.075 + random() * 0.085),
        }
    }) : []

    for (let row = -Math.ceil(padding / rowPitch); row * rowPitch < height + padding; row += 1) {
        const y = row * rowPitch
        const v = y / height
        const stagger = (Math.abs(row % 2) * pitch) / 2
        for (let x = shift + stagger - padding; x < width + padding; x += pitch) {
            const u = x / width
            const drape = 1.6 * Math.sin(6 * v + bend - turn)
            const wave = Math.sin(17 * u + direction * 12 * v + drape + phase + turn)
            const fold = Math.sin(8 * u - direction * 10 * v + bend - turn)
            const waveX = span * (0.048 * Math.sin(7 * v + 3 * u + bend - turn) +
                0.018 * Math.sin(12 * u - 5 * v + phase + turn))
            const waveY = span * (0.034 * Math.sin(6 * u + 4 * v + phase + turn) +
                0.014 * Math.sin(15 * u - 5 * v + bend - turn))
            const shiftedY = y + waveY
            let shiftedX = x + waveX
            let shade = 1
            for (const strip of strips) {
                const line = shiftedY / height
                if (line < strip.top || line >= strip.top + strip.height) continue
                shiftedX += strip.offset
                shade *= 1 - 0.21 * strip.strength
            }
            const density = clamp(0.49 + 0.42 * wave + 0.17 * fold, 0, 1)
            const edge = clamp(1 - 0.38 * ((2 * u - 1) ** 2 + (2 * v - 1) ** 2), 0.35, 1)
            const radius = pitch * (0.04 + 0.3 * density ** 1.25)
            const value = Math.round(255 * edge * (0.24 + 0.72 * density) * shade)
            let drop = 0
            for (const melt of melts) {
                const channel = 1 - Math.abs(shiftedX / width - melt.center) / melt.width
                if (channel <= 0) continue
                const behindHead = melt.head - shiftedY / height
                const window = behindHead < 0
                    ? clamp(1 + behindHead / 0.105, 0, 1)
                    : clamp(1 - behindHead / 0.34, 0, 1)
                drop = Math.max(drop, melt.length * channel ** 1.25 * window * melt.strength)
            }
            if (drop > 1 && value > 18) {
                drawMeltTrail(field, width, height, shiftedX, shiftedY, drop, radius * 0.7, value * 0.76)
            }
            drawDiamond(field, width, height, shiftedX, shiftedY + drop, radius, value)
        }
    }
    return field
}

function createCellField(context, cellWidth, cellHeight, stagger = false) {
    const { width, height, field } = context
    const rows = Math.ceil(height / cellHeight)
    const columns = Math.ceil(width / cellWidth) + (stagger ? 1 : 0)
    const count = rows * columns
    const originX = new Float32Array(count)
    const originY = new Float32Array(count)
    const values = new Float32Array(count)
    let minimum = Number.POSITIVE_INFINITY
    let maximum = Number.NEGATIVE_INFINITY

    for (let row = 0; row < rows; row += 1) {
        const staggerOffset = stagger && row % 2 === 1 ? -cellWidth / 2 : 0
        for (let column = 0; column < columns; column += 1) {
            const index = row * columns + column
            const x = column * cellWidth + staggerOffset
            const y = row * cellHeight
            const sampleX = clamp(Math.floor(x + cellWidth / 2), 0, width - 1)
            const sampleY = clamp(Math.floor(y + cellHeight / 2), 0, height - 1)
            const value = field[sampleY * width + sampleX] / 255
            originX[index] = x
            originY[index] = y
            values[index] = value
            minimum = Math.min(minimum, value)
            maximum = Math.max(maximum, value)
        }
    }

    return { rows, columns, count, originX, originY, values, minimum, maximum }
}

function renderPixel(context) {
    const { width, height, field } = context
    const cell = clamp(Math.round(height / 40), 4, 128)
    const cells = createCellField(context, cell, cell)
    const levels = 6

    for (let row = 0; row < cells.rows; row += 1) {
        for (let column = 0; column < cells.columns; column += 1) {
            const index = row * cells.columns + column
            const scalar = normalize(cells.values[index], cells.minimum, cells.maximum) * (
                levels - 1
            )
            const lower = Math.floor(scalar)
            const upper = Math.min(levels - 1, lower + 1)
            const threshold = (BAYER_4X4[row % 4][column % 4] + 0.5) / 16
            const selected = scalar - lower > threshold ? upper : lower
            const value = Math.round((selected / (levels - 1)) * 255)
            fillRect(
                field,
                width,
                height,
                column * cell,
                row * cell,
                (column + 1) * cell,
                (row + 1) * cell,
                value
            )
        }
    }
}

function renderAscii(context) {
    const { width, height, field, random } = context
    const scale = Math.max(1, Math.round(width / (ASCII_TARGET_COLUMNS * ASCII_CELL_WIDTH)))
    const cellWidth = ASCII_CELL_WIDTH * scale
    const cellHeight = ASCII_CELL_HEIGHT * scale
    const cells = createCellField(context, cellWidth, cellHeight)
    const lastGlyphIndex = ASCII_RAMP.length - 1
    field.fill(0)

    for (let index = 0; index < cells.count; index += 1) {
        const density = clamp(
            normalize(cells.values[index], cells.minimum, cells.maximum) +
                (random() - 0.5) * 0.1,
            0,
            1
        )
        const glyph = ASCII_GLYPHS[ASCII_RAMP[Math.round(density * lastGlyphIndex)]]
        const left = cells.originX[index]
        const top = cells.originY[index]

        for (let row = 0; row < ASCII_GLYPH_HEIGHT; row += 1) {
            const glyphRow = glyph[row]
            for (let column = 0; column < ASCII_GLYPH_WIDTH; column += 1) {
                if (glyphRow[column] !== '#') continue
                const x = left + column * scale
                const y = top + row * scale
                fillRect(field, width, height, x, y, x + scale, y + scale, 255)
            }
        }
    }
}

function renderHalftone(context) {
    const { width, height, field } = context
    const cell = clamp(Math.round(height / 46), 4, 128)
    const cells = createCellField(context, cell, cell, true)
    const radiusMaximum = cell * 0.43
    field.fill(249)

    for (let index = 0; index < cells.count; index += 1) {
        const amount = 1 - normalize(cells.values[index], cells.minimum, cells.maximum)
        const radius = radiusMaximum * Math.pow(amount, 0.67)
        if (radius < 0.5) continue
        const inkValue = Math.round(249 - amount * 191)
        drawDisc(
            field,
            width,
            height,
            cells.originX[index] + cell / 2,
            cells.originY[index] + cell / 2,
            radius,
            inkValue
        )
    }
}

function renderContour(context) {
    const { width, height, field } = context
    const bands = 12
    const lineWidth = Math.max(0.9, height / 550)
    const step = Math.max(2, Math.round(lineWidth * 2))
    const contours = new Uint8Array(field.length)
    let minimum = 255
    let maximum = 0
    for (const value of field) {
        minimum = Math.min(minimum, value)
        maximum = Math.max(maximum, value)
    }
    const bandScale = bands / Math.max(1, maximum - minimum)

    for (let y = 0; y < height; y += 1) {
        const row = y * width
        const above = Math.max(0, y - step) * width
        const below = Math.min(height - 1, y + step) * width
        for (let x = 0; x < width; x += 1) {
            const index = row + x
            const left = field[row + Math.max(0, x - step)]
            const right = field[row + Math.min(width - 1, x + step)]
            const top = field[above + x]
            const bottom = field[below + x]
            // Average nearby samples to suppress stair-stepping from the 8-bit field.
            const value = (4 * field[index] + left + right + top + bottom) / 8
            const scalar = normalize(value, minimum, maximum)
            const position = scalar * bands + 0.5
            const boundary = Math.round(position)
            const gradientX = right - left
            const gradientY = bottom - top
            const rate = Math.hypot(gradientX, gradientY) * bandScale / (2 * step)
            const distance = Math.abs(position - boundary)
            const ink = rate > 0
                ? clamp(lineWidth + 0.5 - distance / rate, 0, 1)
                : 0
            contours[index] = Math.round(255 * clamp(0.07 + scalar * 0.86 - 0.23 * ink, 0, 1))
        }
    }
    field.set(contours)
}

const RENDERERS = Object.freeze({
    ascii: renderAscii,
    pixel: renderPixel,
    halftone: renderHalftone,
    contour: renderContour,
})

export const COVER_EFFECTS = Object.freeze(['aurora', 'diamondWave', ...Object.keys(RENDERERS)])

export function renderCoverEffect(effect, context) {
    const renderer = RENDERERS[effect]
    if (!renderer) {
        throw new RangeError(`Unknown cover effect: ${effect}`)
    }
    renderer(context)
}
