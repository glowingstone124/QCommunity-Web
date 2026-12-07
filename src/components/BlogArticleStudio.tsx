import DOMPurify from 'dompurify'
import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { buildArticleDraft, buildArticleMarkdown, createStandaloneArticle, parseArticleBody } from '@/utils/articleStudio.js'
import interUrl from '@/assets/Inter-VariableFont_opsz,wght.ttf?url'
import jetBrainsUrl from '@/assets/fonts/jetbrains-mono/jetbrains-mono-latin-wght-normal.woff2?url'
import newsUrl from '@/assets/fonts/newsreader/newsreader-variable.woff2?url'
import spaceUrl from '@/assets/SpaceMono-Regular.ttf?url'
import licenseTemplate from '@/assets/fonts/newsreader/OFL.txt?raw'
import ArticleSlideExportDialog, { downloadArticleFile } from './ArticleSlideExportDialog.tsx'
import articleCss from './BlogArticleStudio.css?raw'
import './BlogArticleStudio.css'

const FONT_ASSETS = {
    inter: [interUrl, 'ttf'], jetbrains: [jetBrainsUrl, 'woff2'],
    newsreader: [newsUrl, 'woff2'], spaceMono: [spaceUrl, 'ttf'],
} as const

type ArticleFont = keyof typeof FONT_ASSETS

const FONT_COPYRIGHT = {
    inter: 'Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter)',
    jetbrains: 'Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono)',
    newsreader: 'Copyright 2020 The Newsreader Project Authors (https://github.com/productiontype/Newsreader)',
    spaceMono: 'Copyright 2016 The Space Mono Project Authors (https://github.com/googlefonts/spacemono)',
} satisfies Record<ArticleFont, string>


interface Props {
    coverTitle: string
    styleName: 'modern' | 'editorial' | 'wireframe'
    palette: ReturnType<typeof import('@/utils/articleStudio.js').articlePalette>
    font: ArticleFont
    fontFamily: string
    captureCover: () => string | null
    sharedControls: ReactNode
}

function downloadText(content: string, name: string, type: string) {
    downloadArticleFile(new Blob([content], { type }), name)
}

async function embedFont(font: ArticleFont): Promise<string> {
    const [url, suffix] = FONT_ASSETS[font]
    const res = await fetch(url)
    if (!res.ok) throw Error('Font file could not be loaded')
    const bytes = await res.arrayBuffer()
    const mime = `font/${suffix}`
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(new Blob([bytes], { type: mime }))
    })
}

export default function BlogArticleStudio({ coverTitle, styleName, palette, font, fontFamily, captureCover, sharedControls }: Props) {
    const { t, i18n } = useTranslation()
    const [customTitle, setCustomTitle] = useState<string | null>(null)
    const [brief, setBrief] = useState('')
    const [outline, setOutline] = useState('')
    const [draft, setDraft] = useState('')
    const [includeCover, setIncludeCover] = useState(false)
    const [cover, setCover] = useState<string | null>(null)
    const [busy, setBusy] = useState<'html' | 'slides' | null>(null)
    const [slideExport, setSlideExport] = useState<{ slides: HTMLCanvasElement[], filename: string } | null>(null)
    const [error, setError] = useState('')
    const [confirmRewrite, setConfirmRewrite] = useState(false)
    const defaultTitle = coverTitle || t('articleStudio.untitled')
    const title = customTitle?.trim() || defaultTitle
    const filename = title.normalize('NFKC').replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'article'
    const canGenerate = Boolean(brief.trim() || outline.trim())
    const hasDraft = Boolean(draft.trim())
    const html = useMemo(() => DOMPurify.sanitize(parseArticleBody(draft), {
        ALLOWED_TAGS: ['p', 'h2', 'h3', 'h4', 'h5', 'h6', 'em', 'strong', 'del', 'blockquote',
            'code', 'pre', 'ul', 'ol', 'li', 'a', 'br', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
        ALLOWED_ATTR: ['href', 'title'],
        ALLOW_DATA_ATTR: false,
        ALLOW_ARIA_ATTR: false,
    }), [draft])

    useEffect(() => {
        if (!includeCover) return
        const timer = window.setTimeout(() => setCover(captureCover()), 200)
        return () => window.clearTimeout(timer)
    }, [includeCover, captureCover])

    const generate = () => {
        if (hasDraft && !confirmRewrite) {
            setConfirmRewrite(true)
            return
        }
        setDraft(buildArticleDraft(brief, outline))
        setConfirmRewrite(false)
    }

    const saveHtml = async () => {
        setBusy('html')
        setError('')
        try {
            const image = includeCover ? captureCover() : null
            if (includeCover && !image) {
                setError(t('articleStudio.coverUnavailable'))
                return
            }
            const fontData = await embedFont(font)
            const article = createStandaloneArticle({
                title, bodyHtml: html, palette, style: styleName, font, fontData,
                css: articleCss, cover: image, lang: i18n.resolvedLanguage,
                fontLicense: licenseTemplate.replace(/^[^\r\n]*/, FONT_COPYRIGHT[font]),
            })
            downloadText(article, `${filename}.html`, 'text/html;charset=utf-8')
        } catch {
            setError(t('articleStudio.exportError'))
        } finally {
            setBusy(null)
        }
    }

    const prepareSlides = async () => {
        setBusy('slides')
        setError('')
        try {
            const image = includeCover ? captureCover() : null
            if (includeCover && !image) {
                setError(t('articleStudio.coverUnavailable'))
                return
            }
            const { renderArticleSlides } = await import('@/utils/articleSlides.ts')
            const slides = await renderArticleSlides({
                title, bodyHtml: html, cover: image, fontFamily, style: styleName,
                colors: {
                    paper: palette['--article-paper'], ink: palette['--article-ink'], accent: palette['--article-accent'],
                },
            })
            if (!slides.length) throw new Error('No slides')
            setSlideExport({ slides, filename })
        } catch {
            setError(t('articleStudio.slidePrepareError'))
        } finally {
            setBusy(null)
        }
    }

    return (
        <section className="blog-article-studio" id="blog-article-studio" aria-labelledby="blog-article-title">
            <div className="tool-bar">
                <div className="tool-bar__copy">
                    <h2 id="blog-article-title">{t('articleStudio.heading')}</h2>
                    <p>{t('articleStudio.description')}</p>
                </div>
                <span className="local-badge">{t('coverPage.localBadge')}</span>
            </div>
            {sharedControls}
            <div className="blog-article-studio__grid">
                <div className="blog-article-studio__controls">
                    <label className="field">
                        <span>{t('articleStudio.title')}</span>
                        <input type="text" maxLength={240} value={customTitle ?? ''} placeholder={defaultTitle}
                            onChange={(event) => setCustomTitle(event.target.value)} />
                    </label>
                    <label className="field">
                        <span>{t('articleStudio.brief')}</span>
                        <textarea rows={3} maxLength={6000} value={brief} placeholder={t('articleStudio.briefHint')}
                            onChange={(event) => { setBrief(event.target.value); setConfirmRewrite(false) }} />
                    </label>
                    <label className="field">
                        <span>{t('articleStudio.outline')}</span>
                        <textarea rows={4} maxLength={12000} value={outline} placeholder={t('articleStudio.outlineHint')}
                            onChange={(event) => { setOutline(event.target.value); setConfirmRewrite(false) }} />
                    </label>
                    <div className="blog-article-studio__actions">
                        <button type="button" disabled={!canGenerate} onClick={generate}>
                            {t(confirmRewrite ? 'articleStudio.replace' : 'articleStudio.generate')}
                        </button>
                        {confirmRewrite && <button type="button" onClick={() => setConfirmRewrite(false)}>
                            {t('articleStudio.keep')}
                        </button>}
                    </div>
                    <p className="blog-article-studio__hint">{t('articleStudio.localDraftHint')}</p>
                    <label className="field">
                        <span>{t('articleStudio.body')}</span>
                        <textarea className="article-markdown" rows={10} maxLength={50000} value={draft}
                            placeholder={t('articleStudio.bodyHint')}
                            onChange={(event) => { setDraft(event.target.value); setConfirmRewrite(false) }} />
                    </label>
                    <label className="blog-article-studio__cover-toggle">
                        <input type="checkbox" checked={includeCover}
                            onChange={(event) => { setCover(null); setIncludeCover(event.target.checked) }} />
                        {t('articleStudio.includeCover')}
                    </label>
                    <div className="blog-article-studio__actions">
                        <button type="button" disabled={!hasDraft} onClick={() => downloadText(
                            buildArticleMarkdown(title, draft), `${filename}.md`, 'text/markdown;charset=utf-8'
                        )}>{t('articleStudio.exportMarkdown')}</button>
                        <button type="button" disabled={!hasDraft || !!busy} onClick={() => void saveHtml()}>
                            {t(busy === 'html' ? 'articleStudio.exportingHtml' : 'articleStudio.exportHtml')}
                        </button>
                        <button type="button" disabled={!hasDraft || !!busy} onClick={() => void prepareSlides()}>
                            {t(busy === 'slides' ? 'articleStudio.preparingSlides' : 'articleStudio.exportSlides')}
                        </button>
                    </div>
                    {error && <p role="alert">{error}</p>}
                </div>
                <article className={`article-sheet article-sheet--${styleName}`}
                    style={{ ...palette, '--article-font': fontFamily } as CSSProperties}
                    aria-label={t('articleStudio.preview')}>
                    {includeCover && cover && <img className="article-sheet__cover" src={cover} alt="" />}
                    <header className="article-sheet__header"><h1>{title}</h1></header>
                    {hasDraft
                        ? <div className="article-sheet__body" dangerouslySetInnerHTML={{ __html: html }} />
                        : <div className="article-sheet__body"><p>{t('articleStudio.empty')}</p></div>}
                </article>
            </div>
            {slideExport && <ArticleSlideExportDialog {...slideExport} onClose={() => setSlideExport(null)} />}
        </section>
    )
}
