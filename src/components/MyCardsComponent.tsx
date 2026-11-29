import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import { getSpecialImage, groupCardsBySpecial, rarityMap } from '@/utils/cards.ts'
import { syncAppliedPlayerCard } from '@/composables/usePlayerCardTheme.ts'
import '@/assets/browseCards.css'
import '@/assets/cardCatalog.css'
import './MyCardsComponent.css'

export interface ObtainedCardItem {
    id: number
    name: string
    special: string
    rarity: number
    file_url: string
}

export function MyCardsComponent() {
    const { t } = useTranslation()
    const [cards, setCards] = useState<ObtainedCardItem[]>([])
    const [loading, setLoading] = useState<boolean>(true)
    const [applyingId, setApplyingId] = useState<number | null>(null)

    useEffect(() => {
        let cancelled = false

        async function loadObtainedCards() {
            try {
                const token = localStorage.getItem('token') || ''
                const response = await axios.get<Array<{ cardId: number }>>(
                    'https://api.qoriginal.vip/qo/authorization/cards/obtained',
                    {
                        headers: { token },
                    }
                )
                const rawObtained = Array.isArray(response.data) ? response.data : []
                const infoResponses = await Promise.all(
                    rawObtained.map(item =>
                        axios.get<ObtainedCardItem>(
                            `https://api.qoriginal.vip/qo/authorization/cards/info?id=${item.cardId}`,
                            { headers: { token } }
                        )
                    )
                )
                if (!cancelled) {
                    setCards(infoResponses.map(res => res.data))
                }
            } catch (error) {
                console.error('Failed to load obtained cards:', error)
            } finally {
                if (!cancelled) {
                    setLoading(false)
                }
            }
        }

        void loadObtainedCards()
        return () => {
            cancelled = true
        }
    }, [])

    const groupedCards = useMemo<Record<string, ObtainedCardItem[]>>(
        () => groupCardsBySpecial(cards) as Record<string, ObtainedCardItem[]>,
        [cards]
    )

    async function applyCard(card: ObtainedCardItem): Promise<void> {
        if (applyingId !== null) return
        setApplyingId(card.id)
        try {
            await axios.post(
                'https://api.qoriginal.vip/qo/authorization/account/card/custom',
                { cardId: card.id },
                {
                    headers: {
                        token: localStorage.getItem('token') || '',
                    },
                }
            )
            await syncAppliedPlayerCard(card)
            window.location.reload()
        } catch (error) {
            console.error('Failed to apply player card:', error)
            setApplyingId(null)
        }
    }

    if (loading) {
        return (
            <div className="card-loading" role="status" aria-label={t('cardsPage.loadingAria')}>
                {[1, 2, 3, 4, 5, 6].map(index => (
                    <span key={index} className="card-loading-item" />
                ))}
            </div>
        )
    }

    return (
        <div className="gallery">
            {Object.entries(groupedCards).map(([special, group]) => {
                const specialImage = getSpecialImage(special)
                return (
                    <div key={special} className="card-group">
                        <div className="card-group-heading">
                            {specialImage ? (
                                <img
                                    src={specialImage}
                                    alt={special}
                                    style={{ height: '80px', verticalAlign: 'middle' }}
                                />
                            ) : (
                                <h4 className="group-title">{special}</h4>
                            )}
                        </div>
                        <div className="card-list">
                            {group.map(card => {
                                const rarityEntry = (
                                    rarityMap as Record<number, { style?: string } | undefined>
                                )[card.rarity]
                                const rarityStyle = rarityEntry?.style || 'unknownRarity'
                                return (
                                    <div key={card.id} className="card">
                                        <img src={card.file_url} alt={card.name} />
                                        <div className="name-bar">
                                            <p className="card-name">{card.name}</p>
                                        </div>
                                        <div className="overlay">
                                            <p>{card.special}</p>
                                            <span className={`rarity ${rarityEntry?.style || ''}`}>
                                                <p>{t(`cardsPage.${rarityStyle}`)}</p>
                                            </span>
                                            <UiButton
                                                type="button"
                                                size="sm"
                                                variant="filled"
                                                className="apply"
                                                loading={applyingId === card.id}
                                                disabled={applyingId !== null}
                                                onClick={() => void applyCard(card)}
                                            >
                                                {t('cardsPage.apply')}
                                            </UiButton>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                )
            })}
        </div>
    )
}

export default MyCardsComponent
