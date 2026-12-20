import { useEffect, useMemo, useState, type CSSProperties, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import ArtCard from '@/components/ArtCard.tsx'
import AllCardsComponent from '@/components/AllCardsComponent.tsx'
import MyCardsComponent, { type ObtainedCardItem } from '@/components/MyCardsComponent.tsx'
import ChangeAvatarComponent from '@/components/ChangeAvatarComponent.tsx'
import UiButton from '@/components/ui/UiButton.tsx'
import UiSwitch from '@/components/ui/UiSwitch.tsx'
import UiTabs from '@/components/ui/UiTabs.tsx'
import { useUiPreferences, type TransitionOrigin } from '@/composables/useUiPreferences.ts'
import {
    refreshPlayerCardTheme,
    selectPlayerCardSwatch,
    usePlayerCardTheme,
} from '@/composables/usePlayerCardTheme.ts'
import {
    M3_SEED_COLOR,
    getContrastingIndicatorHex,
    normalizeHexColor,
} from '@/utils/m3Theme.js'
import './PlayerCardsListComponent.css'

export function PlayerCardsListComponent() {
    const { t } = useTranslation()
    const [selectedIndex, setSelectedIndex] = useState<0 | 1>(0)
    const [selectModule, setSelectModule] = useState<0 | 1>(0)
    const [appliedCard, setAppliedCard] = useState<ObtainedCardItem>()
    const [savedAvatarUrl, setSavedAvatarUrl] = useState<string>()

    const { homeCardThemeEnabled, isModernUi, setHomeCardThemeEnabled } = useUiPreferences()
    const { playerCardTheme } = usePlayerCardTheme()

    const [viewportWidth, setViewportWidth] = useState<number>(() =>
        typeof window === 'undefined' ? 1200 : window.innerWidth
    )
    const [viewportHeight, setViewportHeight] = useState<number>(() =>
        typeof window === 'undefined' ? 900 : window.innerHeight
    )

    const activeCardHex = useMemo<string>(() => {
        const current =
            playerCardTheme?.selectedHex || playerCardTheme?.swatches?.[0] || M3_SEED_COLOR
        return normalizeHexColor(current, M3_SEED_COLOR)
    }, [playerCardTheme])

    const moduleTabs = useMemo(
        () => [
            { key: 0, label: t('cardsPage.card'), icon: 'badge' },
            { key: 1, label: t('cardsPage.avatar'), icon: 'account_circle' },
        ],
        [t]
    )

    const cardFilterTabs = useMemo(
        () => [
            { key: 0, label: t('cardsPage.allCards') },
            { key: 1, label: t('cardsPage.myCards') },
        ],
        [t]
    )

    const previewScale = useMemo<number>(() => {
        if (viewportWidth <= 640) return 0.2
        if (viewportWidth <= 900) return 0.28
        const availableHeight =
            viewportHeight - (isModernUi && playerCardTheme?.swatches?.length ? 485 : 280)
        return Number(Math.min(0.66, Math.max(0.36, availableHeight / 1000)).toFixed(3))
    }, [viewportWidth, viewportHeight, isModernUi, playerCardTheme?.swatches?.length])

    const containerStyle = useMemo<CSSProperties>(
        () => ({ '--card-scale': String(previewScale) }) as CSSProperties,
        [previewScale]
    )

    useEffect(() => {
        function updateViewport(): void {
            setViewportWidth(window.innerWidth)
            setViewportHeight(window.innerHeight)
        }
        updateViewport()
        window.addEventListener('resize', updateViewport)
        void refreshPlayerCardTheme()
        return () => {
            window.removeEventListener('resize', updateViewport)
        }
    }, [])

    function onPickCardSwatch(hex: string, event: MouseEvent<HTMLButtonElement>): void {
        const el = event.currentTarget
        const rect = typeof el?.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null
        const origin: TransitionOrigin | null = rect
            ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
            : null
        selectPlayerCardSwatch(hex, { animate: true, origin })
    }

    return (
        <div className="cards-workspace" style={{ height: '100%' }}>
            <div className="container" style={containerStyle}>
                <section className="left">
                    <div className="preview-panel">
                        <div className="preview-copy">
                            <h2 className="preview-title">{t('cardsPage.previewTitle')}</h2>
                            <p>{t('cardsPage.previewDescription')}</p>
                        </div>
                        <div className="card-stage">
                            <div className="card-viewport">
                                <ArtCard scale={previewScale} appliedCard={appliedCard} savedAvatarUrl={savedAvatarUrl} />
                            </div>
                        </div>
                        {isModernUi && playerCardTheme?.swatches?.length ? (
                            <div
                                className="card-home-theme-box"
                                data-testid="account-card-theme-box"
                            >
                                <div className="card-home-theme-header">
                                    <span className="card-home-theme-title">
                                        {t('cardsPage.homeThemeTitle')}
                                    </span>
                                    <UiSwitch
                                        checked={homeCardThemeEnabled}
                                        ariaLabel={t('cardsPage.homeThemeTitle')}
                                        onChange={checked =>
                                            setHomeCardThemeEnabled(checked, { animate: true })
                                        }
                                    />
                                </div>
                                <div
                                    className="card-home-theme-controls"
                                    role="radiogroup"
                                    aria-label={t('cardsPage.homeThemeSwatches')}
                                >
                                    {playerCardTheme.swatches.map((hex, index) => {
                                        const isSelected =
                                            homeCardThemeEnabled && activeCardHex === hex
                                        return (
                                            <button
                                                key={hex}
                                                type="button"
                                                role="radio"
                                                className={`card-home-swatch${isSelected ? ' is-selected' : ''}`}
                                                aria-checked={isSelected}
                                                aria-label={t('homePage.card_theme_swatch_option', {
                                                    index: index + 1,
                                                    hex,
                                                })}
                                                title={hex}
                                                style={
                                                    {
                                                        '--swatch-color': hex,
                                                        '--swatch-check':
                                                            getContrastingIndicatorHex(hex),
                                                    } as CSSProperties
                                                }
                                                onClick={event => onPickCardSwatch(hex, event)}
                                            >
                                                {isSelected && (
                                                    <span
                                                        className="material-symbols-rounded swatch-check"
                                                        aria-hidden="true"
                                                    >
                                                        check
                                                    </span>
                                                )}
                                            </button>
                                        )
                                    })}
                                    <UiButton
                                        variant="tonal"
                                        size="sm"
                                        to="/"
                                        trailingIcon="arrow_forward"
                                        className="card-home-preview-btn"
                                    >
                                        {t('cardsPage.previewOnHome')}
                                    </UiButton>
                                </div>
                            </div>
                        ) : null}
                    </div>
                </section>

                <section className="right">
                    <header className="workspace-header">
                        <div>
                            <h2 className="workspace-title">{t('cardsPage.personalization')}</h2>
                            <p className="workspace-sub">
                                {t('cardsPage.personalizationDescription')}
                            </p>
                        </div>
                        <UiTabs
                            value={selectModule}
                            items={moduleTabs}
                            variant="segmented"
                            ariaLabel={t('cardsPage.personalization')}
                            className="customizationSelectTabs"
                            onChange={key => setSelectModule(Number(key) === 1 ? 1 : 0)}
                        />
                    </header>

                    <section
                        hidden={selectModule !== 0}
                        className="workspace-section customizationFatherContainer"
                    >
                        <div className="section-topbar">
                            <div className="section-copy">
                                <h3>{t('cardsPage.library')}</h3>
                                <p>{t('cardsPage.libraryDescription')}</p>
                            </div>
                            <UiTabs
                                value={selectedIndex}
                                items={cardFilterTabs}
                                variant="segmented"
                                ariaLabel={t('cardsPage.library')}
                                className="cardFilterTabs"
                                onChange={key => setSelectedIndex(Number(key) === 1 ? 1 : 0)}
                            />
                        </div>
                        <div className="section-body">
                            {selectedIndex === 0 ? (
                                <AllCardsComponent />
                            ) : (
                                <MyCardsComponent onApplied={setAppliedCard} />
                            )}
                        </div>
                    </section>

                    <section hidden={selectModule !== 1} className="workspace-section avatar-panel">
                        <div className="section-topbar">
                            <div className="section-copy">
                                <h3>{t('cardsPage.avatarLibrary')}</h3>
                                <p>{t('cardsPage.avatarDescription')}</p>
                            </div>
                        </div>
                        <div className="avatar-edit">
                            <ChangeAvatarComponent onSaved={setSavedAvatarUrl} />
                        </div>
                    </section>
                </section>
            </div>
        </div>
    )
}

export default PlayerCardsListComponent
