import type { CSSProperties } from 'react'
import { SwitchTransition, Transition } from '@/components/ui/Transition.tsx'
import UiButton from '@/components/ui/UiButton.tsx'
import UiPageHeader from '@/components/ui/UiPageHeader.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import InteractiveTransportMap from '@/components/transport/InteractiveTransportMap.tsx'
import TaFeatureNotice from '@/components/account/TaFeatureNotice.tsx'
import { useTransportPlanner } from '@/views/useTransportPlanner.ts'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import '@/views/TransportView.styles-1.css'
import '@/views/TransportView.styles-2.css'
import '@/views/TransportView.styles-3.css'

export function TransportPage() {
    const { isModernUi } = useUiPreferences()
    const {
        t,
        locale,
        stations,
        startInput,
        setStartInput,
        endInput,
        setEndInput,
        startStationId,
        endStationId,
        showStartSuggestions,
        setShowStartSuggestions,
        showEndSuggestions,
        setShowEndSuggestions,
        isLoading,
        routeResult,
        showOptions,
        setShowOptions,
        showMapPreview,
        transportTypes,
        dimensionOptions,
        filteredStartStations,
        filteredEndStations,
        selectStartStation,
        selectEndStation,
        searchRoute,
        handleStartFocus,
        handleEndFocus,
        showMap,
        closeMap,
        setMapStartStation,
        setMapEndStation,
        toggleTransportType,
        toggleDimension,
        applyPreset,
        getBannedTypes,
        getBannedDims,
        searchButtonLabel,
        getStationName,
        normalizeColor,
        closeOptions,
        closeOnOutsideClick,
    } = useTransportPlanner()

    const resultStage: string = isLoading
        ? 'loading'
        : routeResult?.taRestricted
          ? 'ta-restricted'
          : routeResult
            ? 'result'
            : 'placeholder'

    return (
        <div className="transport-page">
            <UiPageHeader
                className="title"
                title={t('transportPage.title')}
                subtitle={t('transportPage.description')}
                divider={false}
            />

            <div className="container">
                <div className="query">
                    <div className="input-group">
                        <label htmlFor="start">{t('transportPage.start')}</label>
                        <div className="input-with-suggestions start-input-container">
                            <input
                                type="text"
                                id="start"
                                value={startInput}
                                onFocus={handleStartFocus}
                                onChange={(event) => {
                                    setStartInput(event.target.value)
                                    setShowStartSuggestions(true)
                                }}
                                placeholder={t('transportPage.stationPlaceholder')}
                                className="station-input"
                                autoComplete="off"
                            />
                            <Transition
                                name="suggestions"
                                show={showStartSuggestions && filteredStartStations.length > 0}
                            >
                                <div
                                    className="suggestions"
                                    role="listbox"
                                    aria-label={t('transportPage.start')}
                                >
                                    {filteredStartStations.map((station) => (
                                        <button
                                            key={station.id}
                                            type="button"
                                            role="option"
                                            aria-selected={
                                                String(startStationId) === String(station.id)
                                            }
                                            onClick={() => selectStartStation(station, locale)}
                                            className="suggestion-item"
                                        >
                                            <span className="station-name">
                                                {locale === 'en' ? station.name_en : station.name}
                                            </span>
                                            <span className="station-name-en">
                                                {locale === 'en' ? station.name : station.name_en}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </Transition>
                        </div>
                    </div>

                    <div className="input-group">
                        <label htmlFor="end">{t('transportPage.end')}</label>
                        <div className="input-with-suggestions end-input-container">
                            <input
                                type="text"
                                id="end"
                                value={endInput}
                                onFocus={handleEndFocus}
                                onChange={(event) => {
                                    setEndInput(event.target.value)
                                    setShowEndSuggestions(true)
                                }}
                                placeholder={t('transportPage.stationPlaceholder')}
                                className="station-input"
                                autoComplete="off"
                            />
                            <Transition
                                name="suggestions"
                                show={showEndSuggestions && filteredEndStations.length > 0}
                            >
                                <div
                                    className="suggestions"
                                    role="listbox"
                                    aria-label={t('transportPage.end')}
                                >
                                    {filteredEndStations.map((station) => (
                                        <button
                                            key={station.id}
                                            type="button"
                                            role="option"
                                            aria-selected={
                                                String(endStationId) === String(station.id)
                                            }
                                            onClick={() => selectEndStation(station, locale)}
                                            className="suggestion-item"
                                        >
                                            <span className="station-name">
                                                {locale === 'en' ? station.name_en : station.name}
                                            </span>
                                            <span className="station-name-en">
                                                {locale === 'en' ? station.name : station.name_en}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </Transition>
                        </div>
                    </div>

                    <div className="button-group">
                        <UiButton
                            variant="filled"
                            size="lg"
                            icon="search"
                            loading={isLoading}
                            disabled={isLoading || !startStationId || !endStationId}
                            className={`search-button${isLoading ? ' loading' : ''}`}
                            onClick={() => void searchRoute()}
                        >
                            {searchButtonLabel}
                        </UiButton>
                        <UiButton
                            variant="tonal"
                            size="lg"
                            icon="tune"
                            disabled={isLoading}
                            className="options-button"
                            onClick={() => setShowOptions(true)}
                        >
                            {t('transportPage.advanced')}
                        </UiButton>
                    </div>

                    <button
                        type="button"
                        className="transport-map-button"
                        aria-label={t('transportPage.mapButton')}
                        onClick={showMap}
                    >
                        {isModernUi && <md-ripple />}
                        <span className="map-entry-copy">
                            <strong>{t('transportPage.openMap')}</strong>
                            <small>{t('transportPage.mapDescription')}</small>
                        </span>
                        {isModernUi ? (
                            <span className="material-symbols-rounded" aria-hidden="true">
                                map
                            </span>
                        ) : (
                            <span className="map-entry-art" aria-hidden="true">
                                <i />
                                <i />
                                <i />
                            </span>
                        )}
                    </button>
                </div>

                <div className={`result${isLoading ? ' is-loading' : ''}`}>
                    <SwitchTransition name="result-swap" itemKey={resultStage}>
                        {isLoading ? (
                            <div className="loading-state" aria-live="polite" aria-busy="true">
                                <div className="loading-copy">
                                    {isModernUi ? (
                                        <md-circular-progress indeterminate />
                                    ) : (
                                        <span className="loading-spinner" aria-hidden="true" />
                                    )}
                                    <h3>{t('transportPage.planning')}</h3>
                                    <p>{t('transportPage.planningDescription')}</p>
                                </div>

                                <div className="loading-skeleton" aria-hidden="true">
                                    {[1, 2, 3, 4].map((item) => (
                                        <div key={item} className="skeleton-row">
                                            <span
                                                className="skeleton-bar"
                                                style={
                                                    {
                                                        '--skeleton-width':
                                                            item % 2 === 0 ? '62%' : '84%',
                                                    } as CSSProperties
                                                }
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : routeResult?.taRestricted ? (
                            <div className="route-result-content">
                                <TaFeatureNotice
                                    title={t('transportPage.taRestrictedTitle')}
                                    message={routeResult.message || ''}
                                    actionLabel={t('transportPage.goAccountCenter')}
                                    actionRoute="/account"
                                />
                            </div>
                        ) : routeResult ? (
                            <div className="route-result-content">
                                <h2>{t('mapPage.searchResult')}</h2>
                                {routeResult.message && <p>{routeResult.message}</p>}
                                {routeResult.error && (
                                    <UiStatePanel
                                        state="error"
                                        compact
                                        className="error"
                                        message={routeResult.error}
                                    />
                                )}
                                {routeResult.data?.segments &&
                                    routeResult.data.segments.length > 0 && (
                                        <div className="result-main route-timeline">
                                            {routeResult.data.segments.map((segment, seg) => (
                                                <div
                                                    key={`${segment.lineName}-${seg}`}
                                                    className="route-segment"
                                                    style={
                                                        {
                                                            '--segment-color': normalizeColor(
                                                                segment.color
                                                            ),
                                                            '--segment-index': Math.min(seg, 6),
                                                        } as CSSProperties
                                                    }
                                                >
                                                    {seg === 0 &&
                                                        segment.stationIds[0] !== undefined && (
                                                            <div className="timeline-row node-row">
                                                                <div
                                                                    className="timeline-node"
                                                                    aria-hidden="true"
                                                                />
                                                                <span className="node_stations">
                                                                    {getStationName(
                                                                        segment.stationIds[0],
                                                                        locale
                                                                    )}
                                                                </span>
                                                            </div>
                                                        )}
                                                    <div className="timeline-row line-row">
                                                        <div
                                                            className="timeline-line"
                                                            aria-hidden="true"
                                                        />
                                                        <h3 className="line_name">
                                                            {locale === 'en'
                                                                ? segment.name_en ||
                                                                  segment.lineName
                                                                : segment.lineName ||
                                                                  segment.name_en}
                                                        </h3>
                                                    </div>
                                                    {segment.stationIds.map((stationId, seq) => (
                                                        <div
                                                            key={`${segment.lineName}-${stationId}-${seq}`}
                                                            className="route-station-step"
                                                            style={
                                                                {
                                                                    '--station-index': Math.min(
                                                                        seq,
                                                                        12
                                                                    ),
                                                                } as CSSProperties
                                                            }
                                                        >
                                                            {seq ===
                                                            segment.stationIds.length - 1 ? (
                                                                <div className="timeline-row node-row">
                                                                    <div
                                                                        className="timeline-node"
                                                                        aria-hidden="true"
                                                                    />
                                                                    <span className="node_stations">
                                                                        {getStationName(
                                                                            stationId,
                                                                            locale
                                                                        )}
                                                                    </span>
                                                                </div>
                                                            ) : seq !== 0 ? (
                                                                <div className="timeline-row station-row">
                                                                    <div
                                                                        className="timeline-line"
                                                                        aria-hidden="true"
                                                                    />
                                                                    <span className="small_stations">
                                                                        {getStationName(
                                                                            stationId,
                                                                            locale
                                                                        )}
                                                                    </span>
                                                                </div>
                                                            ) : null}
                                                        </div>
                                                    ))}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                            </div>
                        ) : (
                            <UiStatePanel
                                state="empty"
                                icon="route"
                                className="placeholder"
                                title={t('mapPage.resultPlaceholder')}
                                message={t('mapPage.resultHint')}
                            />
                        )}
                    </SwitchTransition>
                </div>
            </div>

            <Transition name="options-modal" show={showOptions}>
                <div
                    className="options-popup-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="options-popup-title"
                    onClick={closeOnOutsideClick}
                >
                    <div className="options-popup">
                        <div className="popup-header">
                            <h2 id="options-popup-title">{t('mapPage.optionsTitle')}</h2>
                            <button
                                type="button"
                                className="close-button"
                                aria-label={t('mapPage.close')}
                                onClick={closeOptions}
                            >
                                &times;
                            </button>
                        </div>

                        <div className="popup-content">
                            <div className="options-section">
                                <h3>{t('mapPage.presets')}</h3>
                                <div className="preset-buttons">
                                    <UiButton
                                        variant="tonal"
                                        size="sm"
                                        className="preset-button"
                                        onClick={() => applyPreset('all')}
                                    >
                                        {t('mapPage.allPresets')}
                                    </UiButton>
                                    <UiButton
                                        variant="tonal"
                                        size="sm"
                                        className="preset-button"
                                        onClick={() => applyPreset('rail')}
                                    >
                                        {t('mapPage.railPreset')}
                                    </UiButton>
                                    <UiButton
                                        variant="tonal"
                                        size="sm"
                                        className="preset-button"
                                        onClick={() => applyPreset('overworld')}
                                    >
                                        {t('mapPage.overworldPreset')}
                                    </UiButton>
                                </div>
                            </div>

                            <div className="options-section">
                                <h3>{t('mapPage.enabledTypes')}</h3>
                                <div className="transport-checkboxes">
                                    {transportTypes.map((type) => (
                                        <div key={type.id} className="checkbox-item">
                                            <label className="checkbox-label">
                                                <input
                                                    type="checkbox"
                                                    checked={!type.disabled}
                                                    onChange={() => toggleTransportType(type.id)}
                                                    className="checkbox-input"
                                                />
                                                <span className="checkbox-custom" />
                                                <span className="checkbox-text">
                                                    {t(type.nameKey)}
                                                </span>
                                            </label>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="options-section">
                                <h3>{t('transportPage.enabledDimensions')}</h3>
                                <div className="dimension-checkboxes">
                                    {dimensionOptions.map((dim) => (
                                        <div key={dim.id} className="checkbox-item">
                                            <label className="checkbox-label">
                                                <input
                                                    type="checkbox"
                                                    checked={!dim.disabled}
                                                    onChange={() => toggleDimension(dim.id)}
                                                    className="checkbox-input"
                                                />
                                                <span className="checkbox-custom" />
                                                <span className="checkbox-text">
                                                    {t(dim.nameKey)}
                                                </span>
                                            </label>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="current-settings">
                                {getBannedTypes.length > 0 && (
                                    <p>
                                        {t('mapPage.disabledTypes', {
                                            types: getBannedTypes
                                                .map((type) => {
                                                    const match = transportTypes.find(
                                                        (tt) => tt.int_name === type
                                                    )
                                                    return match ? t(match.nameKey) : ''
                                                })
                                                .filter(Boolean)
                                                .join(', '),
                                        })}
                                    </p>
                                )}
                                {getBannedDims.length > 0 && (
                                    <p>
                                        {t('mapPage.disabledDimensions', {
                                            dimensions: getBannedDims
                                                .map((dimension) => {
                                                    const match = dimensionOptions.find(
                                                        (dd) => dd.id === dimension
                                                    )
                                                    return match ? t(match.nameKey) : ''
                                                })
                                                .filter(Boolean)
                                                .join(', '),
                                        })}
                                    </p>
                                )}
                                {getBannedTypes.length === 0 && getBannedDims.length === 0 && (
                                    <p>{t('mapPage.noDisabled')}</p>
                                )}
                            </div>
                        </div>

                        <div className="popup-footer">
                            <UiButton
                                variant="filled"
                                size="md"
                                className="apply-button"
                                onClick={closeOptions}
                            >
                                {t('mapPage.applyOptions')}
                            </UiButton>
                        </div>
                    </div>
                </div>
            </Transition>

            <Transition name="map-preview" show={showMapPreview}>
                <div
                    className="map-preview-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="map-preview-title"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) closeMap()
                    }}
                >
                    <div className="map-preview-shell">
                        <header className="map-preview-header">
                            <div>
                                <span>{t('mapPage.network')}</span>
                                <h2 id="map-preview-title">{t('mapPage.mapTitle')}</h2>
                            </div>
                            <button
                                type="button"
                                className="map-close-button"
                                aria-label={t('mapPage.closeMap')}
                                title={t('mapPage.closeMap')}
                                onClick={closeMap}
                            >
                                &times;
                            </button>
                        </header>
                        <div className="map-preview-viewport">
                            <InteractiveTransportMap
                                stations={stations}
                                routeStationIds={routeResult?.data?.stationIds || []}
                                routeSegments={routeResult?.data?.segments || []}
                                startStationId={startStationId}
                                endStationId={endStationId}
                                routeLoading={isLoading}
                                routeMessage={routeResult?.message || routeResult?.error || ''}
                                onSetStart={(station) => void setMapStartStation(station)}
                                onSetEnd={(station) => void setMapEndStation(station)}
                            />
                        </div>
                    </div>
                </div>
            </Transition>
        </div>
    )
}

export default TransportPage
