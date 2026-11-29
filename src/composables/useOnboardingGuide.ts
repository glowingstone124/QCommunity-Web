import { createSignal, useSignal } from '../utils/signals.ts'

export const ONBOARDING_SEEN_KEY = 'qhub-onboarding-seen'
export const ONBOARDING_PROMPT_KEY = 'qhub-onboarding-prompt-pending'
export const ONBOARDING_GUIDE_BUTTON_VISIBLE_KEY = 'qhub-onboarding-guide-button-visible'

function readGuideButtonVisible(): boolean {
    return (
        typeof window === 'undefined' ||
        localStorage.getItem(ONBOARDING_GUIDE_BUTTON_VISIBLE_KEY) !== '0'
    )
}

export const isGuideOpenSignal = createSignal<boolean>(false)
export const isPromptOpenSignal = createSignal<boolean>(false)
export const isGuideButtonVisibleSignal = createSignal<boolean>(readGuideButtonVisible())

export function hasSeenOnboarding(): boolean {
    return typeof window !== 'undefined' && localStorage.getItem(ONBOARDING_SEEN_KEY) === '1'
}

export function hasPendingOnboardingPrompt(): boolean {
    return typeof window !== 'undefined' && localStorage.getItem(ONBOARDING_PROMPT_KEY) === '1'
}

export function markOnboardingPromptPending(): void {
    if (typeof window !== 'undefined') {
        localStorage.setItem(ONBOARDING_PROMPT_KEY, '1')
    }
}

export function setGuideButtonVisible(visible: boolean): void {
    isGuideButtonVisibleSignal.value = Boolean(visible)
    if (typeof window !== 'undefined') {
        localStorage.setItem(
            ONBOARDING_GUIDE_BUTTON_VISIBLE_KEY,
            isGuideButtonVisibleSignal.value ? '1' : '0'
        )
    }
}

export function openGuide(): void {
    isGuideOpenSignal.value = true
}

export function openPrompt(): void {
    isPromptOpenSignal.value = true
}

export function closeGuide(): void {
    isGuideOpenSignal.value = false
    if (typeof window !== 'undefined') {
        localStorage.setItem(ONBOARDING_SEEN_KEY, '1')
    }
}

export function dismissPrompt(): void {
    isPromptOpenSignal.value = false
    if (typeof window !== 'undefined') {
        localStorage.removeItem(ONBOARDING_PROMPT_KEY)
    }
}

export function startGuideFromPrompt(): void {
    dismissPrompt()
    openGuide()
}

export function useOnboardingGuide() {
    const isGuideOpen = useSignal(isGuideOpenSignal)
    const isPromptOpen = useSignal(isPromptOpenSignal)
    const isGuideButtonVisible = useSignal(isGuideButtonVisibleSignal)

    return {
        isGuideOpen,
        isPromptOpen,
        isGuideButtonVisible,
        openGuide,
        openPrompt,
        closeGuide,
        dismissPrompt,
        startGuideFromPrompt,
        setGuideButtonVisible,
    }
}
