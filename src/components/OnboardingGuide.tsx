import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useOnboardingGuide } from '../composables/useOnboardingGuide.ts'
import { useUiPreferences } from '../composables/useUiPreferences.ts'
import { SwitchTransition, Transition } from './ui/Transition.tsx'
import './OnboardingGuide.css'
import './OnboardingGuidePanel.css'

interface OnboardingStep {
    title: string
    body: string
    target: string | null
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max)
}

export function OnboardingGuide() {
    const { i18n, t } = useTranslation()
    const navigate = useNavigate()
    const { isModernUi } = useUiPreferences()
    const { closeGuide, dismissPrompt, isGuideOpen, isPromptOpen, startGuideFromPrompt } =
        useOnboardingGuide()

    const [currentStepIndex, setCurrentStepIndex] = useState<number>(0)
    const [spotlightStyle, setSpotlightStyle] = useState<CSSProperties | null>(null)
    const [panelStyle, setPanelStyle] = useState<CSSProperties>({})
    const panelRef = useRef<HTMLElement>(null)

    const steps: OnboardingStep[] = useMemo(
        () => [
            {
                title: t('onboardingPage.welcomeTitle'),
                body: t('onboardingPage.welcomeBody'),
                target: null,
            },
            {
                title: t('onboardingPage.identityTitle'),
                body: t('onboardingPage.identityBody'),
                target: '[data-guide-target="account"]',
            },
            {
                title: t('onboardingPage.navigationTitle'),
                body: t('onboardingPage.navigationBody'),
                target: '[data-guide-target="navigation"]',
            },
            {
                title: t('onboardingPage.updatesTitle'),
                body: t('onboardingPage.updatesBody'),
                target: '[data-guide-target="home-news"]',
            },
            {
                title: t('onboardingPage.readyTitle'),
                body: t('onboardingPage.readyBody'),
                target: null,
            },
        ],
        [t]
    )

    const currentStep = steps[currentStepIndex]
    const isFirstStep = currentStepIndex === 0
    const isLastStep = currentStepIndex === steps.length - 1
    const progressLabel = `${currentStepIndex + 1} / ${steps.length}`

    const updateGeometry = useCallback(() => {
        if (!isGuideOpen) return

        window.requestAnimationFrame(() => {
            const selector = currentStep?.target
            const target = selector ? document.querySelector(selector) : null

            if (!target) {
                setSpotlightStyle(null)
                setPanelStyle({
                    top: '50%',
                    left: '50%',
                    '--panel-transform': 'translate(-50%, -50%)',
                    '--panel-enter-transform': 'translate(-50%, calc(-50% + 12px))',
                } as CSSProperties)
                return
            }

            const rect = target.getBoundingClientRect()
            const spotlightPadding = 8
            const spotlightTop = Math.max(8, rect.top - spotlightPadding)
            const spotlightLeft = Math.max(8, rect.left - spotlightPadding)
            const spotlightRight = Math.min(window.innerWidth - 8, rect.right + spotlightPadding)
            const spotlightBottom = Math.min(window.innerHeight - 8, rect.bottom + spotlightPadding)

            setSpotlightStyle({
                top: `${spotlightTop}px`,
                left: `${spotlightLeft}px`,
                width: `${Math.max(0, spotlightRight - spotlightLeft)}px`,
                height: `${Math.max(0, spotlightBottom - spotlightTop)}px`,
            })

            const panelRect = panelRef.current?.getBoundingClientRect()
            const panelWidth = panelRect?.width || Math.min(520, window.innerWidth - 40)
            const panelHeight = panelRect?.height || 340
            const gap = 18
            const left = clamp(rect.left, 16, window.innerWidth - panelWidth - 16)
            let top = rect.bottom + gap

            if (top + panelHeight > window.innerHeight - 16) {
                top = rect.top - panelHeight - gap
            }

            setPanelStyle({
                top: `${clamp(top, 16, window.innerHeight - panelHeight - 16)}px`,
                left: `${left}px`,
                '--panel-transform': 'none',
                '--panel-enter-transform': 'translateY(12px)',
            } as CSSProperties)
        })
    }, [isGuideOpen, currentStep])

    const revealTargetAt = useCallback(
        (index: number) => {
            const targetSelector = steps[index]?.target
            const target = targetSelector ? document.querySelector(targetSelector) : null
            if (target) {
                target.scrollIntoView({
                    behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
                        ? 'auto'
                        : 'smooth',
                    block: 'center',
                    inline: 'nearest',
                })
            }
        },
        [steps]
    )

    const goToStep = useCallback(
        (index: number) => {
            const clamped = clamp(index, 0, steps.length - 1)
            setCurrentStepIndex(clamped)
            window.requestAnimationFrame(() => revealTargetAt(clamped))
        },
        [steps.length, revealTargetAt]
    )

    const nextStep = useCallback(() => {
        if (isLastStep) {
            closeGuide()
            return
        }
        goToStep(currentStepIndex + 1)
    }, [isLastStep, closeGuide, goToStep, currentStepIndex])

    const previousStep = useCallback(() => {
        if (!isFirstStep) {
            goToStep(currentStepIndex - 1)
        }
    }, [isFirstStep, goToStep, currentStepIndex])

    const goTo = (path: string) => {
        closeGuide()
        navigate(path)
    }

    useEffect(() => {
        const frame = window.requestAnimationFrame(() => {
            if (isGuideOpen) {
                setCurrentStepIndex(0)
                panelRef.current?.focus()
                updateGeometry()
            } else {
                setSpotlightStyle(null)
                setPanelStyle({})
            }
        })
        return () => window.cancelAnimationFrame(frame)
    }, [isGuideOpen]) // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (!isGuideOpen) return
        updateGeometry()
    }, [isGuideOpen, currentStepIndex, i18n.language, updateGeometry])

    useEffect(() => {
        const handleKeydown = (event: KeyboardEvent) => {
            if (!isGuideOpen) return
            if (event.key === 'Escape') {
                event.preventDefault()
                closeGuide()
            } else if (event.key === 'ArrowRight') {
                event.preventDefault()
                nextStep()
            } else if (event.key === 'ArrowLeft') {
                event.preventDefault()
                previousStep()
            }
        }

        document.addEventListener('keydown', handleKeydown)
        window.addEventListener('resize', updateGeometry)
        window.addEventListener('scroll', updateGeometry, true)
        return () => {
            document.removeEventListener('keydown', handleKeydown)
            window.removeEventListener('resize', updateGeometry)
            window.removeEventListener('scroll', updateGeometry, true)
        }
    }, [isGuideOpen, closeGuide, nextStep, previousStep, updateGeometry])

    if (typeof document === 'undefined') {
        return null
    }

    return createPortal(
        <>
            <Transition name="onboarding-overlay" show={isPromptOpen}>
                <div className="onboarding-prompt">
                    <button
                        type="button"
                        className="onboarding-scrim"
                        aria-label={t('onboardingPage.promptClose')}
                        onClick={dismissPrompt}
                    />
                    <section
                        className="onboarding-prompt-panel"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="onboarding-prompt-title"
                    >
                        <h2 id="onboarding-prompt-title">{t('onboardingPage.promptTitle')}</h2>
                        <p>{t('onboardingPage.promptBody')}</p>
                        <div className="onboarding-prompt-actions">
                            <button
                                type="button"
                                className="onboarding-prompt-later"
                                onClick={dismissPrompt}
                            >
                                {isModernUi ? <md-ripple /> : null}
                                {t('onboardingPage.later')}
                            </button>
                            <button
                                type="button"
                                className="onboarding-prompt-start"
                                onClick={startGuideFromPrompt}
                            >
                                {isModernUi ? <md-ripple /> : null}
                                {t('onboardingPage.start')}
                                {isModernUi ? (
                                    <span
                                        className="material-symbols-rounded onboarding-btn-icon"
                                        aria-hidden="true"
                                    >
                                        arrow_forward
                                    </span>
                                ) : (
                                    <span aria-hidden="true">→</span>
                                )}
                            </button>
                        </div>
                    </section>
                </div>
            </Transition>

            <Transition name="onboarding-overlay" show={isGuideOpen}>
                <div
                    className={`onboarding-guide${spotlightStyle ? ' onboarding-guide--spotlight' : ''}`}
                >
                    <button
                        type="button"
                        className="onboarding-scrim"
                        aria-label={t('onboardingPage.close')}
                        onClick={closeGuide}
                    />
                    {spotlightStyle ? (
                        <div
                            className="onboarding-spotlight"
                            style={spotlightStyle}
                            aria-hidden="true"
                        />
                    ) : null}

                    <section
                        ref={panelRef}
                        className="onboarding-panel"
                        style={panelStyle}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={`onboarding-title-${currentStepIndex}`}
                        tabIndex={-1}
                    >
                        <header className="onboarding-header">
                            <span className="onboarding-progress">{progressLabel}</span>
                            <button
                                type="button"
                                className="onboarding-close"
                                title={t('onboardingPage.close')}
                                aria-label={t('onboardingPage.close')}
                                onClick={closeGuide}
                            >
                                {isModernUi ? <md-ripple /> : null}
                                {isModernUi ? (
                                    <span className="material-symbols-rounded" aria-hidden="true">
                                        close
                                    </span>
                                ) : (
                                    <span aria-hidden="true">×</span>
                                )}
                            </button>
                        </header>

                        {isModernUi ? (
                            <md-linear-progress
                                class="m3-onboarding-progress"
                                value={(currentStepIndex + 1) / steps.length}
                                aria-label={progressLabel}
                            />
                        ) : (
                            <div className="onboarding-progress-bar" aria-hidden="true">
                                <span
                                    style={{
                                        width: `${((currentStepIndex + 1) / steps.length) * 100}%`,
                                    }}
                                />
                            </div>
                        )}

                        <SwitchTransition
                            name="onboarding-content"
                            itemKey={currentStepIndex}
                            onEntered={updateGeometry}
                        >
                            <div className="onboarding-content">
                                <h2 id={`onboarding-title-${currentStepIndex}`}>{currentStep.title}</h2>
                                <p>{currentStep.body}</p>
                            </div>
                        </SwitchTransition>

                        {isLastStep ? (
                            <div className="onboarding-actions-grid">
                                <button
                                    type="button"
                                    className="onboarding-action onboarding-action--primary"
                                    onClick={() => goTo('/register')}
                                >
                                    {isModernUi ? <md-ripple /> : null}
                                    {t('onboardingPage.register')}
                                    {isModernUi ? (
                                        <span
                                            className="material-symbols-rounded onboarding-btn-icon"
                                            aria-hidden="true"
                                        >
                                            open_in_new
                                        </span>
                                    ) : (
                                        <span aria-hidden="true">↗</span>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    className="onboarding-action"
                                    onClick={() => goTo('/query')}
                                >
                                    {isModernUi ? <md-ripple /> : null}
                                    {t('onboardingPage.query')}
                                    {isModernUi ? (
                                        <span
                                            className="material-symbols-rounded onboarding-btn-icon"
                                            aria-hidden="true"
                                        >
                                            open_in_new
                                        </span>
                                    ) : (
                                        <span aria-hidden="true">↗</span>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    className="onboarding-action"
                                    onClick={() => goTo('/guides')}
                                >
                                    {isModernUi ? <md-ripple /> : null}
                                    {t('onboardingPage.guides')}
                                    {isModernUi ? (
                                        <span
                                            className="material-symbols-rounded onboarding-btn-icon"
                                            aria-hidden="true"
                                        >
                                            open_in_new
                                        </span>
                                    ) : (
                                        <span aria-hidden="true">↗</span>
                                    )}
                                </button>
                            </div>
                        ) : null}

                        <footer className="onboarding-footer">
                            <button
                                type="button"
                                className="onboarding-skip"
                                onClick={closeGuide}
                            >
                                {isModernUi ? <md-ripple /> : null}
                                {t('onboardingPage.skip')}
                            </button>
                            <div className="onboarding-navigation">
                                <button
                                    type="button"
                                    className="onboarding-secondary"
                                    disabled={isFirstStep}
                                    onClick={previousStep}
                                >
                                    {isModernUi ? <md-ripple /> : null}
                                    {isModernUi ? (
                                        <span
                                            className="material-symbols-rounded onboarding-btn-icon"
                                            aria-hidden="true"
                                        >
                                            arrow_back
                                        </span>
                                    ) : (
                                        <span aria-hidden="true">←</span>
                                    )}
                                    {t('onboardingPage.back')}
                                </button>
                                <button
                                    type="button"
                                    className="onboarding-next"
                                    onClick={nextStep}
                                >
                                    {isModernUi ? <md-ripple /> : null}
                                    {t(
                                        isLastStep
                                            ? 'onboardingPage.startExploring'
                                            : 'onboardingPage.next'
                                    )}
                                    {isModernUi ? (
                                        <span
                                            className="material-symbols-rounded onboarding-btn-icon"
                                            aria-hidden="true"
                                        >
                                            arrow_forward
                                        </span>
                                    ) : (
                                        <span aria-hidden="true">→</span>
                                    )}
                                </button>
                            </div>
                        </footer>
                    </section>
                </div>
            </Transition>
        </>,
        document.body
    )
}

export default OnboardingGuide
