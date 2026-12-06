const SVG_NS = 'http://www.w3.org/2000/svg'
const XLINK_NS = 'http://www.w3.org/1999/xlink'
const SHAPES = new Set('svg g defs symbol use path rect circle ellipse line polyline polygon linearGradient radialGradient stop clipPath mask pattern title desc'.split(' '))
const PRESENTATION = new Set(('fill fill-rule fill-opacity stroke stroke-width stroke-opacity stroke-linecap ' +
    'stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset opacity color display visibility ' +
    'clip-path clip-rule mask mask-type stop-color stop-opacity vector-effect paint-order').split(' '))
const ATTRIBUTES = new Set(('id viewBox preserveAspectRatio width height x y x1 x2 y1 y2 cx cy r rx ry fx fy fr d points ' +
    'transform gradientUnits gradientTransform spreadMethod offset clipPathUnits maskUnits maskContentUnits ' +
    'patternUnits patternContentUnits patternTransform').split(' '))

function isLocalReference(value: string) {
    return /^#[\w.:-]+$/u.test(value)
}

function isSafePresentation(value: string) {
    if (/[\\;{}@]/u.test(value) || /\b(?:var|attr|env)\s*\(/iu.test(value)) return false
    if (value.includes('/*')) return false
    if (!/\burl\s*\(/iu.test(value)) return true
    return /^url\(\s*(['"]?)#[\w.:-]+\1\s*\)$/iu.test(value)
}

export function sanitizeCoverLogo(source: string): string {
    if (source.length > 256 * 1024 || /<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error('Unsupported SVG')
    const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement
    if (svg.localName !== 'svg' || svg.namespaceURI !== SVG_NS) throw new Error('Invalid SVG')
    const walker = svg.ownerDocument.createTreeWalker(svg, NodeFilter.SHOW_PROCESSING_INSTRUCTION)
    if (walker.nextNode()) throw new Error('Unsupported SVG processing instruction')
    const nodes = [svg, ...svg.querySelectorAll('*')]
    if (nodes.length > 1024) throw new Error('Complex SVG')
    for (const element of nodes) {
        if (element.namespaceURI !== SVG_NS || !SHAPES.has(element.localName)) throw new Error('Unsupported SVG element')
        for (const attr of [...element.attributes]) {
            if (attr.namespaceURI === 'http://www.w3.org/2000/xmlns/') continue
            if (attr.localName === 'href' && (attr.namespaceURI === null || attr.namespaceURI === XLINK_NS)) {
                if (!isLocalReference(attr.value)) throw new Error('External SVG resource')
                continue
            }
            if (attr.namespaceURI !== null) {
                element.removeAttributeNode(attr)
                continue
            }
            if (attr.name === 'style') {
                for (const declaration of attr.value.split(';')) {
                    const colon = declaration.indexOf(':')
                    if (colon < 0) continue
                    const name = declaration.slice(0, colon).trim()
                    const value = declaration.slice(colon + 1).trim()
                    if (PRESENTATION.has(name) && isSafePresentation(value)) element.setAttribute(name, value)
                }
                element.removeAttributeNode(attr)
            } else if (!ATTRIBUTES.has(attr.name) && !PRESENTATION.has(attr.name)) {
                element.removeAttributeNode(attr)
            } else if (!isSafePresentation(attr.value)) {
                throw new Error('Unsupported SVG attribute')
            }
        }
    }
    const box = svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number)
    const length = (name: string) => {
        const raw = svg.getAttribute(name)?.trim() ?? ''
        return /^(?:\d+(?:\.\d*)?|\.\d+)(?:px)?$/u.test(raw) ? Number.parseFloat(raw) : NaN
    }
    const validBox = box?.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0
    const width = validBox ? box[2] : length('width')
    const height = validBox ? box[3] : length('height')
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        throw new Error('SVG needs a viewBox or dimensions')
    }
    if (!validBox) svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
    const longest = Math.max(width, height)
    svg.setAttribute('width', String(Math.max(1, 768 * (width / longest))))
    svg.setAttribute('height', String(Math.max(1, 768 * (height / longest))))
    return new XMLSerializer().serializeToString(svg)
}

export async function loadCoverLogo(file: File): Promise<HTMLImageElement> {
    if (file.size > 256 * 1024) throw new Error('SVG is too large')
    const sanitized = sanitizeCoverLogo(await file.text())
    const url = URL.createObjectURL(new Blob([sanitized], { type: 'image/svg+xml' }))
    try {
        const image = new Image()
        image.src = url
        await image.decode()
        if (!image.naturalWidth || !image.naturalHeight) throw new Error('Empty SVG')
        return image
    } finally {
        URL.revokeObjectURL(url)
    }
}
