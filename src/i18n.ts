import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import zh from './locales/zh.json'
import { pageMessages } from './locales/pageMessages.js'

export type AppLocale = 'zh' | 'en'

type LocaleDictionary = Record<string, unknown>

function mergeLocaleMessages(base: LocaleDictionary, additions: LocaleDictionary): LocaleDictionary {
    const sections = new Set([...Object.keys(base), ...Object.keys(additions)])
    const merged: LocaleDictionary = {}
    for (const section of sections) {
        const baseValue = base[section]
        const additionValue = additions[section]
        const bothObjects =
            Boolean(baseValue) &&
            Boolean(additionValue) &&
            typeof baseValue === 'object' &&
            typeof additionValue === 'object' &&
            !Array.isArray(baseValue) &&
            !Array.isArray(additionValue)

        const chosen = bothObjects
            ? { ...(baseValue as LocaleDictionary), ...(additionValue as LocaleDictionary) }
            : (additionValue ?? baseValue)
        merged[section] = chosen
    }
    return merged
}

function readInitialLocale(): AppLocale {
    if (typeof window === 'undefined') return 'zh'
    try {
        return localStorage.getItem('locale') === 'en' ? 'en' : 'zh'
    } catch {
        return 'zh'
    }
}

function syncDocumentLanguage(locale: string): void {
    if (typeof document === 'undefined') return
    document.documentElement.lang = locale === 'en' ? 'en' : 'zh-CN'
}

const initialLocale: AppLocale = readInitialLocale()

void i18n.use(initReactI18next).init({
    lng: initialLocale,
    fallbackLng: 'en',
    interpolation: {
        prefix: '{',
        suffix: '}',
        escapeValue: false,
    },
    saveMissing: import.meta.env.DEV,
    missingKeyHandler: (languages, namespace, key) => {
        if (import.meta.env.DEV) {
            // eslint-disable-next-line no-console
            console.warn(`[i18n] Missing key "${key}" (${languages.join(', ')}:${namespace})`)
        }
    },
    resources: {
        en: {
            translation: mergeLocaleMessages(
                en as LocaleDictionary,
                pageMessages.en as LocaleDictionary
            ),
        },
        zh: {
            translation: mergeLocaleMessages(
                zh as LocaleDictionary,
                pageMessages.zh as LocaleDictionary
            ),
        },
    },
})

syncDocumentLanguage(initialLocale)

i18n.on('languageChanged', (nextLocale: string) => {
    const normalized: AppLocale = nextLocale === 'en' ? 'en' : 'zh'
    syncDocumentLanguage(normalized)
    if (typeof window !== 'undefined') {
        try {
            localStorage.setItem('locale', normalized)
        } catch {
            // Ignore restricted storage environments.
        }
    }
})

export function setAppLocale(nextLocale: AppLocale): void {
    void i18n.changeLanguage(nextLocale === 'en' ? 'en' : 'zh')
}

export function getAppLocale(): AppLocale {
    return i18n.language === 'en' ? 'en' : 'zh'
}

export default i18n
