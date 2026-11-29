import { useMemo, type CSSProperties, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useUiPreferences, type TransitionOrigin } from '@/composables/useUiPreferences.ts'
import { usePlayerCardTheme } from '@/composables/usePlayerCardTheme.ts'
import {
    M3_SEED_COLOR,
    getContrastingIndicatorHex,
    normalizeHexColor,
} from '@/utils/m3Theme.js'
import './HomeCardThemeBar.css'

function extractClickOrigin(event: MouseEvent<HTMLElement>): TransitionOrigin | null {
    const el = event.currentTarget
    if (!el || typeof el.getBoundingClientRect !== 'function') return null
    const rect = el.getBoundingClientRect()
    return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
    }
}

export function HomeCardThemeBar() {
    const { t } = useTranslation()
    const { homeCardThemeEnabled, isModernUi, setHomeCardThemeEnabled } = useUiPreferences()
    const { playerCardTheme, selectPlayerCardSwatch } = usePlayerCardTheme()

    const activeHex = useMemo<string>(() => {
        const current =
            playerCardTheme?.selectedHex || playerCardTheme?.swatches?.[0] || M3_SEED_COLOR
        return normalizeHexColor(current, M3_SEED_COLOR)
    }, [playerCardTheme])

    if (!isModernUi || !playerCardTheme?.fileUrl) {
        return null
    }

    function onPickSwatch(hex: string, event: MouseEvent<HTMLButtonElement>): void {
        selectPlayerCardSwatch(hex, {
            animate: true,
            origin: extractClickOrigin(event),
        })
    }

    function onToggleCardTheme(event: MouseEvent<HTMLButtonElement>): void {
        setHomeCardThemeEnabled(!homeCardThemeEnabled, {
            animate: true,
            origin: extractClickOrigin(event),
        })
    }

    return (
        <div className="card-theme-bar" data-testid="home-card-theme-bar">
            <Link
                to="/account?tab=cards"
                className="card-theme-source"
                title={t('homePage.card_theme_manage')}
            >
                <md-ripple />
                <img
                    src={playerCardTheme.fileUrl}
                    alt={playerCardTheme.cardName}
                    className="card-theme-thumb"
                    loading="eager"
                    decoding="async"
                />
                <span className="card-theme-name">{playerCardTheme.cardName}</span>
                <span className="material-symbols-rounded card-theme-link-icon" aria-hidden="true">
                    tune
                </span>
            </Link>

            {playerCardTheme.swatches?.length ? (
                <div
                    className="card-theme-swatches"
                    role="radiogroup"
                    aria-label={t('homePage.card_theme_swatches')}
                >
                    {playerCardTheme.swatches.map((hex, index) => {
                        const isSelected = homeCardThemeEnabled && activeHex === hex
                        const swatchStyle = {
                            '--swatch-color': hex,
                            '--swatch-check': getContrastingIndicatorHex(hex),
                        } as CSSProperties

                        return (
                            <button
                                key={hex}
                                type="button"
                                role="radio"
                                className={`card-theme-swatch${isSelected ? ' is-selected' : ''}`}
                                aria-checked={isSelected}
                                aria-label={t('homePage.card_theme_swatch_option', {
                                    index: index + 1,
                                    hex,
                                })}
                                title={hex}
                                style={swatchStyle}
                                onClick={event => onPickSwatch(hex, event)}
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
                </div>
            ) : null}

            <button
                type="button"
                className="card-theme-toggle"
                aria-pressed={homeCardThemeEnabled}
                onClick={onToggleCardTheme}
            >
                <md-ripple />
                <span className="material-symbols-rounded" aria-hidden="true">
                    {homeCardThemeEnabled ? 'restart_alt' : 'palette'}
                </span>
                <span>
                    {homeCardThemeEnabled
                        ? t('homePage.card_theme_active')
                        : t('homePage.card_theme_use_card')}
                </span>
            </button>
        </div>
    )
}

export default HomeCardThemeBar
