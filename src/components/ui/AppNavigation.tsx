import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useUiPreferences } from '../../composables/useUiPreferences.ts'
import './AppNavigation.css'

export interface AppNavigationItem {
    key: string | number
    label: string
    description?: string
    path?: string
    external?: boolean
    target?: string
    current?: boolean
    hasSubmenu?: boolean
    disabled?: boolean
}

export interface AppNavigationProps {
    activeKey?: string | number | null
    ariaLabel?: string
    density?: 'header' | 'panel' | 'compact'
    orientation?: 'horizontal' | 'vertical'
    items: AppNavigationItem[]
    className?: string
    onActivate?: (item: AppNavigationItem) => void
    onClear?: (event: FocusEvent<HTMLElement> | MouseEvent<HTMLElement>) => void
    onSelect?: (item: AppNavigationItem) => void
}

export function AppNavigation({
    activeKey = null,
    ariaLabel = '',
    density = 'panel',
    orientation = 'vertical',
    items,
    className = '',
    onActivate,
    onClear,
    onSelect,
}: AppNavigationProps) {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()

    const navRef = useRef<HTMLElement>(null)
    const [hoverKey, setHoverKey] = useState<string | number | null>(null)
    const [pill, setPill] = useState<{ x: number; w: number; h: number; visible: boolean }>({
        x: 0,
        w: 0,
        h: 40,
        visible: false,
    })

    const usePill = isModernUi && density === 'header' && orientation === 'horizontal'
    const currentItem = items.find((item) => item.current)
    const targetKey = hoverKey ?? activeKey ?? currentItem?.key ?? null

    const measure = useCallback(() => {
        if (!usePill || !navRef.current || targetKey === null || targetKey === undefined) {
            setPill((prev) => (prev.visible ? { ...prev, visible: false } : prev))
            return
        }
        const keyStr = String(targetKey)
        const escaped =
            typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
                ? CSS.escape(keyStr)
                : keyStr.replace(/"/g, '\\"')
        const btn = navRef.current.querySelector<HTMLButtonElement>(
            `[data-nav-key="${escaped}"]`
        )
        if (!btn) {
            setPill((prev) => (prev.visible ? { ...prev, visible: false } : prev))
            return
        }
        const nextX = btn.offsetLeft
        const nextW = btn.offsetWidth
        const nextH = btn.offsetHeight || 40
        setPill((prev) =>
            prev.x === nextX && prev.w === nextW && prev.h === nextH && prev.visible
                ? prev
                : { x: nextX, w: nextW, h: nextH, visible: true }
        )
    }, [usePill, targetKey])

    useLayoutEffect(() => {
        measure()
    }, [measure, items])

    useEffect(() => {
        if (typeof ResizeObserver !== 'function' || !navRef.current) return
        const observer = new ResizeObserver(measure)
        observer.observe(navRef.current)
        return () => {
            observer.disconnect()
        }
    }, [measure])

    const handleItemActivate = (item: AppNavigationItem) => {
        setHoverKey(item.key)
        onActivate?.(item)
    }

    const handleNavLeave = (event: MouseEvent<HTMLElement>) => {
        setHoverKey(null)
        onClear?.(event)
    }

    const handleNavFocusOut = (event: FocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setHoverKey(null)
        }
        onClear?.(event)
    }

    return (
        <nav
            ref={navRef}
            className={[
                'app-navigation',
                `is-${orientation}`,
                `is-${density}`,
                usePill ? 'has-pill' : '',
                className,
            ]
                .filter(Boolean)
                .join(' ')}
            aria-label={ariaLabel || t('common.navigation')}
            onMouseLeave={handleNavLeave}
            onBlur={handleNavFocusOut}
        >
            {usePill ? (
                <span
                    className={[
                        'app-navigation-pill',
                        pill.visible ? 'is-visible' : '',
                        hoverKey !== null ? 'is-hover' : '',
                    ]
                        .filter(Boolean)
                        .join(' ')}
                    style={
                        {
                            '--pill-x': `${pill.x}px`,
                            '--pill-w': `${pill.w}px`,
                            '--pill-h': `${pill.h}px`,
                        } as CSSProperties
                    }
                    aria-hidden="true"
                />
            ) : null}

            {items.map((item) => {
                const isActive = activeKey === item.key
                const isPillTarget = usePill && targetKey === item.key
                return (
                    <div key={String(item.key)} className="app-navigation-entry">
                        <button
                            type="button"
                            className={[
                                'app-navigation-item',
                                isActive ? 'is-active' : '',
                                item.current ? 'is-route-current' : '',
                                isPillTarget ? 'is-pill-target' : '',
                            ]
                                .filter(Boolean)
                                .join(' ')}
                            data-nav-key={String(item.key)}
                            aria-current={item.current ? 'page' : undefined}
                            aria-expanded={item.hasSubmenu ? isActive : undefined}
                            disabled={item.disabled}
                            onClick={() => onSelect?.(item)}
                            onFocus={() => handleItemActivate(item)}
                            onMouseEnter={() => handleItemActivate(item)}
                        >
                            {isModernUi ? (
                                <md-ripple disabled={Boolean(item.disabled) || undefined} />
                            ) : null}
                            <span className="app-navigation-copy">
                                <span className="app-navigation-title">{item.label}</span>
                                {item.description ? (
                                    <span className="app-navigation-desc">{item.description}</span>
                                ) : null}
                            </span>
                            <span className="app-navigation-indicator" aria-hidden="true" />
                        </button>
                    </div>
                )
            })}
        </nav>
    )
}

export default AppNavigation
