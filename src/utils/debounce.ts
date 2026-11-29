export interface DebouncedFunction<TArgs extends unknown[]> {
    (...args: TArgs): void
    cancel(): void
}

export function debounce<TArgs extends unknown[]>(
    fn: (...args: TArgs) => void,
    waitMs: number
): DebouncedFunction<TArgs> {
    let timer: ReturnType<typeof setTimeout> | undefined

    const wrapped = (...args: TArgs): void => {
        if (timer !== undefined) {
            clearTimeout(timer)
        }
        timer = setTimeout(() => {
            timer = undefined
            fn(...args)
        }, waitMs)
    }

    wrapped.cancel = (): void => {
        if (timer !== undefined) {
            clearTimeout(timer)
            timer = undefined
        }
    }

    return wrapped
}
