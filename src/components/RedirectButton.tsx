import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import './RedirectButton.css'

export interface RedirectButtonProps {
    textColor?: string
}

export function RedirectButton({ textColor = 'var(--text-main)' }: RedirectButtonProps) {
    const { t } = useTranslation()

    return (
        <Link className="redirect-button" to="/" style={{ color: textColor }}>
            <span className="redirect-button__arrow" aria-hidden="true">
                &lt;
            </span>
            <span>{t('common.backHome')}</span>
        </Link>
    )
}

export default RedirectButton
