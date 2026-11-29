import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { useTranslation } from 'react-i18next'
import { getSpecialImage, groupCardsBySpecial, rarityMap } from '@/utils/cards.ts'
import { readCardCatalogCache, writeCardCatalogCache } from '@/utils/cardCatalogCache.js'
import '@/assets/browseCards.css'
import '@/assets/cardCatalog.css'

export interface CatalogCard {
    id: number
    name: string
    special: string
    rarity: number | string
    file_url: string
}

const CORRESPOND_TEXT: Record<string, number> = {
    COMMON: 1,
    UNCOMMON: 2,
    RARE: 3,
    LIMITED: 4,
}

function normalizeCards(result: CatalogCard[]): Array<CatalogCard & { rarity: number }> {
    if (!Array.isArray(result)) return []
    return result.map(card => ({
        ...card,
        rarity:
            typeof card.rarity === 'string'
                ? CORRESPOND_TEXT[card.rarity] || Number(card.rarity) || 1
                : Number(card.rarity || 1),
    }))
}

export function AllCardsComponent() {
    const { t } = useTranslation()
    const [cards, setCards] = useState<Array<CatalogCard & { rarity: number }>>(() => {
        const cachedCards = readCardCatalogCache() as CatalogCard[] | null
        return cachedCards && cachedCards.length > 0 ? normalizeCards(cachedCards) : []
    })
    const [loading, setLoading] = useState<boolean>(() => {
        const cachedCards = readCardCatalogCache() as CatalogCard[] | null
        return !(cachedCards && cachedCards.length > 0)
    })
    const [visibleImageIds, setVisibleImageIds] = useState<Set<string>>(() => new Set())
    const rootRef = useRef<HTMLDivElement | null>(null)

    useEffect(() => {
        let cancelled = false

        async function loadAllCards() {
            try {
                const response = await axios.get<CatalogCard[]>(
                    'https://api.qoriginal.vip/qo/authorization/cards/all'
                )
                const normalized = normalizeCards(response.data)
                writeCardCatalogCache(normalized)
                if (!cancelled) {
                    setCards(normalized)
                }
            } catch (error) {
                console.error('Failed to fetch card catalog:', error)
            } finally {
                if (!cancelled) {
                    setLoading(false)
                }
            }
        }

        void loadAllCards()
        return () => {
            cancelled = true
        }
    }, [])

    useEffect(() => {
        if (loading || !cards.length) return
        const root = rootRef.current
        if (!root) return
        const cardElements = root.querySelectorAll<HTMLElement>('[data-card-id]')

        if (!('IntersectionObserver' in window)) {
            setVisibleImageIds(
                new Set(Array.from(cardElements).map(el => el.dataset.cardId || '').filter(Boolean))
            )
            return
        }

        const observer = new IntersectionObserver(
            entries => {
                const discovered: string[] = []
                for (const entry of entries) {
                    if (!entry.isIntersecting) continue
                    const cardId = (entry.target as HTMLElement).dataset.cardId
                    if (cardId) discovered.push(cardId)
                    observer.unobserve(entry.target)
                }
                if (discovered.length > 0) {
                    setVisibleImageIds(prev => {
                        const next = new Set(prev)
                        for (const id of discovered) next.add(id)
                        return next
                    })
                }
            },
            { rootMargin: '420px 0px', threshold: 0.01 }
        )

        cardElements.forEach(el => observer.observe(el))
        return () => observer.disconnect()
    }, [loading, cards])

    const groupedCards = useMemo<Record<string, Array<CatalogCard & { rarity: number }>>>(
        () => groupCardsBySpecial(cards) as Record<string, Array<CatalogCard & { rarity: number }>>,
        [cards]
    )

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
        <div ref={rootRef} className="gallery all-cards-catalog">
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
                                const isVisible = visibleImageIds.has(String(card.id))
                                return (
                                    <div key={card.id} className="card" data-card-id={card.id}>
                                        {isVisible ? (
                                            <img
                                                src={card.file_url}
                                                alt={card.name}
                                                loading="lazy"
                                                decoding="async"
                                            />
                                        ) : (
                                            <div className="card-image-placeholder" aria-hidden="true">
                                                #{card.id}
                                            </div>
                                        )}
                                        <div className="name-bar">
                                            <p className="card-name">{card.name}</p>
                                        </div>
                                        <div className="overlay">
                                            <p>{card.special}</p>
                                            <span className={`rarity ${rarityEntry?.style || ''}`}>
                                                <p>{t(`cardsPage.${rarityStyle}`)}</p>
                                            </span>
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

export default AllCardsComponent
