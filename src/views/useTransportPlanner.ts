import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { buildOptionalAuthHeaders, parseTaRestrictedResponse } from '@/utils/taAccess.js'
import type { ApiStation } from '@/components/transport/transportMapGraph.ts'

export interface TransportTypeOption {
    id: number
    nameKey: string
    name?: string
    int_name: string
    disabled: boolean
}

export interface DimensionOption {
    id: string
    nameKey: string
    name?: string
    disabled: boolean
}

export interface RouteResultPayload {
    result?: string
    totalStops?: number
    totalTime?: number
    stationIds?: Array<string | number>
    segments?: Array<{
        lineName?: string
        name_en?: string
        color?: string
        stationIds: Array<string | number>
    }>
    message?: string
}

export interface RouteResultState {
    taRestricted?: boolean
    error?: string
    message?: string
    data?: RouteResultPayload
}

const INITIAL_TRANSPORT_TYPES: TransportTypeOption[] = [
    { id: 0, nameKey: 'mapPage.metro', int_name: 'METRO', disabled: false },
    { id: 1, nameKey: 'mapPage.rapid', int_name: 'RAPID', disabled: false },
    { id: 2, nameKey: 'mapPage.blueIce', int_name: 'BLUEICE', disabled: false },
    { id: 3, nameKey: 'mapPage.cityMetro', int_name: 'CITYMETRO', disabled: false },
    { id: 4, nameKey: 'mapPage.nether', int_name: 'NETHER', disabled: false },
    { id: 5, nameKey: 'mapPage.pearl', int_name: 'PEARL', disabled: false },
    { id: 6, nameKey: 'mapPage.airplane', int_name: 'AIRPLANE', disabled: false },
    { id: 7, nameKey: 'mapPage.boat', int_name: 'BOAT', disabled: false },
]

const INITIAL_DIMENSIONS: DimensionOption[] = [
    { id: 'OVERWORLD', nameKey: 'mapPage.overworld', disabled: false },
    { id: 'NETHER', nameKey: 'mapPage.netherDimension', disabled: false },
    { id: 'THE_END', nameKey: 'mapPage.theEnd', disabled: false },
]

export function useTransportPlanner() {
    const { t, i18n } = useTranslation()
    const locale = i18n.resolvedLanguage === 'en' ? 'en' : 'zh'

    const [stations, setStations] = useState<ApiStation[]>([])
    const [startInput, setStartInput] = useState<string>('')
    const [endInput, setEndInput] = useState<string>('')
    const [startStationId, setStartStationId] = useState<string | number>('')
    const [endStationId, setEndStationId] = useState<string | number>('')
    const [showStartSuggestions, setShowStartSuggestions] = useState<boolean>(false)
    const [showEndSuggestions, setShowEndSuggestions] = useState<boolean>(false)
    const [isLoading, setIsLoading] = useState<boolean>(false)
    const [routeResult, setRouteResult] = useState<RouteResultState | null>(null)
    const [showOptions, setShowOptions] = useState<boolean>(false)
    const [showMapPreview, setShowMapPreview] = useState<boolean>(false)
    const [transportTypes, setTransportTypes] = useState<TransportTypeOption[]>(
        INITIAL_TRANSPORT_TYPES
    )
    const [dimensionOptions, setDimensionOptions] = useState<DimensionOption[]>(INITIAL_DIMENSIONS)

    useEffect(() => {
        let cancelled = false
        async function fetchAllStations() {
            try {
                const response = await fetch(
                    'https://api.qoriginal.vip/qo/transportation/station/all',
                    {
                        headers: buildOptionalAuthHeaders(),
                    }
                )
                const data = (await response.json().catch(() => [])) as
                    | ApiStation[]
                    | { message?: string }
                if (cancelled) return
                const taGate = parseTaRestrictedResponse(response.status, data)
                if (taGate.restricted) {
                    setRouteResult({
                        taRestricted: true,
                        message: taGate.message || t('transportPage.taRestrictedFallback'),
                    })
                    return
                }
                if (Array.isArray(data)) {
                    setStations(data)
                }
            } catch (error) {
                console.error('Failed to fetch stations:', error)
            }
        }
        void fetchAllStations()
        return () => {
            cancelled = true
        }
    }, [t])

    const filteredStartStations = useMemo<ApiStation[]>(() => {
        const query = startInput.toLowerCase()
        return stations.filter(
            station =>
                station.name.toLowerCase().includes(query) ||
                Boolean(station.name_en && station.name_en.toLowerCase().includes(query))
        )
    }, [stations, startInput])

    const filteredEndStations = useMemo<ApiStation[]>(() => {
        const query = endInput.toLowerCase()
        return stations.filter(
            station =>
                station.name.toLowerCase().includes(query) ||
                Boolean(station.name_en && station.name_en.toLowerCase().includes(query))
        )
    }, [stations, endInput])

    const selectStartStation = useCallback((station: ApiStation, currentLocale: string): void => {
        setStartInput(currentLocale === 'en' ? station.name_en || station.name : station.name)
        setStartStationId(station.id)
        setShowStartSuggestions(false)
    }, [])

    const selectEndStation = useCallback((station: ApiStation, currentLocale: string): void => {
        setEndInput(currentLocale === 'en' ? station.name_en || station.name : station.name)
        setEndStationId(station.id)
        setShowEndSuggestions(false)
    }, [])

    const getBannedTypes = useMemo<string[]>(
        () => transportTypes.filter(item => item.disabled).map(item => item.int_name),
        [transportTypes]
    )

    const getBannedDims = useMemo<string[]>(
        () => dimensionOptions.filter(item => item.disabled).map(item => item.id),
        [dimensionOptions]
    )

    const searchRoute = useCallback(
        async (overrideStartId?: string | number, overrideEndId?: string | number): Promise<void> => {
            const effectiveStart = overrideStartId !== undefined ? overrideStartId : startStationId
            const effectiveEnd = overrideEndId !== undefined ? overrideEndId : endStationId
            if (!effectiveStart || !effectiveEnd) {
                setRouteResult({ error: t('transportPage.selectStations') })
                return
            }
            setIsLoading(true)
            try {
                const requestData = {
                    start: effectiveStart,
                    end: effectiveEnd,
                    banned_dims: getBannedDims,
                    banned_types: getBannedTypes,
                }
                const response = await fetch(
                    'https://api.qoriginal.vip/qo/transportation/calculate',
                    {
                        method: 'POST',
                        headers: buildOptionalAuthHeaders({
                            'Content-Type': 'application/json',
                        }),
                        body: JSON.stringify(requestData),
                    }
                )
                const data = (await response.json().catch(() => ({}))) as RouteResultPayload
                const taGate = parseTaRestrictedResponse(response.status, data)
                if (taGate.restricted) {
                    setRouteResult({
                        taRestricted: true,
                        message: taGate.message || t('transportPage.taRestrictedFallback'),
                    })
                    return
                }
                if (!response.ok) {
                    setRouteResult({ error: data?.message || t('transportPage.noRoute') })
                    return
                }
                if (data.result === '-1') {
                    setRouteResult({ message: t('transportPage.noRoute') })
                } else {
                    setRouteResult({
                        message: t('transportPage.routeFound', {
                            stops: data.totalStops,
                            seconds: data.totalTime,
                        }),
                        data,
                    })
                }
            } catch (error) {
                const err = error as Error
                console.error('Failed to search route:', error)
                setRouteResult({ error: err.message })
            } finally {
                setIsLoading(false)
            }
        },
        [startStationId, endStationId, getBannedDims, getBannedTypes, t]
    )

    const setMapStartStation = useCallback(
        async (station: ApiStation): Promise<void> => {
            setStartInput(
                locale === 'en' ? station.name_en || station.name : station.name || station.name_en || ''
            )
            setStartStationId(station.id)
            setRouteResult(null)
            if (endStationId) {
                await searchRoute(station.id, endStationId)
            }
        },
        [locale, endStationId, searchRoute]
    )

    const setMapEndStation = useCallback(
        async (station: ApiStation): Promise<void> => {
            setEndInput(
                locale === 'en' ? station.name_en || station.name : station.name || station.name_en || ''
            )
            setEndStationId(station.id)
            setRouteResult(null)
            if (startStationId) {
                await searchRoute(startStationId, station.id)
            }
        },
        [locale, startStationId, searchRoute]
    )

    const closeOptions = useCallback(() => setShowOptions(false), [])
    const closeMap = useCallback(() => setShowMapPreview(false), [])
    const showMap = useCallback(() => setShowMapPreview(true), [])

    useEffect(() => {
        function closeSuggestionsOnClickOutside(event: globalThis.MouseEvent): void {
            const target = event.target as HTMLElement | null
            if (!target?.closest('.start-input-container')) {
                setShowStartSuggestions(false)
            }
            if (!target?.closest('.end-input-container')) {
                setShowEndSuggestions(false)
            }
        }

        function handleEscape(event: KeyboardEvent): void {
            if (event.key !== 'Escape') return
            if (showMapPreview) closeMap()
            if (showOptions) closeOptions()
        }

        document.addEventListener('click', closeSuggestionsOnClickOutside)
        document.addEventListener('keydown', handleEscape)
        return () => {
            document.removeEventListener('click', closeSuggestionsOnClickOutside)
            document.removeEventListener('keydown', handleEscape)
        }
    }, [showMapPreview, showOptions, closeMap, closeOptions])

    const toggleTransportType = useCallback((typeId: number) => {
        setTransportTypes(prev =>
            prev.map(item => (item.id === typeId ? { ...item, disabled: !item.disabled } : item))
        )
    }, [])

    const toggleDimension = useCallback((dimId: string) => {
        setDimensionOptions(prev =>
            prev.map(item => (item.id === dimId ? { ...item, disabled: !item.disabled } : item))
        )
    }, [])

    const applyPreset = useCallback((preset: string) => {
        switch (preset) {
            case 'rail':
                setTransportTypes(prev =>
                    prev.map(item => ({ ...item, disabled: ![0, 1, 3].includes(item.id) }))
                )
                setDimensionOptions(prev => prev.map(item => ({ ...item, disabled: false })))
                break
            case 'overworld':
                setTransportTypes(prev => prev.map(item => ({ ...item, disabled: false })))
                setDimensionOptions(prev =>
                    prev.map(item => ({ ...item, disabled: item.id !== 'OVERWORLD' }))
                )
                break
            default:
                setTransportTypes(prev => prev.map(item => ({ ...item, disabled: false })))
                setDimensionOptions(prev => prev.map(item => ({ ...item, disabled: false })))
                break
        }
    }, [])

    const searchButtonLabel = useMemo<string>(() => {
        if (isLoading) return t('transportPage.planning')
        return getBannedTypes.length + getBannedDims.length === 0
            ? t('transportPage.query')
            : t('transportPage.advancedQuery')
    }, [isLoading, getBannedTypes.length, getBannedDims.length, t])

    const stationMap = useMemo<Map<string | number, ApiStation>>(
        () => new Map(stations.map(station => [station.id, station])),
        [stations]
    )

    const getStationName = useCallback(
        (stationId: string | number, currentLocale: string): string | number => {
            const station = stationMap.get(stationId)
            if (!station) return stationId
            return currentLocale === 'en'
                ? station.name_en || station.name
                : station.name || station.name_en || stationId
        },
        [stationMap]
    )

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

    function closeOnOutsideClick(event: MouseEvent<HTMLDivElement>): void {
        const target = event.target as HTMLElement
        if (target.classList.contains('options-popup-overlay')) {
            closeOptions()
        }
    }

    return {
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
        handleStartFocus: () => setShowStartSuggestions(true),
        handleEndFocus: () => setShowEndSuggestions(true),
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
    }
}
