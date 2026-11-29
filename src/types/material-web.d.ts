import type { DetailedHTMLProps, HTMLAttributes } from 'react'

type CustomElementProps<T extends HTMLElement = HTMLElement> = DetailedHTMLProps<
    HTMLAttributes<T>,
    T
> &
    Record<string, unknown>

declare module 'react' {
    namespace JSX {
        interface IntrinsicElements {
            'md-ripple': CustomElementProps
            'md-focus-ring': CustomElementProps
            'md-elevation': CustomElementProps
            'md-divider': CustomElementProps
            'md-switch': CustomElementProps<HTMLElement & { selected?: boolean; disabled?: boolean }>
            'md-linear-progress': CustomElementProps<
                HTMLElement & { value?: number; max?: number; indeterminate?: boolean }
            >
            'md-circular-progress': CustomElementProps<
                HTMLElement & { value?: number; max?: number; indeterminate?: boolean }
            >
            'md-filled-button': CustomElementProps<HTMLElement & { disabled?: boolean; href?: string; type?: string }>
            'md-filled-tonal-button': CustomElementProps<HTMLElement & { disabled?: boolean; href?: string; type?: string }>
            'md-outlined-button': CustomElementProps<HTMLElement & { disabled?: boolean; href?: string; type?: string }>
            'md-text-button': CustomElementProps<HTMLElement & { disabled?: boolean; href?: string; type?: string }>
            'md-icon-button': CustomElementProps<HTMLElement & { disabled?: boolean; href?: string; type?: string }>
            'md-assist-chip': CustomElementProps<HTMLElement & { label?: string; disabled?: boolean; href?: string }>
            'md-filter-chip': CustomElementProps<
                HTMLElement & { label?: string; selected?: boolean; elevated?: boolean; disabled?: boolean }
            >
            'md-tabs': CustomElementProps<HTMLElement & { activeTabIndex?: number }>
            'md-primary-tab': CustomElementProps<HTMLElement & { active?: boolean; inlineIcon?: boolean }>
        }
    }
}
