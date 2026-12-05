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
        const staggerOffset = stagger && row % 2 === 1 ? cellWidth / 2 : 0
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
    const radiusMaximum = cell * 0.68
    field.fill(255)

    for (let index = 0; index < cells.count; index += 1) {
        const amount = 1 - normalize(cells.values[index], cells.minimum, cells.maximum)
        const radius = radiusMaximum * Math.pow(amount, 0.55)
        if (radius < 0.5) continue
        const inkValue = Math.round((1 - amount * 0.92) * 255)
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
    const bands = 14
    const lineStep = Math.max(1, Math.round(height / 700))
    const bandMap = new Uint8Array(field.length)
    let minimum = Number.POSITIVE_INFINITY
    let maximum = Number.NEGATIVE_INFINITY

    for (const value of field) {
        const scalar = value / 255
        minimum = Math.min(minimum, scalar)
        maximum = Math.max(maximum, scalar)
    }

    for (let index = 0; index < field.length; index += 1) {
        const scalar = normalize(field[index] / 255, minimum, maximum)
        const band = Math.min(bands - 1, Math.floor(scalar * bands))
        const target = (band + 0.5) / bands
        const flattened = scalar + (target - scalar) * 0.45
        bandMap[index] = band
        field[index] = Math.round(flattened * 255)
    }

    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            const index = y * width + x
            const band = bandMap[index]
            const rightBand = x + lineStep < width ? bandMap[index + lineStep] : band
            const lowerBand =
                y + lineStep < height ? bandMap[index + lineStep * width] : band
            if (band === rightBand && band === lowerBand) continue
            const lineValue = Math.max(0, Math.round(((band + 0.5) / bands - 0.08) * 255))
            field[index] = Math.min(field[index], lineValue)
        }
    }
}

const RENDERERS = Object.freeze({
    ascii: renderAscii,
    pixel: renderPixel,
    halftone: renderHalftone,
    contour: renderContour,
})

export const COVER_EFFECTS = Object.freeze(['aurora', ...Object.keys(RENDERERS)])

export function renderCoverEffect(effect, context) {
    const renderer = RENDERERS[effect]
    if (!renderer) {
        throw new RangeError(`Unknown cover effect: ${effect}`)
    }
    renderer(context)
}
