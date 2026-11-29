import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import { M3_EXPRESSIVE_SHAPES, buildExpressiveTiles } from '@/utils/m3ExpressiveShapes.js'
import './HomeExpressiveBackdrop.css'

export interface HomeExpressiveBackdropProps {
    paused?: boolean
}

interface ExpressiveTile {
    id: string | number
    col: number
    colSpan: number
    row: number
    rowSpan: number
    order: number
    initialRotation: number
    morphStepRotation: number
    tone: string
    cycle: string[]
    mobileHidden?: boolean
    accentMotif?: 'ring' | 'dot' | 'cross' | string
}

function isReducedMotionPreferred(): boolean {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function HomeExpressiveBackdrop({ paused = false }: HomeExpressiveBackdropProps) {
    const { effectiveHomeSeedHex, resolvedTheme } = useUiPreferences()
    const tiles = useMemo<ExpressiveTile[]>(() => buildExpressiveTiles() as ExpressiveTile[], [])
    const [tileSteps, setTileSteps] = useState<number[]>(() => tiles.map(() => 0))
    const [morphWave, setMorphWave] = useState<number>(0)
    const morphTickRef = useRef<number>(0)
    const didMountThemeRef = useRef<boolean>(false)

    useEffect(() => {
        if (!didMountThemeRef.current) {
            didMountThemeRef.current = true
            return
        }
        const frame = window.requestAnimationFrame(() => {
            setMorphWave(prev => prev + 1)
            if (!paused && !isReducedMotionPreferred()) {
                setTileSteps(prev => prev.map(step => step + 1))
            }
        })
        return () => window.cancelAnimationFrame(frame)
    }, [effectiveHomeSeedHex, resolvedTheme, paused])

    useEffect(() => {
        if (typeof window === 'undefined') return
        let timer = 0

        function syncAmbientTimer(): void {
            if (timer) {
                window.clearInterval(timer)
                timer = 0
            }
            if (paused || isReducedMotionPreferred()) return
            if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
            timer = window.setInterval(() => {
                if (paused || isReducedMotionPreferred()) return
                if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
                morphTickRef.current += 1
                const tick = morphTickRef.current
                const indices = [
                    (tick * 3) % tiles.length,
                    (tick * 3 + 5) % tiles.length,
                    (tick * 3 + 9) % tiles.length,
                ]
                setTileSteps(prev => {
                    const next = [...prev]
                    for (const index of indices) {
                        next[index] = (next[index] || 0) + 1
                    }
                    return next
                })
            }, 3800)
        }

        syncAmbientTimer()
        document.addEventListener('visibilitychange', syncAmbientTimer)
        return () => {
            if (timer) window.clearInterval(timer)
            document.removeEventListener('visibilitychange', syncAmbientTimer)
        }
    }, [paused, tiles.length])

    return (
        <div
            className="expressive-backdrop"
            data-motion-paused={String(paused)}
            data-morph-wave={String(morphWave)}
            data-testid="home-expressive-backdrop"
            aria-hidden="true"
        >
            <div className="expressive-grid">
                {tiles.map((tile, index) => {
                    const step = tileSteps[index] || 0
                    const rotation = tile.initialRotation + step * tile.morphStepRotation
                    const shapeName = tile.cycle[step % tile.cycle.length]
                    const path =
                        (M3_EXPRESSIVE_SHAPES as Record<string, string>)[shapeName] ||
                        M3_EXPRESSIVE_SHAPES.squircle
                    const tileClassName = [
                        'expressive-tile',
                        `tone--${tile.tone}`,
                        tile.mobileHidden ? 'expressive-tile--mobile-hide' : '',
                    ]
                        .filter(Boolean)
                        .join(' ')
                    const tileStyle = {
                        gridColumn: `${tile.col} / span ${tile.colSpan}`,
                        gridRow: `${tile.row} / span ${tile.rowSpan}`,
                        '--tile-order': String(tile.order),
                        '--tile-rotation': `${rotation}deg`,
                    } as CSSProperties
                    const pathStyle = {
                        '--shape-path': `path('${path}')`,
                    } as CSSProperties

                    return (
                        <div key={tile.id} className={tileClassName} style={tileStyle}>
                            <svg
                                className="expressive-shape-svg"
                                viewBox="0 0 100 100"
                                focusable="false"
                            >
                                <path className="expressive-shape-path" d={path} style={pathStyle} />
                                {tile.accentMotif === 'ring' ? (
                                    <circle
                                        cx="50"
                                        cy="50"
                                        r="17"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="3.2"
                                        className="expressive-motif"
                                    />
                                ) : tile.accentMotif === 'dot' ? (
                                    <circle
                                        cx="50"
                                        cy="50"
                                        r="9"
                                        fill="currentColor"
                                        className="expressive-motif"
                                    />
                                ) : tile.accentMotif === 'cross' ? (
                                    <g fill="currentColor" className="expressive-motif">
                                        <rect x="46.5" y="34" width="7" height="32" rx="3.5" />
                                        <rect x="34" y="46.5" width="32" height="7" rx="3.5" />
                                    </g>
                                ) : null}
                            </svg>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

export default HomeExpressiveBackdrop
