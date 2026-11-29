import { useTranslation } from 'react-i18next'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import type { DimensionOption, TransportTypeOption } from '@/views/useTransportPlanner.ts'
import './TransportOptionsModal.css'

export interface TransportOptionsModalProps {
    dimensionOptions?: DimensionOption[]
    transportTypes?: TransportTypeOption[]
    bannedDims?: string[]
    bannedTypes?: string[]
    show?: boolean
    onClose: () => void
    onPreset: (preset: string) => void
    onToggleDimension: (dimId: string) => void
    onToggleTransport: (typeId: number) => void
}

export function TransportOptionsModal({
    dimensionOptions = [],
    transportTypes = [],
    bannedDims = [],
    bannedTypes = [],
    show = false,
    onClose,
    onPreset,
    onToggleDimension,
    onToggleTransport,
}: TransportOptionsModalProps) {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()

    if (!show) return null

    function displayTransportTypes(types: string[]): string {
        return types
            .map(type => {
                const item = transportTypes.find(candidate => candidate.int_name === type)
                return item?.nameKey ? t(item.nameKey) : item?.name || ''
            })
            .filter(Boolean)
            .join(', ')
    }

    function displayDimensions(dimensions: string[]): string {
        return dimensions
            .map(dimension => {
                const item = dimensionOptions.find(candidate => candidate.id === dimension)
                return item?.nameKey ? t(item.nameKey) : item?.name || ''
            })
            .filter(Boolean)
            .join(', ')
    }

    return (
        <div
            className="options-popup-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="transport-options-modal-title"
            onClick={event => {
                if ((event.target as HTMLElement).classList.contains('options-popup-overlay')) {
                    onClose()
                }
            }}
        >
            <div className="options-popup">
                <div className="popup-header">
                    <h2 id="transport-options-modal-title">{t('mapPage.optionsTitle')}</h2>
                    <button
                        type="button"
                        className="close-button"
                        aria-label={t('mapPage.close')}
                        onClick={onClose}
                    >
                        {isModernUi && <md-ripple />}
                        {isModernUi ? (
                            <span className="material-symbols-rounded" aria-hidden="true">
                                close
                            </span>
                        ) : (
                            <span aria-hidden="true">&times;</span>
                        )}
                    </button>
                </div>

                <div className="popup-content">
                    <div className="options-section">
                        <h3>{t('mapPage.presets')}</h3>
                        <div className="preset-buttons">
                            <button
                                type="button"
                                className="preset-button"
                                onClick={() => onPreset('all')}
                            >
                                {isModernUi && <md-ripple />}
                                {t('mapPage.allPresets')}
                            </button>
                            <button
                                type="button"
                                className="preset-button"
                                onClick={() => onPreset('rail')}
                            >
                                {isModernUi && <md-ripple />}
                                {t('mapPage.railPreset')}
                            </button>
                            <button
                                type="button"
                                className="preset-button"
                                onClick={() => onPreset('overworld')}
                            >
                                {isModernUi && <md-ripple />}
                                {t('mapPage.overworldPreset')}
                            </button>
                        </div>
                    </div>

                    <div className="options-section">
                        <h3>{t('mapPage.enabledTypes')}</h3>
                        <div className="transport-checkboxes">
                            {transportTypes.map(type => (
                                <div key={type.id} className="checkbox-item">
                                    <label className="checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={!type.disabled}
                                            className="checkbox-input"
                                            onChange={() => onToggleTransport(type.id)}
                                        />
                                        <span className="checkbox-custom" />
                                        <span className="checkbox-text">
                                            {type.nameKey ? t(type.nameKey) : type.name}
                                        </span>
                                    </label>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="options-section">
                        <h3>{t('transportPage.enabledDimensions')}</h3>
                        <div className="dimension-checkboxes">
                            {dimensionOptions.map(dim => (
                                <div key={dim.id} className="checkbox-item">
                                    <label className="checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={!dim.disabled}
                                            className="checkbox-input"
                                            onChange={() => onToggleDimension(dim.id)}
                                        />
                                        <span className="checkbox-custom" />
                                        <span className="checkbox-text">
                                            {dim.nameKey ? t(dim.nameKey) : dim.name}
                                        </span>
                                    </label>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="current-settings">
                        {bannedTypes.length > 0 && (
                            <p>
                                {t('mapPage.disabledTypes', {
                                    types: displayTransportTypes(bannedTypes),
                                })}
                            </p>
                        )}
                        {bannedDims.length > 0 && (
                            <p>
                                {t('mapPage.disabledDimensions', {
                                    dimensions: displayDimensions(bannedDims),
                                })}
                            </p>
                        )}
                        {bannedTypes.length === 0 && bannedDims.length === 0 && (
                            <p>{t('mapPage.noDisabled')}</p>
                        )}
                    </div>
                </div>

                <div className="popup-footer">
                    <button type="button" className="apply-button" onClick={onClose}>
                        {isModernUi && <md-ripple />}
                        {t('mapPage.applyOptions')}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default TransportOptionsModal
