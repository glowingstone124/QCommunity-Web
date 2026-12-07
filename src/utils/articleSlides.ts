/** Local slide rendering: plain canvas output is shared by PNG and PDF. */
export interface ArticleSlideOptions {
    title: string
    bodyHtml: string
    cover: string | null
    colors: { paper: string; ink: string; accent: string }
    fontFamily: string
    style: 'modern' | 'editorial' | 'wireframe'
}

export const ARTICLE_SLIDE_WIDTH = 1280
export const ARTICLE_SLIDE_HEIGHT = 720
export const ARTICLE_SLIDE_MAX_PAGES = 48
export const ARTICLE_SLIDE_LIMIT = 'ARTICLE_SLIDE_LIMIT'

type Kind = 'paragraph' | 'heading' | 'code' | 'quote' | 'list' | 'table' | 'rule'
type Block = { kind: Kind; text: string; indent?: number }
const clean = (text: string) => text.replace(/[\t\n\r\f ]+/g, ' ').trim()

function articleBlocks(html: string): Block[] {
    const template = document.createElement('template')
    template.innerHTML = html
    const blocks: Block[] = []
    const inline = (node: Node): string => {
        if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
        if (!(node instanceof Element)) return [...node.childNodes].map(inline).join('')
        if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'IMG'].includes(node.tagName)) return ''
        if (node.tagName === 'BR') return '\n'
        return [...node.childNodes].map(inline).join('')
    }
    const content = (nodes: Node[]) => nodes.map(inline).join('').split('\n').map(clean).join('\n').trim()
    const add = (kind: Kind, text: string, indent?: number) => {
        if (text || kind === 'rule') blocks.push({ kind, text, indent })
    }
    const walk = (node: Node, depth = 0): void => {
        if (!(node instanceof Element)) {
            if (node.nodeType === Node.TEXT_NODE) add('paragraph', clean(inline(node)))
            return
        }
        const tag = node.tagName
        if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'IMG'].includes(tag)) return
        if (tag === 'BODY' || tag === 'DIV' || tag === 'SECTION' || tag === 'ARTICLE') {
            for (const child of node.childNodes) walk(child, depth)
        } else if (tag === 'PRE') {
            add('code', inline(node).replace(/\r\n?/g, '\n').replace(/\n$/, '').replace(/\t/g, '    '))
        } else if (tag === 'OL' || tag === 'UL') {
            const declaredStart = Number.parseInt(node.getAttribute('start') ?? '1', 10)
            let i = Number.isFinite(declaredStart) ? declaredStart : 1
            for (const child of node.children) {
                if (child.tagName !== 'LI') continue
                const parts = [...child.childNodes].filter(n => !(n instanceof Element) || !['OL', 'UL'].includes(n.tagName))
                const text = parts.map(n => n instanceof Element && n.tagName === 'P' ? content([...n.childNodes]) + '\n' : inline(n))
                    .join('').split('\n').map(clean).join('\n').trim()
                if (text) add('list', `${tag === 'OL' ? i + '.' : '•'}  ${text}`, depth)
                i++
                for (const inner of child.children) if (['UL', 'OL'].includes(inner.tagName)) walk(inner, depth + 1)
            }
        } else if (tag === 'TABLE') {
            for (const row of node.querySelectorAll('tr')) {
                add('table', [...row.children].filter(cell => ['TD', 'TH'].includes(cell.tagName))
                    .map(cell => content([...cell.childNodes]).replace(/\n/g, ' ')).join('  │  '))
            }
        } else if (tag === 'BLOCKQUOTE') {
            add('quote', [...node.childNodes].map(n => n instanceof Element && n.tagName === 'P' ? inline(n) + '\n' : inline(n))
                .join('').split('\n').map(clean).join('\n').trim())
        } else if (tag === 'HR') {
            add('rule', '')
        } else {
            add(/^H[1-6]$/.test(tag) ? 'heading' : 'paragraph', content([...node.childNodes]))
        }
    }
    for (const child of template.content.childNodes) walk(child)
    return blocks
}

function wrapLines(ctx: CanvasRenderingContext2D, input: string, width: number, preserveSpaces = false): string[] {
    const graphemes = typeof Intl.Segmenter === 'function'
        ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
        : null
    const words = typeof Intl.Segmenter === 'function'
        ? new Intl.Segmenter(undefined, { granularity: 'word' })
        : null
    const lines: string[] = []
    for (const row of input.split('\n')) {
        let line = ''
        const tokens: string[] = []
        for (const part of words ? [...words.segment(row)].map(s => s.segment) : (row.match(/\s+|\S+/gu) ?? [])) {
            const last = tokens.at(-1)
            // Keep closing punctuation with the previous word or CJK segment.
            if (!preserveSpaces && last && !/^\s+$/u.test(last) && /^[.?!,:;，。！？、：；\p{Pe}\p{Pf}]+$/u.test(part))
                tokens[tokens.length - 1] = last + part
            else tokens.push(part)
        }
        for (const token of tokens) {
            if (!preserveSpaces && !line && /^\s+$/u.test(token)) continue
            if (ctx.measureText(line + token).width <= width) {
                line += token
                continue
            }
            if (line) {
                lines.push(line)
                line = ''
            }
            if (!preserveSpaces && /^\s+$/u.test(token)) continue
            if (ctx.measureText(token).width <= width) {
                line = token
                continue
            }
            for (const char of graphemes ? [...graphemes.segment(token)].map(s => s.segment) : Array.from(token)) {
                if (line && ctx.measureText(line + char).width > width) {
                    lines.push(line)
                    line = ''
                }
                line += char
            }
        }
        lines.push(line)
    }
    return lines
}

async function loadCover(data: string): Promise<HTMLImageElement> {
    if (!/^data:image\/png;base64,/i.test(data)) throw new Error('ARTICLE_SLIDE_INVALID_COVER')
    const image = new Image()
    image.src = data
    await image.decode()
    return image
}

export async function renderArticleSlides(options: ArticleSlideOptions): Promise<HTMLCanvasElement[]> {
    const { title, bodyHtml, colors, style, cover } = options
    const family = options.fontFamily.trim() || 'system-ui, sans-serif'
    const mono = 'ui-monospace, monospace'
    // Wait for whichever faces the current palette selected; use system fallbacks if a custom font is unavailable.
    if (document.fonts) {
        await Promise.allSettled([
            document.fonts.load(`400 26px ${family}`, title + ' Aa中'),
            document.fonts.load(`650 54px ${family}`, title + ' Aa中'),
        ])
    }
    const coverImage = cover ? await loadCover(cover) : null
    const slides: HTMLCanvasElement[] = []
    const W = ARTICLE_SLIDE_WIDTH
    const H = ARTICLE_SLIDE_HEIGHT
    const margin = 88
    const contentWidth = W - 2 * margin
    const bottom = H - 90
    let y = 0
    let ctx: CanvasRenderingContext2D
    const nextPage = () => {
        if (slides.length >= ARTICLE_SLIDE_MAX_PAGES) throw new Error(ARTICLE_SLIDE_LIMIT)
        const canvas = document.createElement('canvas')
        canvas.width = W
        canvas.height = H
        const context = canvas.getContext('2d', { alpha: false })
        if (!context) throw new Error('ARTICLE_SLIDE_CANVAS_UNAVAILABLE')
        ctx = context
        slides.push(canvas)
        ctx.fillStyle = colors.paper
        ctx.fillRect(0, 0, W, H)
        ctx.textBaseline = 'top'
        y = 75
        if (style === 'wireframe') {
            ctx.strokeStyle = colors.ink
            ctx.lineWidth = 1
            ctx.strokeRect(37.5, 35.5, W - 75, H - 71)
        }
        ctx.fillStyle = colors.accent
        ctx.fillRect(margin, 53, style === 'editorial' ? 115 : 56, 3)
        if (style === 'editorial') ctx.fillRect(margin, 60, 115, 1)
    }
    const write = (value: string, x: number, height: number, color: string, font: string) => {
        if (y + height > bottom) nextPage()
        ctx.font = font
        ctx.fillStyle = color
        ctx.fillText(value, x, y)
        y += height
    }
    if (coverImage) {
        nextPage()
        const k = Math.min(W / coverImage.naturalWidth, H / coverImage.naturalHeight)
        const w = coverImage.naturalWidth * k
        const h = coverImage.naturalHeight * k
        ctx!.drawImage(coverImage, (W - w) / 2, (H - h) / 2, w, h)
    }
    nextPage()
    const titleFont = `${style === 'editorial' ? 590 : 650} 56px ${family}`
    ctx!.font = titleFont
    for (const line of wrapLines(ctx!, title, contentWidth)) write(line, margin, 65, colors.ink, titleFont)
    y += 26
    const blocks = articleBlocks(bodyHtml)
    for (const [index, block] of blocks.entries()) {
        if (block.kind === 'rule') {
            if (y + 24 > bottom) nextPage()
            ctx!.fillStyle = colors.accent
            ctx!.fillRect(margin, y + 7, contentWidth, 2)
            y += 24
            continue
        }
        const heading = block.kind === 'heading'
        const code = block.kind === 'code'
        const quote = block.kind === 'quote'
        const indent = block.kind === 'list' ? Math.min(block.indent ?? 0, 8) * 29 : (quote || code ? 18 : 0)
        const size = heading ? 39 : code ? 23 : style === 'editorial' ? 29 : 27
        const lineHeight = heading ? 50 : code ? 34 : 39
        const font = `${heading ? 620 : 400} ${size}px ${code ? mono : family}`
        const gap = heading ? 12 : code ? 16 : 14
        ctx!.font = font
        const lines = wrapLines(ctx!, block.text, contentWidth - indent - (code ? 18 : 0), code)
        if (y + lineHeight * Math.min(lines.length + (heading && index < blocks.length - 1 ? 1 : 0), 2) > bottom)
            nextPage()
        for (const line of lines) {
            if (y + lineHeight > bottom) nextPage()
            if (code) {
                ctx!.save()
                ctx!.fillStyle = colors.ink
                ctx!.globalAlpha = .08
                ctx!.fillRect(margin, y - 3, contentWidth, lineHeight)
                ctx!.restore()
            }
            if (quote || (code && style === 'wireframe')) {
                ctx!.fillStyle = colors.accent
                ctx!.fillRect(margin, y - 3, 3, lineHeight)
            }
            write(line, margin + indent, lineHeight, colors.ink, font)
        }
        y += gap
    }
    for (const [index, canvas] of slides.entries()) {
        if (coverImage && index === 0) continue
        const page = canvas.getContext('2d')!
        page.fillStyle = colors.ink
        page.font = `500 17px ${mono}`
        page.textAlign = 'right'
        page.textBaseline = 'middle'
        page.fillText(`${index + 1} / ${slides.length}`, W - margin, H - 56)
    }
    return slides
}

function jpeg(slide: HTMLCanvasElement): Promise<Uint8Array> {
    return new Promise((resolve, reject) => slide.toBlob(blob => {
        if (blob?.type === 'image/jpeg') blob.arrayBuffer().then(bytes => resolve(new Uint8Array(bytes)), reject)
        else reject(new Error('ARTICLE_SLIDE_JPEG_FAILED'))
    }, 'image/jpeg', .94))
}

/** Write a simple image-backed PDF 1.4 with one landscape page for each rendered slide. */
export async function createArticleSlidesPdf(slides: HTMLCanvasElement[]): Promise<Blob> {
    if (!slides.length) throw new Error('ARTICLE_SLIDE_EMPTY')
    const buffers: BlobPart[] = []
    const offsets = [0]
    const encoder = new TextEncoder()
    let offset = 0
    const add = (value: string | Uint8Array) => {
        const bytes = typeof value === 'string' ? encoder.encode(value) : value
        buffers.push(bytes as Uint8Array<ArrayBuffer>)
        offset += bytes.byteLength
    }
    const object = (number: number, body: string, data?: Uint8Array) => {
        offsets[number] = offset
        add(`${number} 0 obj\n${body}`)
        if (data) {
            add('\nstream\n')
            add(data)
            add('\nendstream')
        }
        add('\nendobj\n')
    }
    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')
    object(1, '<< /Type /Catalog /Pages 2 0 R >>')
    object(2, `<< /Type /Pages /Count ${slides.length} /Kids [${slides.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`)
    for (const [index, slide] of slides.entries()) {
        const image = await jpeg(slide)
        const number = 3 + index * 3
        const px = slide.width
        const py = slide.height
        const width = px * .75
        const height = py * .75
        const content = encoder.encode(`q\n${width} 0 0 ${height} 0 0 cm\n/Im0 Do\nQ\n`)
        object(number, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im0 ${number + 2} 0 R >> >> /Contents ${number + 1} 0 R >>`)
        object(number + 1, `<< /Length ${content.byteLength} >>`, content)
        object(number + 2, `<< /Type /XObject /Subtype /Image /Width ${px} /Height ${py} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.byteLength} >>`, image)
    }
    const xref = offset
    add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`)
    for (const value of offsets.slice(1)) add(`${String(value).padStart(10, '0')} 00000 n \n`)
    add(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
    return new Blob(buffers, { type: 'application/pdf' })
}
