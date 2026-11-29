import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import UiPageHeader from '@/components/ui/UiPageHeader.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { notificationActions } from '@/stores/notification.ts'
import '@/views/MessageView.css'

const MESSAGE_DOWNLOAD_URL = 'https://api.glowingstone.cn/qo/msglist/public'
const POLLING_INTERVAL = 3000

interface RawChatMessage {
    message?: unknown
    from?: unknown
    sender?: unknown
    time?: unknown
    images?: unknown
}

interface NormalizedChatMessage {
    content: string
    images: string[]
    sender: string
    senderTooltip: string
    source: 'game' | 'system' | 'community'
    time: number
}

function getMessageType(from: unknown): 'game' | 'system' | 'community' {
    switch (Number(from)) {
        case 1:
            return 'game'
        case 2:
            return 'system'
        default:
            return 'community'
    }
}

function parseRawMessage(rawMessage: unknown): RawChatMessage {
    if (typeof rawMessage !== 'string') {
        return (rawMessage as RawChatMessage) || {}
    }
    try {
        return JSON.parse(rawMessage) as RawChatMessage
    } catch {
        return {
            message: rawMessage,
            from: 2,
            sender: 'System',
            time: Date.now(),
        }
    }
}

function normalizePayload(payload: unknown): unknown[] {
    if (Array.isArray(payload)) return payload
    if (
        payload &&
        typeof payload === 'object' &&
        Array.isArray((payload as { messages?: unknown[] }).messages)
    ) {
        return (payload as { messages: unknown[] }).messages
    }
    return []
}

function normalizeImageUrls(images: unknown): string[] {
    if (!Array.isArray(images)) return []
    const normalized: string[] = []
    for (const value of images) {
        if (typeof value !== 'string' || value.length > 2048) continue
        try {
            const url = new URL(value)
            if (
                (url.protocol === 'http:' || url.protocol === 'https:') &&
                !normalized.includes(url.href)
            ) {
                normalized.push(url.href)
            }
        } catch {
            // Ignore malformed links supplied by older or third-party chat clients.
        }
        if (normalized.length >= 8) break
    }
    return normalized
}

export function MessagePage() {
    const { i18n, t } = useTranslation()
    const locale = i18n.language || 'zh'

    const messageContainerRef = useRef<HTMLDivElement | null>(null)
    const shouldStickToBottomRef = useRef<boolean>(true)
    const usernameCacheRef = useRef<Map<unknown, string>>(new Map())
    const pollingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
    const mountedRef = useRef<boolean>(true)

    const [messageList, setMessageList] = useState<NormalizedChatMessage[]>([])
    const [messageInput, setMessageInput] = useState<string>('')
    const [loading, setLoading] = useState<boolean>(true)
    const [fetchError, setFetchError] = useState<string>('')
    const [loginstat, setLoginstat] = useState<boolean>(false)
    const [sendButtonDisabled, setSendButtonDisabled] = useState<boolean>(false)

    const getUsername = useCallback(
        async (sender: unknown): Promise<string> => {
            const cache = usernameCacheRef.current
            if (cache.has(sender)) {
                return cache.get(sender) || t('messagesPage.notRegistered')
            }
            try {
                const response = await fetch(
                    `https://api.qoriginal.vip/qo/download/name?qq=${String(sender)}`
                )
                const data = (await response.json()) as { code?: number; username?: string }
                const username =
                    data.code === 1
                        ? t('messagesPage.notRegistered')
                        : data.username || t('messagesPage.notRegistered')
                cache.set(sender, username)
                return username
            } catch (error) {
                console.error('Error fetching username:', error)
                return t('messagesPage.notRegistered')
            }
        },
        [t]
    )

    const normalizeMessage = useCallback(
        async (rawMessage: unknown): Promise<NormalizedChatMessage> => {
            const message = parseRawMessage(rawMessage) || {}
            const messageType = getMessageType(message.from)
            let senderName = String(message.sender || 'Unknown')
            let senderTooltip = senderName

            if (Number(message.from) === 0) {
                senderName = await getUsername(message.sender)
                senderTooltip = String(message.sender || '')
            }

            return {
                content: String(message.message ?? ''),
                images: normalizeImageUrls(message.images),
                sender: senderName,
                senderTooltip,
                source: messageType,
                time: Number(message.time) || Date.now(),
            }
        },
        [getUsername]
    )

    const getMsgList = useCallback(async () => {
        const container = messageContainerRef.current
        const atBottom = container
            ? container.scrollHeight - container.scrollTop - container.clientHeight < 24
            : true
        shouldStickToBottomRef.current = atBottom

        try {
            const response = await fetch(MESSAGE_DOWNLOAD_URL)
            const data = (await response.json()) as unknown
            const rawMessages = normalizePayload(data)
            const normalized = await Promise.all(rawMessages.map(normalizeMessage))
            if (!mountedRef.current) return
            setMessageList(normalized)
            setFetchError('')
            setLoading(false)
        } catch (error) {
            console.error('Error fetching messages:', error)
            if (mountedRef.current) {
                setFetchError(t('messagesPage.loadFailed'))
                setLoading(false)
            }
        }
    }, [normalizeMessage, t])

    useEffect(() => {
        if (shouldStickToBottomRef.current && messageContainerRef.current) {
            messageContainerRef.current.scrollTop = messageContainerRef.current.scrollHeight
        }
    }, [messageList])

    useEffect(() => {
        mountedRef.current = true
        const token = localStorage.getItem('token') || ''

        void fetch('https://api.qoriginal.vip/qo/authorization/account', {
            headers: { token },
        })
            .then((res) => res.json() as Promise<{ error?: number }>)
            .then((data) => {
                if (mountedRef.current) {
                    setLoginstat(!(data.error === 3 || data.error === 1))
                }
            })
            .catch(() => {
                if (mountedRef.current) {
                    setLoginstat(false)
                }
            })

        void Promise.resolve().then(() => {
            if (mountedRef.current) {
                void getMsgList()
            }
        })
        pollingTimerRef.current = setInterval(() => void getMsgList(), POLLING_INTERVAL)

        return () => {
            mountedRef.current = false
            if (pollingTimerRef.current !== null) {
                clearInterval(pollingTimerRef.current)
                pollingTimerRef.current = null
            }
        }
    }, [getMsgList])

    const sendMessage = async () => {
        const content = messageInput.trim()
        if (!content || sendButtonDisabled) return
        setSendButtonDisabled(true)
        try {
            const response = await fetch(
                'https://api.qoriginal.vip/qo/authorization/message/upload',
                {
                    headers: {
                        'Content-Type': 'application/json',
                        token: localStorage.getItem('token') || '',
                    },
                    method: 'POST',
                    body: JSON.stringify({
                        message: content,
                        timestamp: Date.now(),
                    }),
                }
            )
            const data = (await response.json()) as { code?: number }
            if (data.code === 1) {
                notificationActions.warning(t('messagesPage.relogin'))
                return
            }
            setMessageInput('')
            await getMsgList()
        } catch (error) {
            const err = error as Error
            console.error('Error sending message:', err)
            notificationActions.error(err.message)
        } finally {
            if (mountedRef.current) {
                setSendButtonDisabled(false)
            }
        }
    }

    const formatMessageContent = (content: string): string =>
        String(content ?? '')
            .replace(/\[CQ:image,file=.*?\]/g, `[${t('messagesPage.image')}]`)
            .replace(/\[CQ:reply.*?\]/g, `[${t('messagesPage.reply')}]`)
            .replace(/\[CQ:video.*?\]/g, `[${t('messagesPage.video')}]`)
            .replace(/\[CQ:at.*?\]/g, '[@]')
            .replace(/\[CQ:markdown.*?\]/g, `[${t('messagesPage.markdown')}]`)

    const formatMessageTime = (timestamp: number): string =>
        new Date(timestamp).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US')

    return (
        <div className="messages-page" style={{ height: '100%' }}>
            <div className="chat page-shell">
                <UiPageHeader
                    title={t('messagesPage.title')}
                    badge={loginstat ? t('messagesPage.connected') : t('messagesPage.loggedOut')}
                    divider={false}
                />

                <div className="chat-body">
                    {loginstat ? (
                        <div ref={messageContainerRef} className="message-container">
                            {loading ? (
                                <UiStatePanel state="loading" message={t('messagesPage.loading')} />
                            ) : fetchError ? (
                                <UiStatePanel state="error" message={fetchError} />
                            ) : !messageList.length ? (
                                <UiStatePanel
                                    state="empty"
                                    icon="forum"
                                    message={t('messagesPage.empty')}
                                />
                            ) : (
                                messageList.map((message, index) => (
                                    <div
                                        key={`${message.time}-${index}`}
                                        className={`message-bubble source-${message.source}`}
                                    >
                                        <div className="message-header">
                                            <div className="sender-block">
                                                <span
                                                    className="sender-name"
                                                    title={message.senderTooltip}
                                                >
                                                    {message.sender}
                                                </span>
                                                <span className="source-label">
                                                    {t(`messagesPage.${message.source}`)}
                                                </span>
                                            </div>
                                            <time className="message-time">
                                                {formatMessageTime(message.time)}
                                            </time>
                                        </div>
                                        <p className="message-content">
                                            {formatMessageContent(message.content)}
                                        </p>
                                        {message.images.length ? (
                                            <div className="message-images">
                                                {message.images.map((imageUrl, imageIndex) => (
                                                    <a
                                                        key={imageUrl}
                                                        href={imageUrl}
                                                        className="message-image-link"
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        aria-label={t('messagesPage.openImage', {
                                                            index: imageIndex + 1,
                                                        })}
                                                    >
                                                        <img
                                                            src={imageUrl}
                                                            alt={t('messagesPage.imageAlt', {
                                                                index: imageIndex + 1,
                                                            })}
                                                            className="message-image"
                                                            loading="lazy"
                                                            referrerPolicy="no-referrer"
                                                        />
                                                    </a>
                                                ))}
                                            </div>
                                        ) : null}
                                    </div>
                                ))
                            )}
                        </div>
                    ) : (
                        <div className="message-container empty">
                            <UiStatePanel
                                state="info"
                                icon="lock"
                                title={t('messagesPage.loggedOut')}
                                message={t('messagesPage.loginRequired')}
                                actionLabel={t('fortunePage.loginNow')}
                                actionTo="/login"
                            />
                        </div>
                    )}
                </div>

                <div className="composer">
                    <div className="input-container">
                        <input
                            className="message-input"
                            aria-label={t('messagesPage.placeholder')}
                            placeholder={t('messagesPage.placeholder')}
                            enterKeyHint="send"
                            value={messageInput}
                            onChange={(event) => setMessageInput(event.target.value)}
                            onKeyDown={(event) => {
                                if (!event.nativeEvent.isComposing && event.key === 'Enter') {
                                    void sendMessage()
                                }
                            }}
                        />
                        <UiButton
                            variant="filled"
                            icon="send"
                            loading={sendButtonDisabled}
                            disabled={sendButtonDisabled}
                            onClick={() => void sendMessage()}
                        >
                            {sendButtonDisabled
                                ? t('messagesPage.sending')
                                : t('messagesPage.send')}
                        </UiButton>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default MessagePage
