import { useEffect, useMemo, useRef } from 'react'
import { useUiPreferences } from '../../composables/useUiPreferences.ts'
import './UiTabs.css'

export interface UiTabItem {
    key: string | number
    label: string
    icon?: string
    description?: string
    badge?: string | number
    disabled?: boolean
}

export interface UiTabsProps {
    value: string | number
    items: UiTabItem[]
    onChange: (nextKey: string | number, item: UiTabItem) => void
    variant?: 'tabs' | 'chips' | 'segmented'
    ariaLabel: string
    disabled?: boolean
    autoActivate?: boolean
    className?: string
}

export function UiTabs({
    value,
    items,
    onChange,
    variant = 'tabs',
    ariaLabel,
    disabled = false,
    autoActivate = false,
    className = '',
}: UiTabsProps) {
    const { isModernUi } = useUiPreferences()
    const mdTabsRef = useRef<
        HTMLElement & { activeTabIndex?: number; autoActivate?: boolean }
    >(null)

    const itemsRef = useRef(items)
    const onChangeRef = useRef(onChange)
    const disabledRef = useRef(disabled)

    useEffect(() => {
        itemsRef.current = items
        onChangeRef.current = onChange
        disabledRef.current = disabled
    }, [items, onChange, disabled])

    const activeIndex = useMemo(() => {
        const index = items.findIndex((item) => item.key === value)
        return index >= 0 ? index : 0
    }, [items, value])

    useEffect(() => {
        const el = mdTabsRef.current
        if (!el || !isModernUi || variant !== 'tabs') return
        el.activeTabIndex = activeIndex
        el.autoActivate = autoActivate
    }, [activeIndex, autoActivate, isModernUi, variant, items.length])

    useEffect(() => {
        const el = mdTabsRef.current
        if (!el || !isModernUi || variant !== 'tabs') return
        const handleTabsChange = (event: Event) => {
            const target = event.target as (HTMLElement & { activeTabIndex?: number }) | null
            const nextIndex = Number(target?.activeTabIndex)
            const list = itemsRef.current
            if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= list.length) {
                return
            }
            const nextItem = list[nextIndex]
            if (nextItem && !disabledRef.current && !nextItem.disabled) {
                onChangeRef.current(nextItem.key, nextItem)
            }
        }
        el.addEventListener('change', handleTabsChange)
        return () => {
            el.removeEventListener('change', handleTabsChange)
        }
    }, [isModernUi, variant])

    const selectItem = (item: UiTabItem) => {
        if (disabled || item.disabled) return
        onChange(item.key, item)
    }

    return (
        <div className={['ui-tabs', `ui-tabs--${variant}`, className].filter(Boolean).join(' ')}>
            {isModernUi && variant === 'tabs' ? (
                <md-tabs
                    ref={mdTabsRef}
                    className="ui-tabs__md-tabs"
                    aria-label={ariaLabel}
                >
                    {items.map((item) => (
                        <md-primary-tab
                            key={String(item.key)}
                            className="ui-tabs__md-tab"
                            inline-icon
                            active={value === item.key || undefined}
                            disabled={disabled || Boolean(item.disabled) || undefined}
                        >
                            {item.icon ? (
                                <span
                                    slot="icon"
                                    className="material-symbols-rounded"
                                    aria-hidden="true"
                                >
                                    {item.icon}
                                </span>
                            ) : null}
                            <span className="ui-tabs__md-label">
                                {item.label}
                                {item.badge !== undefined && item.badge !== '' ? (
                                    <span className="ui-tabs__badge">{item.badge}</span>
                                ) : null}
                            </span>
                        </md-primary-tab>
                    ))}
                </md-tabs>
            ) : isModernUi && variant === 'chips' ? (
                <div className="ui-tabs__chips" role="group" aria-label={ariaLabel}>
                    {items.map((item) => {
                        const selected = value === item.key
                        const chipLabel =
                            item.badge !== undefined && item.badge !== ''
                                ? `${item.label} (${item.badge})`
                                : item.label
                        return (
                            <md-filter-chip
                                key={String(item.key)}
                                className="ui-tabs__md-chip"
                                label={chipLabel}
                                selected={selected || undefined}
                                has-selected-icon
                                disabled={disabled || Boolean(item.disabled) || undefined}
                                onClick={(event: React.MouseEvent<HTMLElement>) => {
                                    event.preventDefault()
                                    const target = event.currentTarget as HTMLElement & {
                                        selected?: boolean
                                    }
                                    if (!disabled && !item.disabled) {
                                        target.selected = true
                                        selectItem(item)
                                    }
                                }}
                            />
                        )
                    })}
                </div>
            ) : (
                <div
                    className={[
                        'ui-tabs__group',
                        !isModernUi && variant === 'tabs' ? 'is-classic-tabs' : '',
                    ]
                        .filter(Boolean)
                        .join(' ')}
                    role="group"
                    aria-label={ariaLabel}
                >
                    {items.map((item) => {
                        const isActive = value === item.key
                        return (
                            <button
                                key={String(item.key)}
                                type="button"
                                className={`ui-tabs__btn${isActive ? ' is-active' : ''}`}
                                aria-pressed={isActive}
                                disabled={disabled || Boolean(item.disabled)}
                                onClick={() => selectItem(item)}
                            >
                                {isModernUi ? (
                                    <md-ripple
                                        disabled={disabled || Boolean(item.disabled) || undefined}
                                    />
                                ) : null}
                                {isModernUi && isActive ? (
                                    <span
                                        className="material-symbols-rounded ui-tabs__check"
                                        aria-hidden="true"
                                    >
                                        check
                                    </span>
                                ) : isModernUi && item.icon ? (
                                    <span
                                        className="material-symbols-rounded ui-tabs__icon"
                                        aria-hidden="true"
                                    >
                                        {item.icon}
                                    </span>
                                ) : null}
                                <span className="ui-tabs__btn-copy">
                                    <span className="ui-tabs__btn-label">{item.label}</span>
                                    {item.description ? (
                                        <small className="ui-tabs__btn-desc">
                                            {item.description}
                                        </small>
                                    ) : null}
                                </span>
                                {item.badge !== undefined && item.badge !== '' ? (
                                    <span className="ui-tabs__badge">{item.badge}</span>
                                ) : null}
                            </button>
                        )
                    })}
                </div>
            )}
        </div>
    )
}

export default UiTabs
