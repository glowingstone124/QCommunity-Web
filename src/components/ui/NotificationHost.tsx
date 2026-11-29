import { useTranslation } from 'react-i18next'
import { useNotificationStore } from '../../stores/notification.ts'
import './NotificationHost.css'

export function NotificationHost() {
    const { notifications, remove } = useNotificationStore()
    const { t } = useTranslation()

    if (!notifications.length) {
        return <div className="ui-toast-stack" aria-live="polite" />
    }

    return (
        <div className="ui-toast-stack" aria-live="polite">
            {notifications.map((item) => (
                <div
                    key={item.id}
                    className={`ui-toast ui-toast--${item.type}`}
                    role={item.type === 'error' ? 'alert' : 'status'}
                >
                    <span>{item.message}</span>
                    <button
                        type="button"
                        className="ui-toast__close"
                        aria-label={t('common.cancel')}
                        onClick={() => remove(item.id)}
                    >
                        ×
                    </button>
                </div>
            ))}
        </div>
    )
}

export default NotificationHost
