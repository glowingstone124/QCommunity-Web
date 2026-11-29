import { useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import UiPageHeader from '@/components/ui/UiPageHeader.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import './SponsorsPage.css'

interface ContributorItem {
    name: string
    roles: string[]
}

const CONTRIBUTORS: ContributorItem[] = [
    { name: 'glowingstone124', roles: ['QAPI3', 'QPlugin', 'Web'] },
    { name: 'MineCreeper2086', roles: ['QPlugin', 'Web'] },
    { name: 'Adam Gu', roles: ['QAPI3', 'Web'] },
    { name: '0x0025 (Code Verse)', roles: ['赞助'] },
    { name: 'CHJWOS_', roles: ['赞助'] },
    { name: 'mcjiangshi56', roles: ['赞助'] },
    { name: 'QiuZhi__', roles: ['赞助'] },
]

const ROLE_CLASS_MAP: Record<string, string> = {
    QAPI3: 'api',
    QPlugin: 'plugin',
    Web: 'web',
    赞助: 'sponsor',
}

export function SponsorsPage() {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()
    const [showDeclaration, setShowDeclaration] = useState<boolean>(false)

    const roleLabel = (role: string): string =>
        role === '赞助' ? t('sponsorsPage.sponsor') : role

    return (
        <div className="sponsors-page page-shell">
            <UiPageHeader
                title={t('sponsorsPage.title')}
                subtitle={t('sponsorsPage.description')}
                actions={
                    <div className="hero-actions">
                        <UiButton
                            variant="filled"
                            icon="favorite"
                            trailingIcon="open_in_new"
                            href="https://afdian.com/a/glowingstone124"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            {t('sponsorsPage.support')}
                        </UiButton>
                        <UiButton variant="tonal" icon="arrow_back" to="/">
                            {t('sponsorsPage.backHome')}
                        </UiButton>
                    </div>
                }
            />

            <section className="credits" aria-labelledby="credits-title">
                <div className="section-heading">
                    <div>
                        <h2 id="credits-title">{t('sponsorsPage.contributors')}</h2>
                        <p>{t('sponsorsPage.contributorsDescription')}</p>
                    </div>
                </div>

                <a
                    className="artist-row"
                    href="https://space.bilibili.com/152309938"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    {isModernUi ? <md-ripple /> : null}
                    <img src="/images/miaokuli-avatar.jpg" alt={t('sponsorsPage.artistAlt')} />
                    <span className="artist-copy">
                        <strong>苗库里</strong>
                        <span className="artist-projects">
                            <small>{t('sponsorsPage.artistProject')}</small>
                            <small>Pixel Fantasia</small>
                        </span>
                    </span>
                    <span className="visit" aria-hidden="true">
                        <span>{t('sponsorsPage.visit')}</span>
                        {isModernUi ? (
                            <span className="material-symbols-rounded" aria-hidden="true">
                                open_in_new
                            </span>
                        ) : (
                            <span aria-hidden="true">↗</span>
                        )}
                    </span>
                </a>

                <div className="contributor-list">
                    {CONTRIBUTORS.map((person, index) => (
                        <article
                            key={person.name}
                            className="contributor-row"
                            style={{ '--row-index': index } as CSSProperties}
                        >
                            <h3>{person.name}</h3>
                            <div className="roles">
                                {person.roles.map((role) => (
                                    <span
                                        key={role}
                                        className={`role ${ROLE_CLASS_MAP[role] || ''}`}
                                    >
                                        {roleLabel(role)}
                                    </span>
                                ))}
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            <section className="declaration-section">
                <button
                    type="button"
                    className="declaration-toggle"
                    aria-expanded={showDeclaration}
                    aria-controls="contribution-declaration"
                    onClick={() => setShowDeclaration((prev) => !prev)}
                >
                    {isModernUi ? <md-ripple /> : null}
                    <span>{t('sponsorsPage.declaration')}</span>
                    {isModernUi ? (
                        <span
                            className={`material-symbols-rounded declaration-chevron${showDeclaration ? ' is-open' : ''}`}
                            aria-hidden="true"
                        >
                            expand_more
                        </span>
                    ) : (
                        <span aria-hidden="true">{showDeclaration ? '−' : '+'}</span>
                    )}
                </button>
                {showDeclaration ? (
                    <div id="contribution-declaration" className="declaration-content" data-selectable="">
                        <p>{t('sponsorsPage.declarationBody')}</p>
                    </div>
                ) : null}
            </section>
        </div>
    )
}

export default SponsorsPage
