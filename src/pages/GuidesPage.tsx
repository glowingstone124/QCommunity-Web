import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import CommandReference from '@/components/guides/CommandReference.tsx'
import UiButton from '@/components/ui/UiButton.tsx'
import UiDocLayout from '@/components/ui/UiDocLayout.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import { defaultGuideId, guideItems, guideSections } from '@/data/guides.js'
import { loadGuideMarkdown } from '@/utils/guides.js'
import '@/views/GuidesViewLayout.css'
import '@/views/GuidesViewContent.css'

interface GuideEntry {
    id: string
    html?: string
    [key: string]: unknown
}

interface GuideSection {
    key: string
    items: GuideEntry[]
}

export function GuidesPage() {
    const { id } = useParams<{ id?: string }>()
    const navigate = useNavigate()
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()

    const [guide, setGuide] = useState<GuideEntry | null>(null)
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [isGuideMenuOpen, setIsGuideMenuOpen] = useState<boolean>(false)

    const allItems = guideItems as GuideEntry[]
    const allSections = guideSections as GuideSection[]

    const activeId = id || (defaultGuideId as string)
    const isCommandReference = activeId === 'commands'

    const activeGuide = useMemo(
        () => allItems.find((item) => item.id === activeId) || null,
        [activeId, allItems]
    )
    const activeGuideIndex = useMemo(
        () => allItems.findIndex((item) => item.id === activeId),
        [activeId, allItems]
    )
    const previousGuide = activeGuideIndex > 0 ? allItems[activeGuideIndex - 1] : null
    const nextGuide =
        activeGuideIndex >= 0 && activeGuideIndex < allItems.length - 1
            ? allItems[activeGuideIndex + 1]
            : null

    const localizedGuideSections = useMemo(
        () =>
            allSections.map((section) => ({
                ...section,
                title: t(
                    `guidesPage.section${section.key.charAt(0).toUpperCase()}${section.key.slice(1)}`
                ),
                items: section.items.map((item) => ({
                    ...item,
                    title: t(`guidesPage.guideTitles.${item.id}`),
                })),
            })),
        [allSections, t]
    )

    const guideTitle = useCallback(
        (item: GuideEntry | null): string => (item ? t(`guidesPage.guideTitles.${item.id}`) : ''),
        [t]
    )

    useEffect(() => {
        if (!id && defaultGuideId) {
            navigate(`/guides/${defaultGuideId}`, { replace: true })
            return undefined
        }

        let cancelled = false
        let timerId = 0

        const syncGuide = async () => {
            setIsLoading(true)
            if (isCommandReference) {
                if (!cancelled) {
                    setGuide(activeGuide)
                    setIsLoading(false)
                }
                return
            }

            const loaded = (await loadGuideMarkdown(activeId)) as GuideEntry | null
            if (cancelled) return
            setGuide(loaded)
            timerId = window.setTimeout(() => {
                if (!cancelled) {
                    setIsLoading(false)
                }
            }, 160)
        }

        void syncGuide()

        return () => {
            cancelled = true
            window.clearTimeout(timerId)
        }
    }, [activeGuide, activeId, id, isCommandReference, navigate])

    const goToGuide = (targetId: string) => {
        setIsGuideMenuOpen(false)
        navigate(`/guides/${targetId}`)
    }

    const openGuideLink = (event: MouseEvent<HTMLDivElement>) => {
        const target = event.target as HTMLElement | null
        const link = target?.closest('a')
        if (!link) return
        const href = link.getAttribute('href')
        if (!href?.startsWith('/guides/')) return
        event.preventDefault()
        navigate(href)
    }

    return (
        <UiDocLayout
            className="guides-page"
            navLabel={t('guidesPage.index')}
            wideContent={isCommandReference}
            sidebarHeader={
                <div className="guides-sidebar-heading">
                    {!isLoading && (guide || isCommandReference) ? (
                        <p className="guides-sidebar-title">{t('guidesPage.title')}</p>
                    ) : (
                        <h1>{t('guidesPage.title')}</h1>
                    )}
                    <UiButton
                        className="guide-menu-toggle"
                        variant="tonal"
                        size="sm"
                        icon={isGuideMenuOpen ? 'close' : 'menu'}
                        aria-expanded={isGuideMenuOpen}
                        aria-controls="guide-nav-list"
                        onClick={() => setIsGuideMenuOpen((prev) => !prev)}
                    >
                        {isGuideMenuOpen ? t('guidesPage.collapse') : t('guidesPage.expand')}
                    </UiButton>
                </div>
            }
            mobileToolbar={
                <div className="guide-toolbar">
                    <div>
                        <strong>{guideTitle(activeGuide) || t('guidesPage.title')}</strong>
                    </div>

                    <select
                        aria-label={t('guidesPage.select')}
                        value={activeId}
                        onChange={(event) => goToGuide(event.target.value)}
                    >
                        {localizedGuideSections.map((section) => (
                            <optgroup key={section.key} label={section.title}>
                                {section.items.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.title}
                                    </option>
                                ))}
                            </optgroup>
                        ))}
                    </select>
                </div>
            }
            sidebar={
                <div
                    id="guide-nav-list"
                    className={`guide-nav${isGuideMenuOpen ? ' is-open' : ''}`}
                >
                    {localizedGuideSections.map((section) => (
                        <section key={section.key} className="guide-section">
                            <h2>{section.title}</h2>
                            {section.items.map((item) => {
                                const isActive = item.id === activeId
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        className={`ui-doc-nav-item guide-nav-item${isActive ? ' is-active' : ''}`}
                                        aria-current={isActive ? 'page' : undefined}
                                        onClick={() => goToGuide(item.id)}
                                    >
                                        {isModernUi ? <md-ripple /> : null}
                                        <span>{item.title}</span>
                                    </button>
                                )
                            })}
                        </section>
                    ))}
                </div>
            }
        >
            {isLoading ? (
                <article className="guide-article guide-article--loading" aria-busy="true">
                    <div className="guide-skeleton guide-skeleton--title" />
                    <div className="guide-skeleton guide-skeleton--text" />
                    <div className="guide-skeleton guide-skeleton--text" />
                    <div className="guide-skeleton guide-skeleton--short" />
                </article>
            ) : !guide ? (
                <UiStatePanel
                    state="empty"
                    icon="menu_book"
                    title={t('guidesPage.notFoundTitle')}
                    message={t('guidesPage.notFoundDescription')}
                />
            ) : isCommandReference ? (
                <CommandReference />
            ) : (
                <article className="guide-article">
                    <header className="guide-header">
                        <h1>{guideTitle(activeGuide)}</h1>
                    </header>

                    <div
                        className="guide-content"
                        dangerouslySetInnerHTML={{ __html: guide.html || '' }}
                        onClick={openGuideLink}
                    />

                    <footer className="guide-footer" aria-label={t('guidesPage.pagination')}>
                        <button
                            type="button"
                            className="guide-pager"
                            disabled={!previousGuide}
                            onClick={() => previousGuide && goToGuide(previousGuide.id)}
                        >
                            {isModernUi ? <md-ripple /> : null}
                            <span>{t('guidesPage.previous')}</span>
                            <strong>{guideTitle(previousGuide) || t('guidesPage.first')}</strong>
                        </button>
                        <button
                            type="button"
                            className="guide-pager guide-pager--next"
                            disabled={!nextGuide}
                            onClick={() => nextGuide && goToGuide(nextGuide.id)}
                        >
                            {isModernUi ? <md-ripple /> : null}
                            <span>{t('guidesPage.next')}</span>
                            <strong>{guideTitle(nextGuide) || t('guidesPage.last')}</strong>
                        </button>
                    </footer>
                </article>
            )}
        </UiDocLayout>
    )
}

export default GuidesPage
