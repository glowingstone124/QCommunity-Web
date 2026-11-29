import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import UiDocLayout from '@/components/ui/UiDocLayout.tsx'
import UiPageHeader from '@/components/ui/UiPageHeader.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import { loadTermsDocument } from '@/services/terms.ts'
import './TermsPage.css'

interface TermsTocItem {
    id: string
    title: string
}

interface ParsedTerms {
    html: string
    toc: TermsTocItem[]
}

export function TermsPage() {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [errorMessage, setErrorMessage] = useState<string>('')
    const [termsHtml, setTermsHtml] = useState<string>('')
    const [activeSectionId, setActiveSectionId] = useState<string>('')
    const mountedRef = useRef<boolean>(true)

    const parsedTerms = useMemo<ParsedTerms>(() => {
        const raw = termsHtml || ''
        if (!raw || typeof DOMParser === 'undefined') {
            return { html: raw, toc: [] }
        }
        const parser = new DOMParser()
        const doc = parser.parseFromString(`<div>${raw}</div>`, 'text/html')
        const root = doc.body.firstElementChild
        if (!root) {
            return { html: raw, toc: [] }
        }
        const toc: TermsTocItem[] = []
        const headings = root.querySelectorAll('h2')
        headings.forEach((heading, index) => {
            const id = heading.id || `terms-section-${index + 1}`
            heading.id = id
            const title = (heading.textContent || '').trim()
            if (title) {
                toc.push({ id, title })
            }
        })
        return { html: root.innerHTML, toc }
    }, [termsHtml])

    const effectiveActiveSectionId = activeSectionId || parsedTerms.toc[0]?.id || ''

    const loadTerms = useCallback(async () => {
        setIsLoading(true)
        setErrorMessage('')
        try {
            const doc = await loadTermsDocument()
            if (!mountedRef.current) return
            setTermsHtml(doc.html)
        } catch (error) {
            console.error('Failed to load the user notice:', error)
            if (mountedRef.current) {
                setErrorMessage(t('termsPage.loadFailed'))
            }
        } finally {
            if (mountedRef.current) {
                setIsLoading(false)
            }
        }
    }, [t])

    useEffect(() => {
        mountedRef.current = true
        let cancelled = false
        void loadTermsDocument()
            .then((doc) => {
                if (!cancelled && mountedRef.current) {
                    setTermsHtml(doc.html)
                    setErrorMessage('')
                }
            })
            .catch((error) => {
                console.error('Failed to load the user notice:', error)
                if (!cancelled && mountedRef.current) {
                    setErrorMessage(t('termsPage.loadFailed'))
                }
            })
            .finally(() => {
                if (!cancelled && mountedRef.current) {
                    setIsLoading(false)
                }
            })
        return () => {
            cancelled = true
            mountedRef.current = false
        }
    }, [t])

    const scrollToSection = (id: string) => {
        setActiveSectionId(id)
        const target = document.getElementById(id)
        if (target) {
            const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
            target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
        }
    }

    return (
        <UiDocLayout
            className="terms-page"
            navLabel={t('termsPage.toc')}
            sidebarHeader={
                <div className="terms-sidebar-heading">
                    <p className="terms-sidebar-title">{t('termsPage.toc')}</p>
                </div>
            }
            sidebar={
                <div className="terms-toc">
                    {parsedTerms.toc.map((section) => (
                        <a
                            key={section.id}
                            href={`#${section.id}`}
                            className={`ui-doc-nav-item${effectiveActiveSectionId === section.id ? ' is-active' : ''}`}
                            onClick={(event) => {
                                event.preventDefault()
                                scrollToSection(section.id)
                            }}
                        >
                            {isModernUi ? <md-ripple /> : null}
                            <span>{section.title}</span>
                        </a>
                    ))}
                    <UiButton
                        className="terms-sidebar-back"
                        variant="tonal"
                        size="sm"
                        icon="arrow_back"
                        to="/guides"
                    >
                        {t('termsPage.backToGuides')}
                    </UiButton>
                </div>
            }
        >
            <UiPageHeader
                title={t('termsPage.title')}
                subtitle={t('termsPage.description')}
                actions={
                    <UiButton variant="tonal" icon="arrow_back" to="/guides">
                        {t('termsPage.backToGuides')}
                    </UiButton>
                }
            />

            {isLoading ? (
                <UiStatePanel state="loading" message={t('termsPage.loading')} />
            ) : errorMessage ? (
                <UiStatePanel
                    state="error"
                    title={t('termsPage.loadFailed')}
                    actionLabel={t('termsPage.retry')}
                    onAction={() => void loadTerms()}
                />
            ) : (
                <article
                    className="terms-document"
                    data-selectable=""
                    dangerouslySetInnerHTML={{ __html: parsedTerms.html }}
                />
            )}
        </UiDocLayout>
    )
}

export default TermsPage
