export const COVER_ANCHORS = [
    'topLeft', 'topCenter', 'topRight',
    'middleLeft', 'center', 'middleRight',
    'bottomLeft', 'bottomCenter', 'bottomRight',
]

const anchorCell = (anchor) => {
    const index = COVER_ANCHORS.indexOf(anchor)
    return index < 0 ? [1, 1] : [index % 3, Math.floor(index / 3)]
}

export function coverAnchor(start, span, size, alignment) {
    return start + (span - size) * alignment / 2
}

export function getTitleAreas(width, height, options, hasTitle, hasSubtitle) {
    const title = options.titleAnchor || 'center'
    const subtitle = options.subtitleAnchor || 'center'
    const margin = options.edgeMargin ?? 0.06
    const place = (anchor, role = null, other = null) => {
        const [column, row] = anchorCell(anchor)
        const [otherColumn, otherRow] = anchorCell(other)
        // Different vertical anchors take separate rows. Otherwise split horizontally.
        const splitX = other !== null && row === otherRow
        const splitY = other !== null && row !== otherRow
        const axis = (length, alignment, otherAlignment, split) => {
            const inset = length * (anchor === 'center' && other === null ? 0 : margin)
            if (!split) return [inset, length - inset * 2]
            const cells = Math.abs(alignment - otherAlignment) === 2 ? 2 : 3
            const index = cells === 2 ? alignment / 2 : alignment
            const span = (length - 2 * inset) / cells
            const gap = length * 0.015
            return [inset + index * span + gap, span - gap * 2]
        }
        const [x, availableWidth] = axis(width, column, otherColumn, splitX)
        const [y, availableHeight] = axis(height, row, otherRow, splitY)
        return { x, y, width: availableWidth, height: availableHeight, column, row, role }
    }
    if (!hasTitle || !hasSubtitle || title === subtitle) {
        return [place(hasTitle ? title : subtitle)]
    }
    return [place(title, 'title', subtitle), place(subtitle, 'subtitle', title)]
}

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
const graphemes = (text) => segmenter ? Array.from(segmenter.segment(text), (part) => part.segment) : Array.from(text)

export const isTypewriter = (mode) => ['typewriter', 'typewriterRise', 'typewriterPush'].includes(mode)

export function getTypewriterRuns(runs, progress, speed = 1.5, mode = 'typewriter') {
    const parts = runs.map((run) => run.text.trim() ? graphemes(run.text) : [])
    const count = parts.reduce((total, units) => total + units.length, 0)
    const end = Math.max(0.35, Math.min(0.9, 0.95 - (Number(speed) || 1.5) * 0.16))
    const duration = mode === 'typewriterRise' ? Math.min(3, Math.max(1, count / 10)) : 1
    const lastStep = count ? count + duration - 1 : 0
    const step = Math.max(0, Math.min(1, progress / end)) * lastStep
    const animated = mode === 'typewriterRise' || mode === 'typewriterPush'
    let remaining = Math.min(count, animated && step > 0 ? Math.ceil(step) : Math.floor(step))
    const visibleText = new Map()
    const visibleBadges = new Set()
    const entering = new Map()
    let firstIndex = 0
    runs.forEach((run, index) => {
        const units = parts[index]
        const revealed = Math.min(remaining, units.length)
        if (revealed > 0) {
            visibleText.set(run, units.slice(0, revealed).join(''))
            if (run.solidId !== null) visibleBadges.add(run.solidId)
            if (animated) {
                const stable = Math.max(0, Math.min(revealed, Math.floor(step - duration - firstIndex) + 1))
                if (stable < revealed) {
                    entering.set(run, {
                        prefix: units.slice(0, stable).join(''),
                        units: units.slice(stable, revealed).map((text, index) => ({
                            text,
                            phase: Math.min(1, (step - firstIndex - stable - index) / duration),
                        })),
                    })
                }
            }
        }
        remaining -= revealed
        firstIndex += units.length
    })
    return { visibleText, visibleBadges, entering, finished: step >= lastStep }
}

export function drawCoverLogo(context, image, width, height, options = {}) {
    if (!image) return
    const [column, row] = anchorCell(options.logoAnchor ?? 'topRight')
    const maxSide = Math.min(width, height) * (options.logoSize ?? 0.14)
    const fit = maxSide / Math.max(image.naturalWidth, image.naturalHeight)
    const w = image.naturalWidth * fit
    const h = image.naturalHeight * fit
    const margin = options.edgeMargin ?? 0.06
    const left = coverAnchor(width * margin, width * (1 - margin * 2), w, column)
    const top = coverAnchor(height * margin, height * (1 - margin * 2), h, row)
    const progress = Number(options.animationProgress)
    const elapsed = options.logoMotion !== false && Number.isFinite(progress)
        ? Math.max(0, Math.min(1, progress / 0.36))
        : 1
    const ease = 1 - (1 - elapsed) ** 3
    const scale = 0.84 + ease * 0.16
    context.save()
    context.globalAlpha = ease
    context.drawImage(image, left + w * (1 - scale) / 2, top + h * (1 - scale) / 2, w * scale, h * scale)
    context.restore()
}
