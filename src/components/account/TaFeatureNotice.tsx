import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import './TaFeatureNotice.css'

export interface TaFeatureNoticeProps {
    title: string
    message: string
    actionLabel?: string
    actionRoute?: string
    onAction?: () => void
}

export function TaFeatureNotice({
    title,
    message,
    actionLabel = '',
    actionRoute = '',
    onAction,
}: TaFeatureNoticeProps) {
    const navigate = useNavigate()
    const { t } = useTranslation()

    function handleAction(): void {
        if (actionRoute) {
            navigate(actionRoute)
            return
        }
        onAction?.()
    }

    return (
        <section className="ta-notice-card" role="status">
            <span className="ta-notice-badge">{t('taAccount.badge')}</span>
            <h2 className="ta-notice-title">{title}</h2>
            <p className="ta-notice-body">{message}</p>
            <div className="ta-notice-actions">
                {actionLabel && (
                    <UiButton
                        type="button"
                        variant="filled"
                        className="ta-notice-btn"
                        onClick={handleAction}
                    >
                        {actionLabel}
                    </UiButton>
                )}
                <UiButton
                    variant="tonal"
                    href="https://qm.qq.com/q/ca25kxwf0k"
                    target="_blank"
                    rel="noopener noreferrer"
                    trailingIcon="open_in_new"
                    className="ta-notice-link"
                >
                    {t('nav.join_us_qq')}
                </UiButton>
            </div>
        </section>
    )
}

export default TaFeatureNotice
