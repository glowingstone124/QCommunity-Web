import type { ReactNode } from 'react'
import './UiStatGrid.css'

export interface UiStatGridProps {
    columns?: 'auto' | 2 | 3 | 4 | '2' | '3' | '4'
    className?: string
    children: ReactNode
}

export function UiStatGrid({ columns = 'auto', className = '', children }: UiStatGridProps) {
    return (
        <section
            className={['ui-stat-grid', `ui-stat-grid--cols-${columns}`, className]
                .filter(Boolean)
                .join(' ')}
        >
            {children}
        </section>
    )
}

export default UiStatGrid
