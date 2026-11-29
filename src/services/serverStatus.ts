const API_BASE_URL: string = (
    (import.meta.env?.VITE_API_BASE_URL as string | undefined) || 'https://api.glowingstone.cn'
).replace(/\/$/, '')

export interface ServerStatusPayload {
    onlinecount?: number
    totalcount?: number
    mspt?: number
    mspt_3s?: number
    recent60?: number[]
    players?: Array<Record<string, unknown>>
    [key: string]: unknown
}

export interface ServerStatusCallbacks {
    onMessage?: (data: ServerStatusPayload) => void
    onError?: (error: unknown) => void
    onOpen?: () => void
}

export async function fetchServerStatus(
    serverId: number | string = 1
): Promise<ServerStatusPayload> {
    const response = await fetch(
        `${API_BASE_URL}/qo/download/status?id=${encodeURIComponent(serverId)}`,
        {
            headers: {
                Accept: 'application/json',
            },
            cache: 'no-store',
        }
    )

    if (!response.ok) {
        throw new Error(`Server status request failed: HTTP ${response.status}`)
    }

    return (await response.json()) as ServerStatusPayload
}

export function subscribeServerStatus(
    serverId: number | string = 1,
    { onMessage, onError, onOpen }: ServerStatusCallbacks = {}
): { close: () => void } {
    if (typeof window === 'undefined' || typeof window.EventSource === 'undefined') {
        let isTerminated = false
        const poll = async (): Promise<void> => {
            if (isTerminated) return
            try {
                const data = await fetchServerStatus(serverId)
                if (!isTerminated && onMessage) onMessage(data)
            } catch (err) {
                if (!isTerminated && onError) onError(err)
            }
        }

        void poll()
        const timer = setInterval(() => void poll(), 3000)
        return {
            close() {
                isTerminated = true
                clearInterval(timer)
            },
        }
    }

    const streamUrl = `${API_BASE_URL}/qo/download/status/stream?id=${encodeURIComponent(serverId)}`
    const eventSource = new EventSource(streamUrl)

    eventSource.onopen = () => {
        if (onOpen) onOpen()
    }

    eventSource.onmessage = (event: MessageEvent<string>) => {
        try {
            if (!event.data) return
            const parsed = JSON.parse(event.data) as ServerStatusPayload
            if (onMessage) onMessage(parsed)
        } catch (err) {
            console.error('Failed to parse status SSE event:', err)
        }
    }

    eventSource.addEventListener('status', (event: Event) => {
        try {
            const msgEvent = event as MessageEvent<string>
            if (!msgEvent.data) return
            const parsed = JSON.parse(msgEvent.data) as ServerStatusPayload
            if (onMessage) onMessage(parsed)
        } catch (err) {
            console.error('Failed to parse named status SSE event:', err)
        }
    })

    eventSource.onerror = (err: Event) => {
        if (onError) onError(err)
    }

    return {
        close() {
            eventSource.close()
        },
    }
}
