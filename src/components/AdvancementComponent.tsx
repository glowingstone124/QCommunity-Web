import { useTranslation } from 'react-i18next'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import './AdvancementComponent.css'

export interface AdvancementItem {
    id: number
    name: string
    description: string
}

export interface AdvancementComponentProps {
    advancement: AdvancementItem
    status?: 'completed' | 'pending'
}

export function AdvancementComponent({
    advancement,
    status = 'pending',
}: AdvancementComponentProps) {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()

    return (
        <article className={`advancement-card ${status}`}>
            <div className="card-status">
                {isModernUi ? (
                    <span className="material-symbols-rounded" aria-hidden="true">
                        {status === 'completed' ? 'check_circle' : 'schedule'}
                    </span>
                ) : null}
                <span>
                    {status === 'completed'
                        ? t('advancementPage.completed')
                        : t('advancementPage.pending')}
                </span>
            </div>
            <div className="card-copy">
                <h2>{advancement.name}</h2>
                <p>{advancement.description}</p>
            </div>
        </article>
    )
}

export default AdvancementComponent
