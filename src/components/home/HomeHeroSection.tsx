import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import './HomeHeroSection.css'

export function HomeHeroSection() {
    const { t } = useTranslation()

    return (
        <section className="home-hero-section">
            <div className="hero-copy">
                <h1 className="hero-title">{t('homeWidgets.welcome')}</h1>
                <p className="hero-sub">{t('homeWidgets.description')}</p>
                <div className="hero-actions">
                    <Link to="/register" className="action primary">
                        {t('mainPage.register')}
                    </Link>
                    <Link to="/query" className="action ghost">
                        {t('mainPage.query')}
                    </Link>
                </div>
            </div>
        </section>
    )
}

export default HomeHeroSection
