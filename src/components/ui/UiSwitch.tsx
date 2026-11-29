import { useEffect, useRef } from 'react'
import { useUiPreferences } from '../../composables/useUiPreferences.ts'
import './UiSwitch.css'

export interface UiSwitchProps {
    checked: boolean
    onChange: (nextValue: boolean) => void
    disabled?: boolean
    label?: string
    statusText?: string
    ariaLabel?: string
    size?: 'default' | 'compact'
    className?: string
}

export function UiSwitch({
    checked,
    onChange,
    disabled = false,
    label = '',
    statusText = '',
    ariaLabel = '',
    size = 'default',
    className = '',
}: UiSwitchProps) {
    const { isModernUi } = useUiPreferences()
    const mdSwitchRef = useRef<HTMLElement & { selected?: boolean; disabled?: boolean }>(null)
    const onChangeRef = useRef(onChange)

    useEffect(() => {
        onChangeRef.current = onChange
    }, [onChange])

    useEffect(() => {
        const node = mdSwitchRef.current
        if (!node || !isModernUi) return
        node.selected = checked
        node.disabled = disabled
    }, [checked, disabled, isModernUi])

    useEffect(() => {
        const node = mdSwitchRef.current
        if (!node || !isModernUi) return
        const handleChange = (event: Event) => {
            const target = event.target as (HTMLElement & { selected?: boolean }) | null
            onChangeRef.current(Boolean(target?.selected))
        }
        node.addEventListener('change', handleChange)
        return () => {
            node.removeEventListener('change', handleChange)
        }
    }, [isModernUi])

    const accessibleLabel = ariaLabel || label || statusText

    return (
        <label
            className={[
                'ui-switch',
                `is-${size}`,
                checked ? 'is-checked' : '',
                disabled ? 'is-disabled' : '',
                className,
            ]
                .filter(Boolean)
                .join(' ')}
        >
            {label || statusText ? (
                <span className="ui-switch-copy">
                    {label ? <span className="ui-switch-label">{label}</span> : null}
                    {statusText ? <span className="ui-switch-status">{statusText}</span> : null}
                </span>
            ) : null}
            <span className="ui-switch-control">
                {isModernUi ? (
                    <md-switch
                        ref={mdSwitchRef}
                        className={size === 'compact' ? 'ui-md-switch is-compact' : 'ui-md-switch'}
                        selected={checked || undefined}
                        disabled={disabled || undefined}
                        aria-label={accessibleLabel}
                        icons
                        show-only-selected-icon
                    />
                ) : (
                    <input
                        type="checkbox"
                        role="switch"
                        className="ui-switch-input"
                        checked={checked}
                        aria-checked={checked}
                        aria-label={accessibleLabel}
                        disabled={disabled}
                        onChange={(event) => onChange(Boolean(event.target.checked))}
                    />
                )}
            </span>
        </label>
    )
}

export default UiSwitch
