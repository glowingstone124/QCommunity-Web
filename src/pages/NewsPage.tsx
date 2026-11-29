import { Fragment, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import UiButton from '@/components/ui/UiButton.tsx'
import UiDocLayout from '@/components/ui/UiDocLayout.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import { loadNewsFeed } from '@/utils/newsFeed.js'
import '@/views/styles/news/page.css'
import '@/views/styles/news/article.css'
import '@/views/styles/news/responsive.css'

type NewsBodyBlock =
    | { type: 'heading'; text: string }
    | { type: 'subheading'; text: string }
    | { type: 'image'; src: string; alt?: string }
    | {
          type: 'table'
          headers: string[]
          alignments: Array<'left' | 'center' | 'right' | undefined>
          rows: string[][]
      }
    | { type: 'list'; items: string[] }
    | { type?: string; text?: string }

interface RawNewsItem {
    id: string
    date: string
    image?: string
    type: Record<string, string>
    title: Record<string, string>
    body?: Record<string, NewsBodyBlock[]>
}

interface LocalizedNewsListItem {
    id: string
    date: string
    image?: string
    type: string
    title: string
}

interface LocalizedNewsArticle extends LocalizedNewsListItem {
    body: NewsBodyBlock[]
}

function ArticleBody({ body, emptyText }: { body: NewsBodyBlock[]; emptyText: string }) {
    if (!body.length) {
        return <p>{emptyText}</p>
    }

    return (
        <>
            {body.map((block, index) => {
                if (block.type === 'heading' && 'text' in block) {
                    return <h2 key={index}>{block.text}</h2>
                }
                if (block.type === 'subheading' && 'text' in block) {
                    return <h3 key={index}>{block.text}</h3>
                }
                if (block.type === 'image' && 'src' in block) {
                    return (
                        <figure key={index} className="article-body-image">
                            <img src={block.src} alt={block.alt || ''} loading="lazy" decoding="async" />
                            {block.alt ? <figcaption>{block.alt}</figcaption> : null}
                        </figure>
                    )
                }
                if (block.type === 'table' && 'headers' in block) {
                    return (
                        <div key={index} className="article-table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        {block.headers.map((header, cellIndex) => (
                                            <th
                                                key={cellIndex}
                                                style={{ textAlign: block.alignments[cellIndex] }}
                                            >
                                                {header}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {block.rows.map((row, rowIndex) => (
                                        <tr key={rowIndex}>
                                            {row.map((cell, cellIndex) => (
                                                <td
                                                    key={cellIndex}
                                                    style={{ textAlign: block.alignments[cellIndex] }}
                                                >
                                                    {cell}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )
                }
                if (block.type === 'list' && 'items' in block) {
                    return (
                        <ul key={index}>
                            {block.items.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    )
                }
                return <p key={index}>{'text' in block ? block.text : ''}</p>
            })}
        </>
    )
}

function ArticleSkeleton({ collapse = false }: { collapse?: boolean }) {
    return (
        <article
            className={`article-shell${collapse ? ' article-shell--collapse' : ''}`}
            aria-busy="true"
            aria-live="polite"
        >
            <div className="article-meta skeleton-line skeleton-line--meta" />
            <div className="skeleton-line skeleton-line--title" />
            <div className="skeleton-line skeleton-line--title-short" />
            <div className="skeleton-media" />
            <div className="article-body">
                {[1, 2, 3, 4].map((item) => (
                    <div key={item} className="skeleton-paragraph">
                        <span className="skeleton-line" />
                        <span className="skeleton-line" />
                        <span className="skeleton-line skeleton-line--short" />
                    </div>
                ))}
            </div>
        </article>
    )
}

export function NewsPage() {
    const { id } = useParams<{ id?: string }>()
    const navigate = useNavigate()
    const { i18n, t } = useTranslation()
    const { isModernUi } = useUiPreferences()
    const locale = i18n.language || 'zh'

    const [newsItems, setNewsItems] = useState<RawNewsItem[]>([])
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const [isNewsMenuOpen, setIsNewsMenuOpen] = useState<boolean>(false)

    useEffect(() => {
        let cancelled = false
        let timerId = 0

        void loadNewsFeed().then((rawItems) => {
            if (cancelled) return
            const items = rawItems as RawNewsItem[]
            setNewsItems(items)
            if (!id && items[0]?.id) {
                navigate(`/news/${items[0].id}`, { replace: true })
            }
            timerId = window.setTimeout(() => {
                if (!cancelled) {
                    setIsLoading(false)
                }
            }, 220)
        })

        return () => {
            cancelled = true
            window.clearTimeout(timerId)
        }
    }, [id, navigate])

    const article = useMemo(() => {
        const targetId = id || newsItems[0]?.id
        return newsItems.find((item) => item.id === targetId) || null
    }, [id, newsItems])

    const isCollapseArticle = id === '2026collapse' || article?.id === '2026collapse'

    const localizedArticle = useMemo<LocalizedNewsArticle | null>(() => {
        if (!article) return null
        return {
            id: article.id,
            date: article.date,
            image: article.image,
            type: article.type[locale] || article.type.zh || '',
            title: article.title[locale] || article.title.zh || '',
            body: article.body?.[locale] || article.body?.zh || [],
        }
    }, [article, locale])

    const localizedNewsItems = useMemo<LocalizedNewsListItem[]>(() => {
        return newsItems.map((item) => ({
            id: item.id,
            date: item.date,
            image: item.image,
            type: item.type[locale] || item.type.zh || '',
            title: item.title[locale] || item.title.zh || '',
        }))
    }, [locale, newsItems])

    const goToArticle = (targetId: string) => {
        setIsNewsMenuOpen(false)
        navigate(`/news/${targetId}`)
    }

    if (isCollapseArticle) {
        return (
            <div className="news-page news-page--collapse page-shell">
                <section className="news-reader news-reader--collapse">
                    {isLoading ? (
                        <ArticleSkeleton collapse />
                    ) : !localizedArticle ? (
                        <UiStatePanel
                            state="empty"
                            icon="newspaper"
                            title={t('newsPage.not_found')}
                            actionLabel={t('newsPage.back_home')}
                            actionTo="/"
                        />
                    ) : (
                        <article className="article-shell article-shell--collapse">
                            <header className="article-header">
                                <h1>{localizedArticle.title}</h1>
                                <div className="article-meta">
                                    <span>{localizedArticle.type}</span>
                                    <time dateTime={localizedArticle.date}>
                                        {localizedArticle.date}
                                    </time>
                                </div>
                            </header>

                            {localizedArticle.image ? (
                                <img
                                    className="article-image"
                                    src={localizedArticle.image}
                                    alt={localizedArticle.title}
                                />
                            ) : null}

                            <div className="article-body">
                                <ArticleBody
                                    body={localizedArticle.body}
                                    emptyText={t('newsPage.no_body')}
                                />
                            </div>

                            <footer className="article-footer">
                                <Link className="back-link" to="/">
                                    <span>{t('newsPage.back_feed')}</span>
                                </Link>
                            </footer>
                        </article>
                    )}
                </section>
            </div>
        )
    }

    return (
        <UiDocLayout
            className="news-page news-doc-page"
            navLabel={t('newsPage.sidebar_label')}
            sidebarHeader={
                <div className="news-sidebar-heading">
                    {isLoading || !localizedArticle ? (
                        <h1>{t('newsPage.title')}</h1>
                    ) : (
                        <p className="news-sidebar-title">{t('newsPage.title')}</p>
                    )}
                    <UiButton
                        className="news-menu-toggle"
                        variant="tonal"
                        size="sm"
                        icon={isNewsMenuOpen ? 'close' : 'menu'}
                        aria-expanded={isNewsMenuOpen}
                        aria-controls="news-nav-list"
                        onClick={() => setIsNewsMenuOpen((prev) => !prev)}
                    >
                        {isNewsMenuOpen ? t('newsPage.collapse') : t('newsPage.show_list')}
                    </UiButton>
                </div>
            }
            sidebar={
                <div
                    id="news-nav-list"
                    className={`news-nav${isNewsMenuOpen ? ' is-open' : ''}`}
                >
                    {localizedNewsItems.map((item) => {
                        const isActive = item.id === article?.id
                        return (
                            <Fragment key={item.id}>
                                <button
                                    type="button"
                                    className={`ui-doc-nav-item news-nav-item${isActive ? ' is-active' : ''}`}
                                    aria-current={isActive ? 'page' : undefined}
                                    onClick={() => goToArticle(item.id)}
                                >
                                    {isModernUi ? <md-ripple /> : null}
                                    <span className="news-nav-meta">
                                        <span>{item.type}</span>
                                        <time dateTime={item.date}>{item.date}</time>
                                    </span>
                                    <strong>{item.title}</strong>
                                </button>
                            </Fragment>
                        )
                    })}
                </div>
            }
        >
            {isLoading ? (
                <ArticleSkeleton />
            ) : !localizedArticle ? (
                <UiStatePanel
                    state="empty"
                    icon="newspaper"
                    title={t('newsPage.not_found')}
                    actionLabel={t('newsPage.back_home')}
                    actionTo="/"
                />
            ) : (
                <article className="article-shell">
                    <header className="article-header">
                        <h1>{localizedArticle.title}</h1>
                        <div className="article-meta">
                            <span>{localizedArticle.type}</span>
                            <time dateTime={localizedArticle.date}>{localizedArticle.date}</time>
                        </div>
                    </header>

                    {localizedArticle.image ? (
                        <img
                            className="article-image"
                            src={localizedArticle.image}
                            alt={localizedArticle.title}
                        />
                    ) : null}

                    <div className="article-body">
                        <ArticleBody
                            body={localizedArticle.body}
                            emptyText={t('newsPage.no_body')}
                        />
                    </div>

                    <footer className="article-footer">
                        <UiButton variant="tonal" icon="arrow_back" to="/">
                            {t('newsPage.back_feed')}
                        </UiButton>
                    </footer>
                </article>
            )}
        </UiDocLayout>
    )
}

export default NewsPage
