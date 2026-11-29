import { useSyncExternalStore } from 'react'

export type SignalListener = () => void

export interface ReadableSignal<T> {
    readonly value: T
    subscribe(listener: SignalListener): () => void
}

export interface WritableSignal<T> extends ReadableSignal<T> {
    value: T
}

export function createSignal<T>(initialValue: T): WritableSignal<T> {
    let currentValue: T = initialValue
    const listeners = new Set<SignalListener>()

    return {
        get value(): T {
            return currentValue
        },
        set value(nextValue: T) {
            if (Object.is(currentValue, nextValue)) {
                return
            }
            currentValue = nextValue
            for (const listener of [...listeners]) {
                listener()
            }
        },
        subscribe(listener: SignalListener): () => void {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
    }
}

export function createComputed<T>(
    getter: () => T,
    dependencies: readonly ReadableSignal<unknown>[]
): ReadableSignal<T> {
    const listeners = new Set<SignalListener>()
    let cachedValue: T = getter()

    const recompute = (): void => {
        const nextValue: T = getter()
        if (!Object.is(cachedValue, nextValue)) {
            cachedValue = nextValue
            for (const listener of [...listeners]) {
                listener()
            }
        }
    }

    for (const dep of dependencies) {
        dep.subscribe(recompute)
    }

    return {
        get value(): T {
            cachedValue = getter()
            return cachedValue
        },
        subscribe(listener: SignalListener): () => void {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
    }
}

export function useSignal<T>(signal: ReadableSignal<T>): T {
    return useSyncExternalStore(
        signal.subscribe,
        () => signal.value,
        () => signal.value
    )
}
