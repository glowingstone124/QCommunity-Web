import test from 'node:test'
import assert from 'node:assert/strict'
import { buildArticleDraft, buildArticleMarkdown, getArticleCoverTitle, parseArticleBody, articlePalette, createStandaloneArticle } from './articleStudio.js'
import { parseCoverTitleMarkup, resolveCoverTitleRuns } from './coverTitleMarkup.js'

test('draft builds sections from author notes without introducing new facts', () => {
    const draft = buildArticleDraft('A warm-up and field recording.', '1. Morning: Wind at 8 m/s\r\n- 路线：沿山脊走\nNotes without detail')
    assert.equal(draft, 'A warm-up and field recording.\n\n## Morning\n\nWind at 8 m/s\n\n## 路线\n\n沿山脊走\n\n## Notes without detail')
    assert.equal(buildArticleDraft('  ', ' \n '), '')
    assert.equal(buildArticleMarkdown('  Paper Trails  ', draft), '# Paper Trails\n\n' + draft + '\n')
})

test('article title reuses just readable cover title content', () => {
    const runs = resolveCoverTitleRuns(parseCoverTitleMarkup('<title>Paper <accent>Trails</accent></title><newline/><subtitle>Sketchbook</subtitle>'))
    assert.equal(getArticleCoverTitle(runs), 'Paper Trails')
})

test('Markdown keeps nested headings semantic and escapes authored raw HTML', () => {
    const body = parseArticleBody('# Heading\n\n**Bold**\n\n<img src=https://example.com/x onerror=alert(1)>')
    assert.match(body, /<h2>Heading<\/h2>/)
    assert.match(body, /<strong>Bold<\/strong>/)
    assert.doesNotMatch(body, /<img/)
    assert.match(body, /&lt;img/)
})

test('standalone HTML includes the shared palette, blocks active loads, and validates font and image', () => {
    const result = createStandaloneArticle({
        title: '<Article>', bodyHtml: '<p>Body</p>', palette: articlePalette({
            background: '#202020', foreground: '#eeeeee', sourceColor: '#4466aa',
        }), style: 'wireframe', font: 'jetbrains', fontData: 'data:font/woff2;base64,YQ==',
        css: '.article-sheet{}', cover: 'data:image/png;base64,YQ==', lang: 'zh-CN', fontLicense: 'SIL OFL',
    })
    assert.match(result, /lang="zh"/)
    assert.match(result, /&lt;Article&gt;/)
    assert.match(result, /article-sheet--wireframe/)
    assert.match(result, /--article-accent:#4466aa/)
    assert.match(result, /default-src 'none'/)
    assert.match(result, /src="data:image\/png;base64,YQ=="/)
    assert.match(result, /article-font-license.*SIL OFL/)
    assert.match(result, /src:url\(data:font\/woff2;base64,YQ==\)/)
    assert.doesNotMatch(createStandaloneArticle({
        title: 'T', bodyHtml: '', palette: {}, style: 'unknown', font: 'unknown',
        fontData: 'https://example.invalid/font', css: '', cover: 'https://example.invalid/image', lang: 'en',
    }), /example\.invalid/)
})
