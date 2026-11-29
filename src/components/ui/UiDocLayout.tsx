import type { ReactNode } from 'react'
import './UiDocLayout.css'

export interface UiDocLayoutProps {
    navLabel: string
    sidebarTitle?: string
    wideContent?: boolean
    className?: string
    sidebarHeader?: ReactNode
    mobileToolbar?: ReactNode
    sidebar?: ReactNode
    footer?: ReactNode
    children: ReactNode
}

export function UiDocLayout({
    navLabel,
    sidebarTitle = '',
    wideContent = false,
    className = '',
    sidebarHeader,
    mobileToolbar,
    sidebar,
    footer,
    children,
}: UiDocLayoutProps) {
    return (
        <div className={['ui-doc-layout', 'page-shell', className].filter(Boolean).join(' ')}>
            <aside className="ui-doc-sidebar">
                {sidebarTitle || sidebarHeader ? (
                    <div className="ui-doc-sidebar__header">
                        {sidebarHeader ?? <h2>{sidebarTitle}</h2>}
                    </div>
                ) : null}

                {mobileToolbar ? (
                    <div className="ui-doc-sidebar__mobile-toolbar">{mobileToolbar}</div>
                ) : null}

                <nav className="ui-doc-sidebar__nav" aria-label={navLabel}>
                    {sidebar}
                </nav>
            </aside>

            <div className={`ui-doc-main${wideContent ? ' ui-doc-main--wide' : ''}`}>
                {children}
                {footer ? <footer className="ui-doc-footer">{footer}</footer> : null}
            </div>
        </div>
    )
}

export default UiDocLayout
