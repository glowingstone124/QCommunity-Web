import { createSignal, useSignal } from '../utils/signals.ts'

export type NotificationType = 'success' | 'error' | 'warning' | 'info'

export interface Notification {
    id: number
    type: NotificationType
    message: string
    duration?: number
}

let nextId = 0
export const notificationsSignal = createSignal<Notification[]>([])

export const notificationActions = {
    add(type: NotificationType, message: string, duration = 3500): number {
        const id = ++nextId
        notificationsSignal.value = [...notificationsSignal.value, { id, type, message, duration }]
        if (duration > 0 && typeof window !== 'undefined') {
            window.setTimeout(() => notificationActions.remove(id), duration)
        }
        return id
    },
    remove(id: number): void {
        notificationsSignal.value = notificationsSignal.value.filter((item) => item.id !== id)
    },
    clear(): void {
        notificationsSignal.value = []
    },
    success(message: string, duration?: number): number {
        return notificationActions.add('success', message, duration)
    },
    error(message: string, duration?: number): number {
        return notificationActions.add('error', message, duration)
    },
    warning(message: string, duration?: number): number {
        return notificationActions.add('warning', message, duration)
    },
    info(message: string, duration?: number): number {
        return notificationActions.add('info', message, duration)
    },
}

export function useNotificationStore() {
    const notifications = useSignal(notificationsSignal)

    return {
        notifications,
        ...notificationActions,
    }
}
