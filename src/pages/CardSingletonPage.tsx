import { useCallback, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import html2canvas from 'html2canvas'
import ArtCardForQueryUsage from '@/components/ArtCardForQueryUsage.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import './CardSingletonPage.css'

export function CardSingletonPage() {
    const params = useParams<{ username?: string }>()
    const { t } = useTranslation()
    const username = params.username || 'glowingstone124'
    const [cardImage, setCardImage] = useState<string | null>(null)
    const renderedForRef = useRef<string>('')
    const hiddenWrapperHostRef = useRef<HTMLDivElement | null>(null)

    const generateImage = useCallback(() => {
        if (renderedForRef.current === username) return
        const el = (hiddenWrapperHostRef.current?.querySelector('.wrapper') ||
            document.querySelector('.wrapper')) as HTMLElement | null
        if (!el) return

        renderedForRef.current = username
        void html2canvas(el, { useCORS: true, backgroundColor: null }).then(canvas => {
            const dataUrl = canvas.toDataURL('image/png')
            setCardImage(dataUrl)
            const a = document.createElement('a')
            a.href = dataUrl
            a.download = 'card.png'
            a.click()
        })
    }, [username])

    return (
        <div className="card-page">
            <div ref={hiddenWrapperHostRef} style={{ position: 'absolute', left: '-9999px', top: '-9999px' }}>
                <ArtCardForQueryUsage username={username} scale={1} onReady={generateImage} />
            </div>

            {cardImage ? (
                <div className="card-preview">
                    <img src={cardImage} alt={t('avatarPage.cardAlt', { name: username })} />
                </div>
            ) : (
                <UiStatePanel
                    state="loading"
                    className="card-loading"
                    message={t('avatarPage.generatingCard', { name: username })}
                />
            )}
        </div>
    )
}

export default CardSingletonPage
