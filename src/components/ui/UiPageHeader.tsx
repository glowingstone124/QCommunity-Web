import type { ReactNode } from 'react'
import './UiPageHeader.css'

export interface UiPageHeaderProps {
    title: string
    subtitle?: string
    badge?: string
    divider?: boolean
    className?: string
    actions?: ReactNode
    children?: ReactNode
}

export function UiPageHeader({
    title,
    subtitle = '',
    badge = '',
    divider = true,
    className = '',
    actions,
    children,
}: UiPageHeaderProps) {
    return (
        <header
            className={[
                'ui-page-header',
                divider ? 'ui-page-header--divider' : '',
                className,
            ]
                .filter(Boolean)
                .join(' ')}
        >
            <div className="ui-page-header__row">
                <div className="ui-page-header__copy">
                    <div className="ui-page-header__title-line">
                        <h1 className="ui-page-header__title">{title}</h1>
                        {badge ? <span className="ui-page-header__badge">{badge}</span> : null}
                    </div>
                    {subtitle ? <p className="ui-page-header__subtitle">{subtitle}</p> : null}
                </div>
                {actions ? <div className="ui-page-header__actions">{actions}</div> : null}
            </div>
            {children ? <div className="ui-page-header__below">{children}</div> : null}
        </header>
    )
}

export default UiPageHeader
