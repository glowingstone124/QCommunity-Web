import { fetchSessionAccount } from './accountSession.ts'
import { renderSafeMarkdownHtml } from '../utils/safeMarkdown.js'

const TERMS_DOCUMENT_URL = '/content/terms/user_notice.md'
const TERMS_ACCEPTANCE_KEY_PREFIX = 'qcommunity.terms.accepted.'

export interface TermsDocumentPayload {
    markdown: string
    version: string
    html: string
}

export function getTermsAcceptanceKey(username: string): string {
    return `${TERMS_ACCEPTANCE_KEY_PREFIX}${encodeURIComponent(String(username || '').trim().toLowerCase())}`
}

export function saveTermsAcceptance(username: string, version: string): boolean {
    if (!username || !version) return false
    try {
        localStorage.setItem(getTermsAcceptanceKey(username), version)
        return true
    } catch {
        return false
    }
}

export function hasAcceptedTerms(username: string, version: string): boolean {
    if (!username || !version) return false
    try {
        return localStorage.getItem(getTermsAcceptanceKey(username)) === version
    } catch {
        return false
    }
}

export async function loadTermsDocument(): Promise<TermsDocumentPayload> {
    const response = await fetch(`${TERMS_DOCUMENT_URL}?t=${Date.now()}`, { cache: 'no-store' })
    if (!response.ok) {
        throw new Error(`Failed to load user notice: ${response.status}`)
    }

    const markdown = await response.text()
    if (!globalThis.crypto?.subtle) {
        throw new Error('Secure SHA-256 is unavailable in this browser')
    }
    const digest = await globalThis.crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(markdown)
    )
    const version = [...new Uint8Array(digest)]
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('')

    return {
        markdown,
        version,
        html: renderSafeMarkdownHtml(markdown),
    }
}

export async function resolveAuthenticatedUsername(token: string): Promise<string> {
    if (!token) return ''

    const account = await fetchSessionAccount(token)
    const username = account.username.trim()

    if (localStorage.getItem('token') === token && localStorage.getItem('username') !== username) {
        localStorage.setItem('username', username)
    }
    return username
}
