import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Transition } from '@/components/ui/Transition.tsx'
import type { ApiStation } from './transportMapGraph.ts'
import type { RouteSegmentSummary } from './transportMapRoutes.ts'
import { useInteractiveTransportMap } from './useInteractiveTransportMap.ts'
import './InteractiveTransportMap.css'

export interface InteractiveTransportMapProps {
    stations?: ApiStation[]
    routeStationIds?: Array<string | number>
    routeSegments?: RouteSegmentSummary[]
    startStationId?: string | number
    endStationId?: string | number
    routeLoading?: boolean
    routeMessage?: string
    onSetStart: (station: ApiStation) => void
    onSetEnd: (station: ApiStation) => void
}

export function InteractiveTransportMap({
    stations = [],
    routeStationIds = [],
    routeSegments = [],
    startStationId = '',
    endStationId = '',
    routeLoading = false,
    routeMessage = '',
    onSetStart,
    onSetEnd,
}: InteractiveTransportMapProps) {
    const { t } = useTranslation()
    const {
        viewportRef,
        query,
        setQuery,
        selectedStation,
        setSelectedStation,
        scale,
        isInteracting,
        viewBox,
        filteredStations,
        apiStationName,
        hasActiveRoute,
        isActiveStation,
        isActiveEdge,
        stationConnectionsForDisplay,
        visibleStations,
        visibleMiscNodes,
        visibleEdges,
        colorOf,
        badgeWidth,
        chooseStation,
        handleStationKeydown,
        handlePointerDown,
        handlePointerMove,
        handlePointerUp,
        zoomIn,
        zoomOut,
        resetMap,
    } = useInteractiveTransportMap(stations, routeStationIds, routeSegments, t)

    // Keep the last selected station rendered while the panel plays its leave transition.
    const [panelStation, setPanelStation] = useState(selectedStation)
    if (selectedStation && selectedStation !== panelStation) {
        setPanelStation(selectedStation)
    }

    return (
        <div className={`interactive-map${isInteracting ? ' is-interacting' : ''}`}>
            <div className="map-toolbar">
                <label className="map-search">
                    <span className="sr-only">{t('mapPage.mapSearch')}</span>
                    <input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        type="search"
                        placeholder={t('mapPage.mapSearch')}
                        autoComplete="off"
                    />
                    {filteredStations.length > 0 && (
                        <div className="search-results">
                            {filteredStations.map((station) => (
                                <button
                                    key={station.key}
                                    type="button"
                                    onClick={() => chooseStation(station, true)}
                                >
                                    <strong>{station.name}</strong>
                                    <span>{station.nameEn}</span>
                                </button>
                            ))}
                        </div>
                    )}
                </label>

                <div className="zoom-controls" aria-label={t('mapPage.mapZoomControls')}>
                    <button
                        type="button"
                        aria-label={t('mapPage.zoomOut')}
                        title={t('mapPage.zoomOut')}
                        onClick={zoomOut}
                    >
                        −
                    </button>
                    <span>{Math.round(scale * 100)}%</span>
                    <button
                        type="button"
                        aria-label={t('mapPage.zoomIn')}
                        title={t('mapPage.zoomIn')}
                        onClick={zoomIn}
                    >
                        +
                    </button>
                    <button type="button" className="reset-button" onClick={resetMap}>
                        {t('mapPage.resetMap')}
                    </button>
                </div>
            </div>

            {(routeLoading || routeMessage || startStationId || endStationId) && (
                <div className="map-route-status" aria-live="polite">
                    {routeLoading && <span className="status-spinner" />}
                    <div>
                        {routeLoading ? (
                            <strong>{t('mapPage.mapCalculating')}</strong>
                        ) : routeMessage ? (
                            <strong>{routeMessage}</strong>
                        ) : (
                            <strong>
                                {t(startStationId ? 'mapPage.chooseEnd' : 'mapPage.chooseStart')}
                            </strong>
                        )}
                        {!routeLoading && (
                            <small>
                                {t('mapPage.startAndEnd', {
                                    start: apiStationName(startStationId),
                                    end: apiStationName(endStationId),
                                })}
                            </small>
                        )}
                    </div>
                </div>
            )}

            <div
                ref={viewportRef}
                className="map-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
            >
                <svg
                    className="map-stage"
                    viewBox={viewBox}
                    role="img"
                    aria-label={t('mapPage.mapImageAlt')}
                >
                    <g className="map-content">
                        <g className="line-layer">
                            {visibleEdges.map((edge) => (
                                <g
                                    key={edge.key}
                                    className={`route-edge${!isActiveEdge(edge) ? ' is-dimmed' : ''}`}
                                >
                                    <path
                                        d={edge.path}
                                        stroke={edge.color}
                                        strokeWidth={edge.width}
                                        strokeDasharray={edge.dash}
                                        className="map-edge"
                                    />
                                    {edge.inner && (
                                        <path
                                            d={edge.path}
                                            stroke="#fff"
                                            strokeWidth={edge.style === 'bjsubway-dotted' ? 3.4 : 2}
                                            className="map-edge"
                                        />
                                    )}
                                </g>
                            ))}
                        </g>

                        {visibleMiscNodes.map((node) => {
                            const names = (node.payload.names as string[] | undefined) || []
                            const colors = (node.payload.color as string[] | undefined) || []
                            const rotate = Number(node.payload.rotate || 0)
                            const width = badgeWidth(node)
                            return (
                                <g
                                    key={node.key}
                                    transform={`translate(${node.x} ${node.y})`}
                                    className="misc-node"
                                >
                                    {node.type === 'text' ? (
                                        <text
                                            textAnchor={
                                                (node.payload.textAnchor as
                                                    | 'start'
                                                    | 'middle'
                                                    | 'end'
                                                    | 'inherit'
                                                    | undefined) || 'start'
                                            }
                                            dominantBaseline={
                                                (node.payload.dominantBaseline as
                                                    | 'auto'
                                                    | 'central'
                                                    | 'hanging'
                                                    | 'middle'
                                                    | undefined) || 'auto'
                                            }
                                            fill={colorOf(node.payload, '#000')}
                                            fontSize={
                                                node.payload.fontSize as number | string | undefined
                                            }
                                            fontWeight={
                                                node.payload.bold as number | string | undefined
                                            }
                                            fontStyle={node.payload.italic as string | undefined}
                                            transform={`rotate(${rotate})`}
                                            className={
                                                node.payload.outline ? 'outlined' : undefined
                                            }
                                        >
                                            {String(node.payload.content || '')
                                                .split('\n')
                                                .map((line, index) => (
                                                    <tspan
                                                        key={index}
                                                        x="0"
                                                        dy={
                                                            index
                                                                ? (node.payload.lineHeight as
                                                                      number | string | undefined)
                                                                : 0
                                                        }
                                                    >
                                                        {line}
                                                    </tspan>
                                                ))}
                                        </text>
                                    ) : node.type.includes('line-badge') ? (
                                        node.type === 'shmetro-num-line-badge' ? (
                                            <>
                                                <rect
                                                    width={width}
                                                    height="22.67"
                                                    fill={colorOf(node.payload)}
                                                />
                                                <text
                                                    x={width / 2}
                                                    y="18.5"
                                                    textAnchor="middle"
                                                    fill={colors[3] || '#fff'}
                                                    fontSize="20"
                                                    fontWeight="700"
                                                >
                                                    {String(node.payload.num ?? '')}
                                                </text>
                                                <text
                                                    x={width + 2}
                                                    y="11.5"
                                                    fontSize="12.5"
                                                    fontWeight="700"
                                                >
                                                    {t('mapPage.line', {
                                                        number: node.payload.num,
                                                    })}
                                                </text>
                                                <text x={width + 3} y="21" fontSize="7">
                                                    {t('mapPage.lineEn', {
                                                        number: node.payload.num,
                                                    })}
                                                </text>
                                            </>
                                        ) : (
                                            <>
                                                <rect
                                                    width={width}
                                                    height={
                                                        node.type.startsWith('bjsubway') ? 16 : 21
                                                    }
                                                    rx={node.type.startsWith('bjsubway') ? 2 : 0}
                                                    fill={colorOf(node.payload)}
                                                />
                                                <text
                                                    x={width / 2}
                                                    y={node.type.startsWith('bjsubway') ? 7.5 : 10}
                                                    textAnchor="middle"
                                                    fill={colors[3] || '#fff'}
                                                    fontSize="8.5"
                                                    fontWeight="700"
                                                >
                                                    {names[0]}
                                                </text>
                                                <text
                                                    x={width / 2}
                                                    y={
                                                        node.type.startsWith('bjsubway')
                                                            ? 13.5
                                                            : 17.5
                                                    }
                                                    textAnchor="middle"
                                                    fill={colors[3] || '#fff'}
                                                    fontSize="4.5"
                                                >
                                                    {names[1]}
                                                </text>
                                            </>
                                        )
                                    ) : node.type === 'london-arrow' ? (
                                        <path
                                            d="M0 0 L-10 -10 L-2.93 -10 L7.07 0 L-2.93 10 L-10 10 Z"
                                            fill={colorOf(node.payload)}
                                            stroke="#fff"
                                            strokeWidth="1"
                                            transform={`rotate(${rotate}) scale(${node.payload.type === 'sandwich' ? 0.5 : 1})`}
                                        />
                                    ) : node.type === 'facilities' ? (
                                        <g className="facility-icon">
                                            <circle
                                                r="10"
                                                fill="#fff"
                                                stroke="#202a44"
                                                strokeWidth="1.5"
                                            />
                                            {node.payload.type === 'airport' ? (
                                                <path
                                                    d="M0-7 2-2 7 0 7 2 2 1 1 7-1 7-2 1-7 2-7 0-2-2 0-7Z"
                                                    fill="#202a44"
                                                />
                                            ) : (
                                                <path
                                                    d="M-6-6H6V3H4L7 7H4L2 4H-2L-4 7H-7L-4 3H-6ZM-3-3V0H3V-3Z"
                                                    fill="#202a44"
                                                    fillRule="evenodd"
                                                />
                                            )}
                                        </g>
                                    ) : null}
                                </g>
                            )
                        })}

                        {visibleStations.map((station) => {
                            const active = isActiveStation(station)
                            const isStart = Boolean(
                                station.apiStation &&
                                String(startStationId) === String(station.apiStation.id)
                            )
                            const isEnd = Boolean(
                                station.apiStation &&
                                String(endStationId) === String(station.apiStation.id)
                            )
                            const transferZero =
                                (station.payload.transfer as string[][][] | undefined)?.[0] || []
                            const szIntWidth = (transferZero.length || 1) * 5 + 1
                            const stationClass = [
                                'map-station',
                                station.type,
                                active ? 'active' : '',
                                isStart ? 'start-point' : '',
                                isEnd ? 'end-point' : '',
                                hasActiveRoute && !active ? 'route-dimmed' : '',
                                selectedStation?.key === station.key ? 'selected' : '',
                                station.apiStation ? 'linked' : '',
                                station.name ? 'interactive' : '',
                            ]
                                .filter(Boolean)
                                .join(' ')

                            return (
                                <g
                                    key={station.key}
                                    className={stationClass}
                                    transform={`translate(${station.x} ${station.y})`}
                                    role={station.name ? 'button' : undefined}
                                    tabIndex={station.name ? 0 : undefined}
                                    aria-label={
                                        station.name
                                            ? `${station.name} ${t('mapPage.stationDetails')}`
                                            : undefined
                                    }
                                    onClick={(event) => {
                                        event.stopPropagation()
                                        chooseStation(station)
                                    }}
                                    onKeyDown={(event) => handleStationKeydown(event, station)}
                                >
                                    <circle className="station-hit" r="12" />
                                    {station.type === 'shmetro-basic' ? (
                                        <circle className="station-core sh-basic" r="5" />
                                    ) : station.type === 'shmetro-int' ? (
                                        <g
                                            transform={`rotate(${Number(station.payload.rotate || 0)})`}
                                        >
                                            <rect
                                                className="station-core sh-int"
                                                x={-Number(station.payload.width || 13) / 2}
                                                y={-Number(station.payload.height || 10) / 2}
                                                width={Number(station.payload.width || 13)}
                                                height={Number(station.payload.height || 10)}
                                                ry={Number(station.payload.height || 10) / 2}
                                            />
                                        </g>
                                    ) : station.type === 'suzhourt-basic' ? (
                                        <circle
                                            className="station-core sz-basic"
                                            r="3"
                                            stroke={colorOf(station.payload)}
                                        />
                                    ) : station.type === 'suzhourt-int' ? (
                                        <g
                                            transform={`rotate(${Number(station.payload.rotate || 0)})`}
                                        >
                                            <rect
                                                className="station-core sz-int"
                                                x={-szIntWidth / 2}
                                                y="-3"
                                                width={szIntWidth}
                                                height="6"
                                                ry="3"
                                            />
                                            {transferZero.map((transfer, index) => (
                                                <circle
                                                    key={index}
                                                    r="2"
                                                    cx={-szIntWidth / 2 + 3 + index * 5}
                                                    fill={transfer[2]}
                                                />
                                            ))}
                                        </g>
                                    ) : station.type === 'guangdong-intercity-rwy' ? (
                                        <g>
                                            <circle className="station-core gd-intercity" r="5" />
                                            {Boolean(station.payload.interchange) && (
                                                <circle
                                                    r="2.5"
                                                    fill="#fff"
                                                    stroke="#2559a8"
                                                    strokeWidth="1"
                                                />
                                            )}
                                        </g>
                                    ) : (
                                        <circle className="station-core other-station" r="4" />
                                    )}

                                    {station.name && (
                                        <g
                                            className="station-label"
                                            transform={`translate(${station.label.x} ${station.label.y})`}
                                            textAnchor={station.label.anchor}
                                        >
                                            <text className="station-name-zh" y="-1">
                                                {station.name}
                                            </text>
                                            {station.nameEn && (
                                                <text
                                                    className="station-name-en"
                                                    y="1.5"
                                                    dominantBaseline="hanging"
                                                >
                                                    {station.nameEn}
                                                </text>
                                            )}
                                        </g>
                                    )}
                                </g>
                            )
                        })}
                    </g>
                </svg>
            </div>

            {panelStation ? (
                <Transition name="station-panel" show={selectedStation !== null} appear>
                    <aside className="station-panel" aria-live="polite">
                        <button
                            type="button"
                            className="panel-close"
                            aria-label={t('mapPage.closeStation')}
                            onClick={() => setSelectedStation(null)}
                        >
                            ×
                        </button>
                        <h3>{panelStation.name}</h3>
                        <p>{panelStation.nameEn || t('mapPage.noEnglishName')}</p>
                        <dl className="station-facts">
                            <div>
                                <dt>{t('mapPage.stationId')}</dt>
                                <dd>{panelStation.apiStation?.id || t('mapPage.notRecorded')}</dd>
                            </div>
                            <div>
                                <dt>{t('mapPage.stationType')}</dt>
                                <dd>{panelStation.typeName}</dd>
                            </div>
                        </dl>
                        {stationConnectionsForDisplay(panelStation).length > 0 && (
                            <div className="station-connections">
                                <span>{t('mapPage.connections')}</span>
                                <ul>
                                    {stationConnectionsForDisplay(panelStation).map(
                                        (connection) => (
                                            <li key={`${connection.style}-${connection.color}`}>
                                                <i style={{ backgroundColor: connection.color }} />
                                                {connection.name}
                                            </li>
                                        )
                                    )}
                                </ul>
                            </div>
                        )}
                        {panelStation.apiStation ? (
                            <div className="station-actions">
                                <button
                                    type="button"
                                    disabled={
                                        routeLoading ||
                                        String(startStationId) ===
                                            String(panelStation.apiStation.id)
                                    }
                                    onClick={() => onSetStart(panelStation.apiStation!)}
                                >
                                    {String(startStationId) === String(panelStation.apiStation.id)
                                        ? t('mapPage.currentStart')
                                        : t('mapPage.setStart')}
                                </button>
                                <button
                                    type="button"
                                    disabled={
                                        routeLoading ||
                                        String(endStationId) === String(panelStation.apiStation.id)
                                    }
                                    onClick={() => onSetEnd(panelStation.apiStation!)}
                                >
                                    {String(endStationId) === String(panelStation.apiStation.id)
                                        ? t('mapPage.currentEnd')
                                        : t('mapPage.setEnd')}
                                </button>
                            </div>
                        ) : (
                            <p className="unlinked">{t('mapPage.notLinked')}</p>
                        )}
                    </aside>
                </Transition>
            ) : null}
        </div>
    )
}

export default InteractiveTransportMap
