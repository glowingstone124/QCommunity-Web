import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type KeyboardEvent as ReactKeyboardEvent,
    type PointerEvent as ReactPointerEvent,
} from 'react'
import type { TFunction } from 'i18next'
import {
    baseView,
    colorOf,
    graphNodes,
    nodeByKey,
    nodePayload,
    useTransportMapStations,
    type ApiStation,
    type MapStation,
} from './transportMapGraph.ts'
import {
    useTransportMapRoutes,
    type RenderedMapEdge,
    type RouteSegmentSummary,
} from './transportMapRoutes.ts'

export interface ViewState {
    x: number
    y: number
    width: number
    height: number
}

export interface MiscNode {
    key: string
    x: number
    y: number
    zIndex: number
    type: string
    payload: Record<string, unknown>
}

interface DragState {
    pointerId: number
    startX: number
    startY: number
    lastX: number
    lastY: number
    view: ViewState
}

interface PinchState {
    distance: number
    center: { x: number; y: number }
    view: ViewState
}

const STATIC_MISC_NODES: MiscNode[] = graphNodes
    .filter(
        node =>
            !node.key.startsWith('stn_') &&
            node.attributes?.visible !== false &&
            node.attributes?.type !== 'virtual'
    )
    .map(node => ({
        key: node.key,
        x: Number(node.attributes.x || 0),
        y: Number(node.attributes.y || 0),
        zIndex: Number(node.attributes.zIndex || 0),
        type: node.attributes.type || '',
        payload: nodePayload(node),
    }))
    .sort((a, b) => a.zIndex - b.zIndex)

function pointIsVisibleInView(view: ViewState, x: number, y: number, margin = 0): boolean {
    return (
        x >= view.x - margin &&
        x <= view.x + view.width + margin &&
        y >= view.y - margin &&
        y <= view.y + view.height + margin
    )
}

export function badgeWidth(node: MiscNode): number {
    if (node.type === 'shmetro-num-line-badge') {
        return String(node.payload.num).length > 1 ? 24 : 16
    }
    const names = (node.payload.names as string[] | undefined) || []
    return Math.max(
        node.type.startsWith('bjsubway') ? 22 : 25,
        String(names[0] || '').length * 10 + 7,
        String(names[1] || '').length * 4 + 7
    )
}

export function useInteractiveTransportMap(
    apiStations: ApiStation[],
    routeStationIds: Array<string | number>,
    routeSegments: RouteSegmentSummary[],
    t: TFunction
) {
    const viewportRef = useRef<HTMLDivElement | null>(null)
    const [query, setQuery] = useState<string>('')
    const [selectedStation, setSelectedStation] = useState<MapStation | null>(null)
    const [scale, setScale] = useState<number>(1)
    const [isInteracting, setIsInteracting] = useState<boolean>(false)
    const [viewState, setViewState] = useState<ViewState>(() => ({ ...baseView }))

    const viewStateRef = useRef<ViewState>(viewState)
    const scaleRef = useRef<number>(scale)

    useEffect(() => {
        viewStateRef.current = viewState
        scaleRef.current = scale
    }, [scale, viewState])

    const wheelFrameRef = useRef<number>(0)
    const panFrameRef = useRef<number>(0)
    const wheelDeltaRef = useRef<number>(0)
    const wheelAnchorRef = useRef<{ x: number; y: number }>({ x: 0.5, y: 0.5 })
    const interactionTimerRef = useRef<number>(0)
    const dragStateRef = useRef<DragState | null>(null)
    const pinchStateRef = useRef<PinchState | null>(null)
    const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())

    const viewBox = `${viewState.x} ${viewState.y} ${viewState.width} ${viewState.height}`
    const { stations, filteredStations, apiStationName } = useTransportMapStations(
        apiStations,
        t,
        query
    )
    const {
        hasActiveRoute,
        isActiveStation,
        isActiveEdge,
        stationConnectionsForDisplay,
        edges,
    } = useTransportMapRoutes(routeStationIds, routeSegments, stations)

    const visibleStations = useMemo<MapStation[]>(
        () => stations.filter(station => pointIsVisibleInView(viewState, station.x, station.y, 90)),
        [stations, viewState]
    )

    const visibleMiscNodes = useMemo<MiscNode[]>(
        () =>
            STATIC_MISC_NODES.filter(node => pointIsVisibleInView(viewState, node.x, node.y, 140)),
        [viewState]
    )

    const visibleEdges = useMemo<RenderedMapEdge[]>(
        () =>
            edges.filter(edge => {
                const source = nodeByKey.get(edge.source)?.attributes
                const target = nodeByKey.get(edge.target)?.attributes
                if (!source || !target) return false
                const sx = Number(source.x || 0)
                const sy = Number(source.y || 0)
                const tx = Number(target.x || 0)
                const ty = Number(target.y || 0)
                const margin = Math.max(35, edge.width * 2)
                const minX = Math.min(sx, tx) - margin
                const maxX = Math.max(sx, tx) + margin
                const minY = Math.min(sy, ty) - margin
                const maxY = Math.max(sy, ty) + margin
                return (
                    maxX >= viewState.x &&
                    minX <= viewState.x + viewState.width &&
                    maxY >= viewState.y &&
                    minY <= viewState.y + viewState.height
                )
            }),
        [edges, viewState]
    )

    const markInteraction = useCallback(() => {
        setIsInteracting(true)
        if (interactionTimerRef.current) {
            window.clearTimeout(interactionTimerRef.current)
        }
        interactionTimerRef.current = window.setTimeout(() => {
            setIsInteracting(false)
        }, 100)
    }, [])

    const commitView = useCallback((next: ViewState) => {
        const width = Math.min(baseView.width, Math.max(baseView.width / 10, next.width))
        const height = width * (baseView.height / baseView.width)
        const maxX = baseView.x + baseView.width - width
        const maxY = baseView.y + baseView.height - height
        const clamped: ViewState = {
            x: Math.min(maxX, Math.max(baseView.x, next.x)),
            y: Math.min(maxY, Math.max(baseView.y, next.y)),
            width,
            height,
        }
        viewStateRef.current = clamped
        scaleRef.current = baseView.width / width
        setViewState(clamped)
        setScale(baseView.width / width)
    }, [])

    const applyZoom = useCallback(
        (factor: number, anchor = { x: 0.5, y: 0.5 }) => {
            const current = viewStateRef.current
            const width = current.width * factor
            const height = current.height * factor
            commitView({
                x: current.x + (current.width - width) * anchor.x,
                y: current.y + (current.height - height) * anchor.y,
                width,
                height,
            })
            markInteraction()
        },
        [commitView, markInteraction]
    )

    const viewportMetrics = useCallback((view: ViewState = viewStateRef.current) => {
        const rect = viewportRef.current?.getBoundingClientRect()
        if (!rect) return null
        const pixelsPerUnit = Math.min(rect.width / view.width, rect.height / view.height)
        const renderedWidth = view.width * pixelsPerUnit
        const renderedHeight = view.height * pixelsPerUnit
        return {
            rect,
            pixelsPerUnit,
            offsetX: (rect.width - renderedWidth) / 2,
            offsetY: (rect.height - renderedHeight) / 2,
        }
    }, [])

    const chooseStation = useCallback(
        (station: MapStation, zoomToStation = false) => {
            if (!station.name) return
            setSelectedStation(station)
            setQuery('')
            if (zoomToStation && scaleRef.current < 1.8) {
                const width = baseView.width / 1.8
                const height = baseView.height / 1.8
                commitView({ x: station.x - width / 2, y: station.y - height / 2, width, height })
            }
        },
        [commitView]
    )

    const handleStationKeydown = useCallback(
        (event: ReactKeyboardEvent<SVGGElement>, station: MapStation) => {
            if (event.key !== 'Enter' && event.key !== ' ') return
            event.preventDefault()
            chooseStation(station)
        },
        [chooseStation]
    )

    useEffect(() => {
        const viewportEl = viewportRef.current
        if (!viewportEl) return

        const onWheel = (event: WheelEvent) => {
            event.preventDefault()
            const metrics = viewportMetrics()
            if (!metrics) return
            const current = viewStateRef.current
            wheelDeltaRef.current += event.deltaY
            wheelAnchorRef.current = {
                x: Math.min(
                    1,
                    Math.max(
                        0,
                        (event.clientX - metrics.rect.left - metrics.offsetX) /
                            (current.width * metrics.pixelsPerUnit)
                    )
                ),
                y: Math.min(
                    1,
                    Math.max(
                        0,
                        (event.clientY - metrics.rect.top - metrics.offsetY) /
                            (current.height * metrics.pixelsPerUnit)
                    )
                ),
            }
            if (wheelFrameRef.current) return
            wheelFrameRef.current = window.requestAnimationFrame(() => {
                applyZoom(Math.exp(wheelDeltaRef.current * 0.0015), wheelAnchorRef.current)
                wheelDeltaRef.current = 0
                wheelFrameRef.current = 0
            })
        }

        viewportEl.addEventListener('wheel', onWheel, { passive: false })
        return () => {
            viewportEl.removeEventListener('wheel', onWheel)
        }
    }, [applyZoom, viewportMetrics])

    function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
        if (event.button !== 0) return
        const target = event.target as HTMLElement | null
        if (target?.closest?.('.map-station')) return
        event.currentTarget.setPointerCapture(event.pointerId)
        activePointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
        if (activePointersRef.current.size === 1) {
            dragStateRef.current = {
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                lastX: event.clientX,
                lastY: event.clientY,
                view: { ...viewStateRef.current },
            }
        } else if (activePointersRef.current.size === 2) {
            const [first, second] = [...activePointersRef.current.values()]
            pinchStateRef.current = {
                distance: Math.hypot(second.x - first.x, second.y - first.y),
                center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
                view: { ...viewStateRef.current },
            }
            dragStateRef.current = null
        }
        setIsInteracting(true)
    }

    function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
        if (!activePointersRef.current.has(event.pointerId)) return
        activePointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
        if (pinchStateRef.current && activePointersRef.current.size >= 2) {
            if (panFrameRef.current) return
            panFrameRef.current = window.requestAnimationFrame(() => {
                const pinch = pinchStateRef.current
                if (!pinch || activePointersRef.current.size < 2) {
                    panFrameRef.current = 0
                    return
                }
                const [first, second] = [...activePointersRef.current.values()]
                const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y))
                const center = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }
                const metrics = viewportMetrics(pinch.view)
                if (metrics) {
                    const factor = pinch.distance / distance
                    const width = pinch.view.width * factor
                    const height = pinch.view.height * factor
                    const mapAnchor = {
                        x:
                            pinch.view.x +
                            (pinch.center.x - metrics.rect.left - metrics.offsetX) /
                                metrics.pixelsPerUnit,
                        y:
                            pinch.view.y +
                            (pinch.center.y - metrics.rect.top - metrics.offsetY) /
                                metrics.pixelsPerUnit,
                    }
                    const nextPixelsPerUnit = metrics.pixelsPerUnit / factor
                    commitView({
                        x:
                            mapAnchor.x -
                            (center.x - metrics.rect.left - metrics.offsetX) / nextPixelsPerUnit,
                        y:
                            mapAnchor.y -
                            (center.y - metrics.rect.top - metrics.offsetY) / nextPixelsPerUnit,
                        width,
                        height,
                    })
                }
                panFrameRef.current = 0
            })
            return
        }

        const drag = dragStateRef.current
        if (!drag || drag.pointerId !== event.pointerId) return
        drag.lastX = event.clientX
        drag.lastY = event.clientY
        if (panFrameRef.current) return
        panFrameRef.current = window.requestAnimationFrame(() => {
            const currentDrag = dragStateRef.current
            const metrics = currentDrag ? viewportMetrics(currentDrag.view) : null
            if (metrics && currentDrag) {
                commitView({
                    ...currentDrag.view,
                    x:
                        currentDrag.view.x -
                        (currentDrag.lastX - currentDrag.startX) / metrics.pixelsPerUnit,
                    y:
                        currentDrag.view.y -
                        (currentDrag.lastY - currentDrag.startY) / metrics.pixelsPerUnit,
                })
            }
            panFrameRef.current = 0
        })
    }

    function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
        activePointersRef.current.delete(event.pointerId)
        pinchStateRef.current = null
        if (activePointersRef.current.size === 1) {
            const [pointerId, point] = [...activePointersRef.current.entries()][0]
            dragStateRef.current = {
                pointerId,
                startX: point.x,
                startY: point.y,
                lastX: point.x,
                lastY: point.y,
                view: { ...viewStateRef.current },
            }
        } else {
            dragStateRef.current = null
        }
        markInteraction()
    }

    const zoomIn = useCallback(() => applyZoom(0.8), [applyZoom])
    const zoomOut = useCallback(() => applyZoom(1.25), [applyZoom])
    const resetMap = useCallback(() => {
        viewStateRef.current = { ...baseView }
        scaleRef.current = 1
        setViewState({ ...baseView })
        setScale(1)
        setSelectedStation(null)
    }, [])

    useEffect(() => {
        return () => {
            if (wheelFrameRef.current) window.cancelAnimationFrame(wheelFrameRef.current)
            if (panFrameRef.current) window.cancelAnimationFrame(panFrameRef.current)
            if (interactionTimerRef.current) window.clearTimeout(interactionTimerRef.current)
        }
    }, [])

    return {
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
    }
}
