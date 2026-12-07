import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import './ArticleSlideExportDialog.css'

interface Props {
    slides: HTMLCanvasElement[]
    filename: string
    onClose: () => void
}

export function downloadArticleFile(file: Blob, filename: string) {
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export default function ArticleSlideExportDialog({ slides, filename, onClose }: Props) {
    const { t } = useTranslation()
    const dialog = useRef<HTMLDialogElement>(null)
    const preview = useRef<HTMLCanvasElement>(null)
    const [index, setIndex] = useState(0)
    const [saving, setSaving] = useState<'png' | 'pdf' | null>(null)
    const [failed, setFailed] = useState(false)
    const current = slides[index]

    useLayoutEffect(() => {
        if (dialog.current && !dialog.current.open) dialog.current.showModal()
    }, [])

    useLayoutEffect(() => {
        const canvas = preview.current
        if (!canvas) return
        const ctx = canvas.getContext('2d')
        ctx?.clearRect(0, 0, canvas.width, canvas.height)
        ctx?.drawImage(current, 0, 0)
    }, [current])

    const download = async (type: 'png' | 'pdf') => {
        setFailed(false)
        setSaving(type)
        try {
            if (type === 'pdf') {
                const { createArticleSlidesPdf } = await import('@/utils/articleSlides.ts')
                downloadArticleFile(await createArticleSlidesPdf(slides), `${filename}.pdf`)
            } else {
                const blob = await new Promise<Blob>((resolve, reject) => {
                    current.toBlob(file => file ? resolve(file) : reject(new Error('Empty PNG')), 'image/png')
                })
                downloadArticleFile(blob, `${filename}-${String(index + 1).padStart(2, '0')}.png`)
            }
        } catch {
            setFailed(true)
        } finally {
            setSaving(null)
        }
    }

    return (
        <dialog className="article-slide-export" ref={dialog} aria-labelledby="article-slide-export-title"
            onClose={onClose} onCancel={event => { if (saving) event.preventDefault() }}>
            <header className="article-slide-export__heading">
                <div>
                    <h2 id="article-slide-export-title">{t('articleStudio.slides')}</h2>
                    <p>{t('articleStudio.slidesHint')}</p>
                </div>
                <button type="button" disabled={!!saving} onClick={() => dialog.current?.close()}>
                    {t('articleStudio.closeSlides')}
                </button>
            </header>
            <canvas ref={preview} width={current.width} height={current.height} role="img"
                aria-label={t('articleStudio.slidePreview', { page: index + 1, total: slides.length })} />
            <nav className="article-slide-export__nav" aria-label={t('articleStudio.slideNavigation')}>
                <button type="button" onClick={() => setIndex(index - 1)} disabled={!index || !!saving}>
                    {t('articleStudio.previousSlide')}
                </button>
                <output aria-live="polite">{index + 1} / {slides.length}</output>
                <button type="button" onClick={() => setIndex(index + 1)} disabled={index + 1 === slides.length || !!saving}>
                    {t('articleStudio.nextSlide')}
                </button>
            </nav>
            <div className="article-slide-export__downloads">
                <button type="button" disabled={!!saving} onClick={() => void download('png')}>
                    {t(saving === 'png' ? 'articleStudio.preparingDownload' : 'articleStudio.exportPng')}
                </button>
                <button type="button" disabled={!!saving} onClick={() => void download('pdf')}>
                    {t(saving === 'pdf' ? 'articleStudio.preparingDownload' : 'articleStudio.exportPdf')}
                </button>
            </div>
            {failed && <p role="alert">{t('articleStudio.slideDownloadError')}</p>}
        </dialog>
    )
}
