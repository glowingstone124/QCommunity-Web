import { createSignal, useSignal } from './signals.ts'

export const currentPageSignal = createSignal<string>('QHub')

export function setPageTitle(name: string): void {
    const formatted: string = name ? `QHub | ${name}` : 'QHub'
    currentPageSignal.value = formatted
    if (typeof document !== 'undefined') {
        document.title = formatted
    }
}

export function usePageStore() {
    const currentPage = useSignal(currentPageSignal)
    return {
        currentPage,
        setPage: setPageTitle,
    }
}
