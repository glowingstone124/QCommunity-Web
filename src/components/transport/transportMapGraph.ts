import { useCallback, useMemo } from 'react'
import type { TFunction } from 'i18next'
import mapData from '@/data/transportMap.json'

export interface GraphNodeAttributes {
    x?: number
    y?: number
    zIndex?: number
    visible?: boolean
    type?: string
    color?: string[]
    [key: string]: unknown
}

export interface GraphNode {
    key: string
    attributes: GraphNodeAttributes
}

export interface GraphEdgeAttributes {
    visible?: boolean
    style?: string
    type?: string
    zIndex?: number
    [key: string]: unknown
}

export interface GraphEdge {
    key: string
    source: string
    target: string
    attributes: GraphEdgeAttributes
}

export interface ApiStation {
    id: string | number
    name: string
    name_en?: string
}

export interface MapConnection {
    style: string
    color: string
    name: string
}

export interface MapStation {
    key: string
    x: number
    y: number
    zIndex: number
    type: string
    payload: Record<string, unknown>
    name: string
    nameEn: string
    apiStation: ApiStation | null
    label: { x: number; y: number; anchor: 'start' | 'middle' | 'end' }
    typeName: string
    connections: MapConnection[]
}

const rawGraph = (mapData as { graph?: { nodes?: GraphNode[]; edges?: GraphEdge[] } }).graph
export const graphNodes: GraphNode[] = rawGraph?.nodes || []
export const graphEdges: GraphEdge[] = rawGraph?.edges || []
export const nodeByKey = new Map<string, GraphNode>(graphNodes.map(node => [node.key, node]))
export const edgeByKey = new Map<string, GraphEdge>(graphEdges.map(edge => [edge.key, edge]))

const bounds = graphNodes.reduce(
    (result, node) => {
        const { x = 0, y = 0 } = node.attributes || {}
        result.minX = Math.min(result.minX, x)
        result.maxX = Math.max(result.maxX, x)
        result.minY = Math.min(result.minY, y)
        result.maxY = Math.max(result.maxY, y)
        return result
    },
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
)

const padding = 82
export const baseView = {
    x: bounds.minX - padding,
    y: bounds.minY - padding,
    width: bounds.maxX - bounds.minX + padding * 2,
    height: bounds.maxY - bounds.minY + padding * 2,
}

export function nodePayload(node: GraphNode): Record<string, unknown> {
    const attributes = node.attributes || {}
    const typeKey = attributes.type || ''
    return (attributes[typeKey] as Record<string, unknown> | undefined) || {}
}

export function nodeNames(node: GraphNode): string[] {
    const names = nodePayload(node).names
    return Array.isArray(names) ? (names as string[]) : []
}

export function normalized(value: unknown): string {
    return String(value || '').trim().toLocaleLowerCase()
}

export function colorOf(payload: Record<string, unknown> | undefined, fallback = '#393332'): string {
    const colorArr = payload?.color as string[] | undefined
    return colorArr?.[2] || fallback
}

export function normalizedColor(value: unknown): string {
    const raw = String(value || '')
        .trim()
        .replace(/^#/, '')
        .replace(/^0x/i, '')
        .toLowerCase()
    if (/^[0-9a-f]{3}$/.test(raw)) {
        return `#${raw
            .split('')
            .map(part => part + part)
            .join('')}`
    }
    return /^[0-9a-f]{6}$/.test(raw) ? `#${raw}` : ''
}

export function colorsMatch(first: unknown, second: unknown): boolean {
    const a = normalizedColor(first)
    const b = normalizedColor(second)
    if (!a || !b) return false
    if (a === b) return true
    const channels = (color: string) =>
        [1, 3, 5].map(index => Number.parseInt(color.slice(index, index + 2), 16))
    const [ar, ag, ab] = channels(a)
    const [br, bg, bb] = channels(b)
    return Math.hypot(ar - br, ag - bg, ab - bb) <= 12
}

const lineNamesByColor: Map<string, string[]> = graphNodes.reduce((lookup, node) => {
    const type = node.attributes?.type || ''
    if (!type.includes('line-badge')) return lookup
    const payload = nodePayload(node)
    const color = normalizedColor((payload.color as string[] | undefined)?.[2])
    const names = payload.names as string[] | undefined
    const name = payload.num !== undefined ? String(payload.num) : names?.[0]
    if (!color || !name) return lookup
    const existing = lookup.get(color) || []
    if (!existing.includes(name)) existing.push(name)
    lookup.set(color, existing)
    return lookup
}, new Map<string, string[]>())

const stationTypeNames: Record<string, string> = {
    'shmetro-basic': 'mapPage.stationTypes.basic',
    'shmetro-int': 'mapPage.stationTypes.interchange',
    'suzhourt-basic': 'mapPage.stationTypes.basic',
    'suzhourt-int': 'mapPage.stationTypes.interchange',
    'guangdong-intercity-rwy': 'mapPage.stationTypes.intercity',
}

const transportStyleNames: Record<string, string> = {
    'single-color': 'mapPage.stationTypes.rail',
    'mtr-light-rail': 'mapPage.stationTypes.rapid',
    river: 'mapPage.stationTypes.water',
    'bjsubway-dotted': 'mapPage.stationTypes.unbuilt',
    'sh-sub-rwy': 'mapPage.stationTypes.intercityRail',
    'gzmtr-virtual-int': 'mapPage.stationTypes.outsideTransfer',
    'mtr-paid-area': 'mapPage.stationTypes.insideTransfer',
    'mtr-unpaid-area': 'mapPage.stationTypes.outsideTransfer',
    'chengdurt-outside-fare-gates': 'mapPage.stationTypes.fareGateTransfer',
}

function stationLabelLayout(
    type: string,
    payload: Record<string, unknown>,
    names: string[]
): { x: number; y: number; anchor: 'start' | 'middle' | 'end' } {
    const precise = payload.preciseNameOffsets as
        | { x: number; y: number; anchor?: 'start' | 'middle' | 'end' }
        | undefined
    if (precise) {
        return {
            x: precise.x,
            y: precise.y,
            anchor: precise.anchor || 'start',
        }
    }
    const offsetX = String(payload.nameOffsetX || 'right')
    const offsetY = String(payload.nameOffsetY || 'top')
    const anchor: 'start' | 'middle' | 'end' =
        offsetX === 'left' ? 'end' : offsetX === 'middle' ? 'middle' : 'start'
    const polarityY = offsetY === 'top' ? -1 : 1
    const nameLines = String(names[offsetY === 'top' ? 1 : 0] || '').split('\n').length
    if (type === 'shmetro-basic') {
        return {
            x: offsetX === 'left' ? -13.33 : offsetX === 'right' ? 13.33 : 0,
            y:
                offsetY === 'middle'
                    ? 0
                    : polarityY *
                      (nameLines * (offsetY === 'top' ? 6.67 : 12.67) +
                          (offsetY === 'top' ? 10 : 5.83)),
            anchor,
        }
    }
    if (type === 'shmetro-int') {
        const rotate = Number(payload.rotate || 0)
        const width = Number(payload.width || 13)
        const height = Number(payload.height || 10)
        const radians = (rotate * Math.PI) / 180
        const iconWidth = Math.abs(Math.cos(radians) * width) + Math.abs(Math.sin(radians) * height)
        const iconHeight = Math.abs(Math.sin(radians) * width) + Math.abs(Math.cos(radians) * height)
        const xSign = offsetX === 'left' ? -1 : offsetX === 'right' ? 1 : 0
        const baseY = offsetY === 'top' ? nameLines * 6.67 + 5 : nameLines * 12.67 + 0.83
        return {
            x: xSign * (iconWidth / 2 + 6.83),
            y: offsetY === 'middle' ? 0 : polarityY * (iconHeight / 2 + baseY),
            anchor,
        }
    }
    const iconRadius = type === 'suzhourt-int' ? 5 : 3
    return {
        x: offsetX === 'left' ? -(iconRadius + 2) : offsetX === 'right' ? iconRadius + 2 : 0,
        y:
            offsetY === 'middle'
                ? 5
                : polarityY *
                  (nameLines * (offsetY === 'top' ? 5 : 10) +
                      iconRadius +
                      (offsetY === 'top' ? 2.5 : 1)),
        anchor,
    }
}

export function useTransportMapStations(
    apiStations: ApiStation[],
    t: TFunction,
    query: string
) {
    const connectionName = useCallback(
        (style: string, color: string): string => {
            const exactColor = normalizedColor(color)
            const matchedColor = [...lineNamesByColor.keys()].find(candidate =>
                colorsMatch(candidate, exactColor)
            )
            const lineNames =
                lineNamesByColor.get(exactColor) ||
                (matchedColor ? lineNamesByColor.get(matchedColor) : undefined)
            const localizedLineNames = lineNames?.map(name =>
                /^\d+$/.test(String(name)) ? t('mapPage.line', { number: name }) : name
            )
            return (
                localizedLineNames?.join(' / ') ||
                (transportStyleNames[style]
                    ? t(transportStyleNames[style])
                    : t('mapPage.stationTypes.default'))
            )
        },
        [t]
    )

    const stationConnections = useCallback(
        (key: string, stationPayload: Record<string, unknown>): MapConnection[] => {
            const seen = new Set<string>()
            const connections: MapConnection[] = graphEdges.flatMap(edge => {
                if (edge.source !== key && edge.target !== key) return []
                const style = edge.attributes?.style || 'single-color'
                const payload =
                    (edge.attributes?.[style] as Record<string, unknown> | undefined) || {}
                const color = colorOf(payload, style.includes('paid-area') ? '#393332' : '#898989')
                const signature = `${style}:${color}`
                if (seen.has(signature)) return []
                seen.add(signature)
                return [{ style, color, name: connectionName(style, color) }]
            })
            const transferList = Array.isArray(stationPayload.transfer)
                ? (stationPayload.transfer as unknown[]).flat(1)
                : []
            const stationColors = [stationPayload.color, ...transferList].filter(
                (color): color is string[] => Array.isArray(color) && Boolean(color[2])
            )
            for (const colorPayload of stationColors) {
                const color = colorPayload[2]
                const signature = `station:${normalizedColor(color)}`
                if (seen.has(signature)) continue
                seen.add(signature)
                connections.push({
                    style: 'station',
                    color,
                    name: connectionName('single-color', color),
                })
            }
            const hasNamedStationColor = connections.some(
                connection =>
                    connection.style === 'station' &&
                    [...lineNamesByColor.keys()].some(color => colorsMatch(color, connection.color))
            )
            return hasNamedStationColor
                ? connections.filter(
                      connection =>
                          !(
                              connection.style === 'mtr-light-rail' &&
                              normalizedColor(connection.color) === '#000000'
                          )
                  )
                : connections
        },
        [connectionName]
    )

    const apiStationLookup = useMemo(() => {
        const lookup = new Map<string, ApiStation>()
        for (const station of apiStations) {
            if (station.name) lookup.set(normalized(station.name), station)
            if (station.name_en) lookup.set(normalized(station.name_en), station)
        }
        return lookup
    }, [apiStations])

    const stations = useMemo<MapStation[]>(() => {
        return graphNodes
            .filter(node => node.key.startsWith('stn_') && node.attributes?.visible !== false)
            .map(node => {
                const names = nodeNames(node)
                const payload = nodePayload(node)
                const type = node.attributes.type || ''
                const color = node.attributes.color || []
                let apiStation =
                    names.map(name => apiStationLookup.get(normalized(name))).find(Boolean) || null
                if (!apiStation && type === 'suzhourt-int') {
                    apiStation =
                        apiStationLookup.get(normalized(`高铁${names[0]}站`)) || null
                }
                if (
                    !apiStation &&
                    type === 'suzhourt-basic' &&
                    color[2] !== '#000000' &&
                    color[2] !== '#e0e0e0'
                ) {
                    apiStation =
                        apiStationLookup.get(normalized(`高铁${names[0]}站`)) || null
                }
                if (type === 'suzhourt-basic' && names[0] === '出生点') {
                    apiStation = apiStationLookup.get(normalized('高铁出生点站')) || null
                }
                return {
                    key: node.key,
                    x: Number(node.attributes.x || 0),
                    y: Number(node.attributes.y || 0),
                    zIndex: Number(node.attributes.zIndex || 0),
                    type,
                    payload,
                    name: names[0] || '',
                    nameEn: names[1] || '',
                    apiStation,
                    label: stationLabelLayout(type, payload, names),
                    typeName: t(stationTypeNames[type] || 'mapPage.stationTypes.default'),
                    connections: stationConnections(node.key, payload),
                }
            })
            .sort((a, b) => a.zIndex - b.zIndex)
    }, [apiStationLookup, stationConnections, t])

    const filteredStations = useMemo<MapStation[]>(() => {
        const value = normalized(query)
        if (!value) return []
        const seen = new Set<string | number>()
        return stations
            .filter(station => {
                if (
                    !normalized(station.name).includes(value) &&
                    !normalized(station.nameEn).includes(value)
                ) {
                    return false
                }
                const id = station.apiStation?.id || normalized(station.name)
                if (!id || seen.has(id)) return false
                seen.add(id)
                return true
            })
            .slice(0, 8)
    }, [query, stations])

    const apiStationName = useCallback(
        (id: string | number): string => {
            return (
                apiStations.find(station => String(station.id) === String(id))?.name ||
                (id ? String(id) : '') ||
                t('mapPage.notSelected')
            )
        },
        [apiStations, t]
    )

    return { stations, filteredStations, apiStationName }
}
