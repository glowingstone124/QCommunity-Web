import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import './NotFoundPage.css'

export function NotFoundPage() {
    const { t } = useTranslation()

    return (
        <div className="not-found">
            <h1>{t('notFoundPage.title')}</h1>
            <p className="description">{t('notFoundPage.description')}</p>
            <UiButton variant="tonal" size="lg" icon="arrow_back" to="/">
                {t('notFoundPage.home')}
            </UiButton>
        </div>
    )
}

export default NotFoundPage
