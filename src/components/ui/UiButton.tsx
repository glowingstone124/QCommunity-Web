import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type To } from 'react-router-dom'
import { useUiPreferences } from '../../composables/useUiPreferences.ts'
import './UiButton.css'

export type UiButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger'
export type UiButtonSize = 'sm' | 'md' | 'lg'

export interface UiButtonProps {
    variant?: UiButtonVariant
    size?: UiButtonSize
    type?: 'button' | 'submit' | 'reset'
    to?: To | null
    href?: string
    target?: string
    rel?: string
    icon?: string
    trailingIcon?: string
    loading?: boolean
    disabled?: boolean
    pressed?: boolean
    fullWidth?: boolean
    ariaLabel?: string
    className?: string
    id?: string
    title?: string
    style?: React.CSSProperties
    children?: ReactNode
    onClick?: React.MouseEventHandler<HTMLElement>
}

export function UiButton({
    variant = 'filled',
    size = 'md',
    type = 'button',
    to = null,
    href = '',
    target,
    rel,
    icon = '',
    trailingIcon = '',
    loading = false,
    disabled = false,
    pressed,
    fullWidth = false,
    ariaLabel,
    className = '',
    children,
    ...rest
}: UiButtonProps) {
    const { isModernUi } = useUiPreferences()
    const isInactive = disabled || loading

    const classes = [
        'ui-btn',
        `ui-btn--${variant}`,
        `ui-btn--${size}`,
        fullWidth ? 'ui-btn--full' : '',
        loading ? 'ui-btn--loading' : '',
        isInactive ? 'is-disabled' : '',
        className,
    ]
        .filter(Boolean)
        .join(' ')

    const content = (
        <>
            {isModernUi ? <md-ripple disabled={isInactive || undefined} /> : null}
            {loading && isModernUi ? (
                <md-circular-progress className="ui-btn__spinner" indeterminate aria-hidden="true" />
            ) : loading ? (
                <span className="ui-btn__classic-spinner" aria-hidden="true" />
            ) : icon && isModernUi ? (
                <span className="material-symbols-rounded ui-btn__icon" aria-hidden="true">
                    {icon}
                </span>
            ) : null}
            <span className="ui-btn__label">{children}</span>
            {trailingIcon && isModernUi && !loading ? (
                <span
                    className="material-symbols-rounded ui-btn__icon ui-btn__icon--trailing"
                    aria-hidden="true"
                >
                    {trailingIcon}
                </span>
            ) : null}
        </>
    )

    if (to) {
        return (
            <Link
                to={to}
                className={classes}
                aria-disabled={isInactive ? 'true' : undefined}
                tabIndex={isInactive ? -1 : undefined}
                aria-pressed={typeof pressed === 'boolean' ? pressed : undefined}
                aria-busy={loading ? 'true' : undefined}
                aria-label={ariaLabel}
                onClick={isInactive ? (e) => e.preventDefault() : (rest.onClick as React.MouseEventHandler<HTMLAnchorElement> | undefined)}
                id={rest.id}
                title={rest.title}
                style={rest.style}
            >
                {content}
            </Link>
        )
    }

    if (href) {
        const anchorProps: AnchorHTMLAttributes<HTMLAnchorElement> = {
            href: isInactive ? undefined : href,
            target,
            rel: target === '_blank' && !rel ? 'noopener noreferrer' : rel,
            className: classes,
            'aria-disabled': isInactive ? 'true' : undefined,
            tabIndex: isInactive ? -1 : undefined,
            'aria-pressed': typeof pressed === 'boolean' ? pressed : undefined,
            'aria-busy': loading ? 'true' : undefined,
            'aria-label': ariaLabel,
            id: rest.id,
            title: rest.title,
            style: rest.style,
            onClick: rest.onClick as React.MouseEventHandler<HTMLAnchorElement> | undefined,
        }
        return <a {...anchorProps}>{content}</a>
    }

    const buttonProps: ButtonHTMLAttributes<HTMLButtonElement> = {
        type,
        disabled: isInactive,
        className: classes,
        'aria-pressed': typeof pressed === 'boolean' ? pressed : undefined,
        'aria-busy': loading ? 'true' : undefined,
        'aria-label': ariaLabel,
        id: rest.id,
        title: rest.title,
        style: rest.style,
        onClick: rest.onClick as React.MouseEventHandler<HTMLButtonElement> | undefined,
    }
    return <button {...buttonProps}>{content}</button>
}

export default UiButton
