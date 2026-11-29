import type { ReactNode } from 'react'
import { useUiPreferences } from '../../composables/useUiPreferences.ts'
import UiRollingNumber from './UiRollingNumber.tsx'
import './UiStatCard.css'

export type UiStatCardTone = 'default' | 'primary' | 'success' | 'warning' | 'error'

export interface UiStatCardProps {
    label: string
    value: string | number
    helper?: string
    icon?: string
    tone?: UiStatCardTone
    interactive?: boolean
    active?: boolean
    rolling?: boolean
    className?: string
    onSelect?: () => void
    children?: ReactNode
}

export function UiStatCard({
    label,
    value,
    helper = '',
    icon = '',
    tone = 'default',
    interactive = false,
    active = false,
    rolling = true,
    className = '',
    onSelect,
    children,
}: UiStatCardProps) {
    const { isModernUi } = useUiPreferences()

    const inner = (
        <>
            {interactive && isModernUi ? <md-ripple /> : null}
            <div className="ui-stat-card__top">
                <span className="ui-stat-card__label">{label}</span>
                {icon && isModernUi ? (
                    <span className="material-symbols-rounded ui-stat-card__icon" aria-hidden="true">
                        {icon}
                    </span>
                ) : null}
            </div>
            <strong className="ui-stat-card__value">
                {isModernUi && rolling ? <UiRollingNumber value={value} /> : value}
            </strong>
            {helper ? <span className="ui-stat-card__helper">{helper}</span> : null}
            {children}
        </>
    )

    if (interactive) {
        return (
            <button
                type="button"
                className={[
                    'ui-stat-card',
                    `ui-stat-card--${tone}`,
                    'ui-stat-card--interactive',
                    active ? 'is-active' : '',
                    className,
                ]
                    .filter(Boolean)
                    .join(' ')}
                aria-pressed={active}
                onClick={onSelect}
            >
                {inner}
            </button>
        )
    }

    return (
        <article
            className={['ui-stat-card', `ui-stat-card--${tone}`, className]
                .filter(Boolean)
                .join(' ')}
        >
            {inner}
        </article>
    )
}

export default UiStatCard
