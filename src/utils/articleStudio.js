import { marked } from 'marked'

export const ARTICLE_STYLES = Object.freeze({
    modern: Object.freeze({ effect: 'aurora', font: 'inter' }),
    editorial: Object.freeze({ effect: 'halftone', font: 'newsreader' }),
    wireframe: Object.freeze({ effect: 'contour', font: 'jetbrains' }),
})

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character])
const escapeMarkdown = (value) => value.replace(/[\\`*_{}\[\]()<>#+.!|~-]/g, '\\$&')
const toSingleLine = (value) => String(value).trim().replace(/\s+/gu, ' ')
const hexColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value) ? value : fallback

export function getArticleCoverTitle(runs) {
    return toSingleLine(runs.map((run) =>
        run.type === 'newline' ? ' ' : run.style.role === 'title' ? run.value : ''
    ).join(''))
}

/** Turn author-supplied notes into a structured draft without adding factual claims. */
export function buildArticleDraft(brief, outline) {
    const opening = String(brief).trim()
    const sections = String(outline).split(/\r?\n/gu).flatMap((line) => {
        const cleaned = line.trim().replace(/^(?:[-*•]|\d+[.)])\s+/u, '')
        if (!cleaned) return []
        const split = cleaned.match(/^(.+?)(?:：|:\s+)(.*)$/u)
        const heading = toSingleLine(split ? split[1] : cleaned)
        const notes = split?.[2].trim()
        return [`## ${escapeMarkdown(heading)}${notes ? `\n\n${notes}` : ''}`]
    })
    return [opening, ...sections].filter(Boolean).join('\n\n')
}

export function buildArticleMarkdown(title, draft) {
    return `# ${escapeMarkdown(toSingleLine(title))}\n\n${draft.trim()}\n`
}

// Raw HTML from Markdown is treated as text even before the DOM sanitizer.
const renderer = new marked.Renderer()
renderer.html = ({ text }) => escapeHtml(text)
renderer.heading = ({ depth, tokens }) => {
    const level = Math.min(6, Math.max(2, depth))
    return `<h${level}>${renderer.parser.parseInline(tokens)}</h${level}>\n`
}
export function parseArticleBody(markdown) {
    return marked.parse(markdown, { renderer, async: false })
}

export function articlePalette(ramp) {
    return {
        '--article-paper': hexColor(ramp.sample?.(ramp.theme === 'dark' ? 0.31 : 0.67) ?? ramp.background, '#ffffff'),
        '--article-ink': hexColor(ramp.foreground, '#222222'),
        '--article-accent': hexColor(ramp.sourceColor, '#557cb8'),
    }
}

export function createStandaloneArticle({ title, bodyHtml, palette, style, font, fontData, css, cover, lang, fontLicense = '' }) {
    const preset = Object.hasOwn(ARTICLE_STYLES, style) ? style : 'modern'
    const face = ['inter', 'newsreader', 'jetbrains', 'spaceMono'].includes(font) ? font : 'inter'
    const data = /^data:font\/(?:woff2|ttf);base64,[a-z0-9+/=]+$/i.test(fontData) ? fontData : ''
    const theme = Object.entries(articlePalette({
        background: palette['--article-paper'], foreground: palette['--article-ink'], sourceColor: palette['--article-accent'],
    })).map(([key, val]) => `${key}:${val}`).join(';')
    const weight = face === 'spaceMono' ? '400' : '100 900'
    const fontRule = data ? `@font-face{font-family:ArticleOffline;src:url(${data});font-weight:${weight};font-display:swap}` : ''
    const family = {
        inter: 'system-ui,sans-serif', newsreader: 'Georgia,serif', jetbrains: 'ui-monospace,monospace', spaceMono: 'ui-monospace,monospace',
    }[face]
    const image = /^data:image\/png;base64,[a-z0-9+/=]+$/i.test(cover)
        ? `<img class="article-sheet__cover" src="${cover}" alt="">` : ''
    return `<!doctype html>
<html lang="${lang?.startsWith('zh') ? 'zh' : 'en'}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${escapeHtml(title)}</title><style>${css}
${fontRule}
body{margin:0;background:${hexColor(palette['--article-paper'], '#ffffff')};padding:clamp(0px,4vw,3rem)}
.article-sheet{max-width:56rem;margin:auto;--article-font:${data ? 'ArticleOffline,' : ''}${family};${theme}}</style></head>
<body><article class="article-sheet article-sheet--${preset}">
${image}<header class="article-sheet__header"><h1>${escapeHtml(title)}</h1></header>
<div class="article-sheet__body">${bodyHtml}</div>
</article>
${data && fontLicense ? `<template id="article-font-license"><pre>${escapeHtml(fontLicense)}</pre></template>` : ''}
</body></html>`
}
