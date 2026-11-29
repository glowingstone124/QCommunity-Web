import type { AriaRole, ReactNode } from 'react'
import type { To } from 'react-router-dom'
import { useUiPreferences } from '../../composables/useUiPreferences.ts'
import UiButton, { type UiButtonVariant } from './UiButton.tsx'
import './UiStatePanel.css'

export interface UiStatePanelProps {
    state?: 'loading' | 'empty' | 'error' | 'info'
    title?: string
    message?: string
    icon?: string
    compact?: boolean
    role?: AriaRole
    actionLabel?: string
    actionTo?: To | null
    actionVariant?: UiButtonVariant
    onAction?: () => void
    actions?: ReactNode
    className?: string
    children?: ReactNode
}

export function UiStatePanel({
    state = 'info',
    title = '',
    message = '',
    icon = '',
    compact = false,
    role: roleProp,
    actionLabel = '',
    actionTo = null,
    actionVariant = 'tonal',
    onAction,
    actions,
    className = '',
    children,
}: UiStatePanelProps) {
    const { isModernUi } = useUiPreferences()

    const role = roleProp ?? (state === 'error' ? 'alert' : state === 'loading' ? 'status' : undefined)
    const ariaLive = state === 'loading' ? 'polite' : undefined

    return (
        <section
            className={[
                'ui-state-panel',
                `ui-state-panel--${state}`,
                compact ? 'ui-state-panel--compact' : '',
                className,
            ]
                .filter(Boolean)
                .join(' ')}
            role={role}
            aria-live={ariaLive}
        >
            <div className="ui-state-panel__body">
                {state === 'loading' && isModernUi ? (
                    <md-circular-progress
                        indeterminate
                        aria-label={message || title || undefined}
                        className="ui-state-panel__progress"
                    />
                ) : state === 'loading' ? (
                    <span className="ui-state-panel__classic-spinner" aria-hidden="true" />
                ) : (icon || state === 'error') && isModernUi ? (
                    <span className="material-symbols-rounded ui-state-panel__icon" aria-hidden="true">
                        {icon || 'error_outline'}
                    </span>
                ) : null}

                <div className="ui-state-panel__copy">
                    {title ? <h2 className="ui-state-panel__title">{title}</h2> : null}
                    {message ? <p className="ui-state-panel__message">{message}</p> : null}
                    {children}
                </div>
            </div>

            {actionLabel || actions ? (
                <div className="ui-state-panel__actions">
                    {actions ?? (
                        <UiButton
                            variant={actionVariant}
                            to={actionTo || undefined}
                            onClick={!actionTo ? onAction : undefined}
                        >
                            {actionLabel}
                        </UiButton>
                    )}
                </div>
            ) : null}
        </section>
    )
}

export default UiStatePanel
