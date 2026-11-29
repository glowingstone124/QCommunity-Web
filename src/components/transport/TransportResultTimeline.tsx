import type { ApiStation } from './transportMapGraph.ts'
import type { RouteResultState } from '@/views/useTransportPlanner.ts'
import './TransportResultTimeline.css'

export interface TransportResultTimelineProps {
    locale?: string
    result?: RouteResultState | null
    stations?: ApiStation[]
}

function normalizeColor(color: unknown): string {
    const raw = String(color || '')
        .trim()
        .replace(/^#/, '')
        .replace(/^0x/i, '')
    if (/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) {
        return `#${raw}`
    }
    return 'var(--primary)'
}

export function TransportResultTimeline({
    locale = 'zh',
    result = null,
    stations = [],
}: TransportResultTimelineProps) {
    if (!result?.data?.segments) return null

    function getStationName(stationId: string | number): string | number {
        const station = stations.find(item => item.id === stationId)
        if (!station) return stationId
        return locale === 'en' ? station.name_en || station.name : station.name || station.name_en || stationId
    }

    return (
        <div className="result-main transport-result-timeline">
            {result.data.segments.map((segment, seg) => (
                <div key={`${segment.lineName}-${seg}`} className="segment-group">
                    {seg === 0 && segment.stationIds[0] !== undefined && (
                        <div className="colored-segment station-node">
                            <div className="concentric-circle-mask">&nbsp;</div>
                            <span className="node-stations">
                                {getStationName(segment.stationIds[0])}
                            </span>
                        </div>
                    )}

                    <div className="colored-segment line-heading">
                        <div
                            className="color-block"
                            style={{ backgroundColor: normalizeColor(segment.color) }}
                        >
                            &nbsp;
                        </div>
                        <h3 className="line-name">
                            {locale === 'en' ? segment.name_en : segment.lineName}
                        </h3>
                    </div>

                    {segment.stationIds.map((stationId, seq) => (
                        <div key={`${segment.lineName}-${stationId}-${seq}`}>
                            {seq === segment.stationIds.length - 1 ? (
                                <div className="colored-segment station-node">
                                    <div className="concentric-circle-mask">&nbsp;</div>
                                    <span className="node-stations">
                                        {getStationName(stationId)}
                                    </span>
                                </div>
                            ) : seq !== 0 ? (
                                <div className="colored-segment station-item">
                                    <div
                                        className="color-block"
                                        style={{ backgroundColor: normalizeColor(segment.color) }}
                                    >
                                        &nbsp;
                                    </div>
                                    <span className="small-stations">
                                        {getStationName(stationId)}
                                    </span>
                                </div>
                            ) : null}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    )
}

export default TransportResultTimeline
