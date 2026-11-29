import { Link } from 'react-router-dom'
import { SwitchTransition } from '@/components/ui/Transition.tsx'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { useRegistrationForm } from '@/composables/useRegistrationForm.ts'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import { useTranslation } from 'react-i18next'
import '@/views/RegisterViewLayout.css'
import '@/views/RegisterViewForm.css'

export function RegisterPage() {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()

    const {
        step,
        username,
        setUsername,
        qq,
        setQq,
        password,
        setPassword,
        confirmPassword,
        setConfirmPassword,
        isDialogVisible,
        message,
        isLoading,
        isSubmittingQuiz,
        countdown,
        verificationMethodsLoading,
        verificationMethods,
        selectedVerificationMethod,
        setSelectedVerificationMethod,
        quizSeq,
        quizQuestions,
        quizResult,
        quizQuestionCount,
        quizPassingScore,
        minecraftSessionId,
        minecraftStateLabel,
        minecraftExpiryText,
        minecraftServerAddress,
        primaryActionLabel,
        canStartVerification,
        verificationToken,
        acceptedTerms,
        setAcceptedTerms,
        termsLoading,
        termsLoadError,
        termsVersion,
        reloadTerms,
        isDevMode,
        stepItems,
        currentStepTitle,
        currentStepDescription,
        handleNext,
        switchPage,
        selectAnswer,
        closeDialog,
    } = useRegistrationForm()

    const showForm = quizSeq === -1 || Boolean(verificationToken)
    const activeQuestion =
        step === 4 && quizSeq >= 0 && quizSeq < quizQuestions.length ? quizQuestions[quizSeq] : null

    const stageKey = showForm
        ? `form-${step}`
        : activeQuestion
          ? `quiz-${quizSeq}`
          : `result-${quizSeq}`

    return (
        <div className="register-page">
            <section className="register-copy">
                <h1>{t('register.title')}</h1>
                <p>{t('register.intro')}</p>
                {isDevMode ? <div className="dev-banner">{t('auth.devBanner')}</div> : null}
            </section>

            <section className="register-panel">
                <header className="panel-header">
                    <div>
                        <span className="step-counter">{t('register.stepCounter', { step })}</span>
                        <h2>{currentStepTitle}</h2>
                        <p>{currentStepDescription}</p>
                    </div>
                </header>

                <div className="progress-strip" aria-hidden="true">
                    {stepItems.map((item) => (
                        <div
                            key={item.id}
                            className={[
                                'progress-item',
                                step === item.id ? 'active' : '',
                                step > item.id ? 'done' : '',
                            ]
                                .filter(Boolean)
                                .join(' ')}
                        >
                            <span>{item.id}</span>
                            <strong>{t(item.labelKey)}</strong>
                        </div>
                    ))}
                </div>

                {isModernUi ? (
                    <md-linear-progress
                        className="m3-register-progress"
                        value={Math.max(0.25, Math.min(1, step / Math.max(1, stepItems.length)))}
                        aria-label={t('register.stepCounter', { step })}
                    />
                ) : null}

                <SwitchTransition name="step-swap" itemKey={stageKey}>
                    {showForm ? (
                        <form
                            className="register-form"
                            onSubmit={(event) => {
                                event.preventDefault()
                                void handleNext()
                            }}
                        >
                            {step === 1 ? (
                                <label className="field">
                                    <span>{t('register.usernameLabel')}</span>
                                    <input
                                        type="text"
                                        value={username}
                                        placeholder={t('register.usernameLabel')}
                                        autoComplete="username"
                                        autoCorrect="off"
                                        autoCapitalize="none"
                                        spellCheck={false}
                                        enterKeyHint="next"
                                        required
                                        onChange={(event) => setUsername(event.target.value)}
                                    />
                                </label>
                            ) : null}

                            {step === 2 ? (
                                <label className="field">
                                    <span>{t('register.qqLabel')}</span>
                                    <input
                                        type="text"
                                        value={qq}
                                        placeholder={t('register.qqLabel')}
                                        inputMode="numeric"
                                        autoCorrect="off"
                                        autoCapitalize="none"
                                        spellCheck={false}
                                        enterKeyHint="next"
                                        required
                                        onChange={(event) =>
                                            setQq(event.target.value.replace(/\D/g, ''))
                                        }
                                    />
                                </label>
                            ) : null}

                            {step === 3 ? (
                                <>
                                    <label className="field">
                                        <span>{t('register.passwordLabel')}</span>
                                        <input
                                            type="password"
                                            value={password}
                                            placeholder={t('register.passwordSetup')}
                                            autoComplete="new-password"
                                            minLength={8}
                                            enterKeyHint="next"
                                            required
                                            onChange={(event) => setPassword(event.target.value)}
                                        />
                                    </label>
                                    <label className="field">
                                        <span>{t('register.confirmPasswordLabel')}</span>
                                        <input
                                            type="password"
                                            value={confirmPassword}
                                            placeholder={t('register.passwordAgain')}
                                            autoComplete="new-password"
                                            minLength={8}
                                            enterKeyHint="done"
                                            required
                                            onChange={(event) =>
                                                setConfirmPassword(event.target.value)
                                            }
                                        />
                                    </label>
                                </>
                            ) : null}

                            {step === 4 && !verificationToken ? (
                                <div className="verification-options">
                                    {verificationMethods.map((method) => (
                                        <button
                                            key={method.id}
                                            type="button"
                                            className={`verification-option${selectedVerificationMethod === method.id ? ' selected' : ''}`}
                                            disabled={
                                                !method.available ||
                                                Boolean(
                                                    minecraftSessionId &&
                                                    selectedVerificationMethod !== method.id
                                                )
                                            }
                                            onClick={() => setSelectedVerificationMethod(method.id)}
                                        >
                                            {isModernUi ? <md-ripple /> : null}
                                            <strong>{method.displayName || method.id}</strong>
                                            <span>{method.description || ''}</span>
                                            {method.state === 'reserved' ? (
                                                <small>{t('register.reserved')}</small>
                                            ) : method.state === 'unavailable' ? (
                                                <small>{t('register.unavailable')}</small>
                                            ) : null}
                                        </button>
                                    ))}
                                    {verificationMethodsLoading ? (
                                        <p className="configuration-status">
                                            {t('register.loadingConfig')}
                                        </p>
                                    ) : null}
                                </div>
                            ) : null}

                            {step === 4 &&
                            !verificationToken &&
                            selectedVerificationMethod === 'quiz' ? (
                                <div className="quiz-intro">
                                    <p>{t('register.quizIntro')}</p>
                                    {quizQuestionCount !== null && quizPassingScore !== null ? (
                                        <p>
                                            {t('register.quizRule', {
                                                count: quizQuestionCount,
                                                score: quizPassingScore,
                                            })}
                                        </p>
                                    ) : (
                                        <p>{t('register.quizLoading')}</p>
                                    )}
                                    <p>{t('register.quizBinding')}</p>
                                </div>
                            ) : null}

                            {step === 4 &&
                            !verificationToken &&
                            selectedVerificationMethod === 'minecraft' ? (
                                <div className="minecraft-intro">
                                    <p>{t('register.minecraftIntro')}</p>
                                    <p className="server-address">{minecraftServerAddress}</p>
                                    <p>{t('register.minecraftInstructions')}</p>
                                    {minecraftSessionId ? (
                                        <p className="minecraft-state">
                                            {t('register.minecraftStatus', {
                                                status: minecraftStateLabel,
                                            })}
                                        </p>
                                    ) : null}
                                    {minecraftSessionId && minecraftExpiryText ? (
                                        <small>
                                            {t('register.requestExpires', {
                                                time: minecraftExpiryText,
                                            })}
                                        </small>
                                    ) : null}
                                </div>
                            ) : null}

                            {step === 4 ? (
                                <div className="terms">
                                    <p>{t('register.termsIntro')}</p>
                                    <label className="terms-agreement">
                                        <input
                                            type="checkbox"
                                            checked={acceptedTerms}
                                            disabled={termsLoading || !termsVersion}
                                            required
                                            onChange={(event) =>
                                                setAcceptedTerms(event.target.checked)
                                            }
                                        />
                                        <span>
                                            {t('register.termsConsentBefore')}
                                            <Link to="/terms" target="_blank" rel="noopener">
                                                {t('register.termsLink')}
                                            </Link>
                                            {t('register.termsConsentAfter')}
                                        </span>
                                    </label>
                                    {termsLoading ? (
                                        <p className="configuration-status">
                                            {t('register.termsLoading')}
                                        </p>
                                    ) : termsLoadError ? (
                                        <div className="terms-load-error" role="alert">
                                            <p>{t('register.termsLoadFailed')}</p>
                                            <UiButton
                                                type="button"
                                                variant="tonal"
                                                size="sm"
                                                onClick={() => void reloadTerms()}
                                            >
                                                {t('register.termsRetry')}
                                            </UiButton>
                                        </div>
                                    ) : null}
                                </div>
                            ) : null}

                            {verificationToken ? (
                                <p className="configuration-status">
                                    {quizResult?.passed && countdown > 0
                                        ? t('register.quizPassed', {
                                              score: quizResult.score,
                                              count: quizQuestionCount,
                                              countdown,
                                          })
                                        : t('register.verificationPassed')}
                                </p>
                            ) : null}

                            {message ? (
                                <UiStatePanel state="error" compact message={message} />
                            ) : null}

                            <UiButton
                                type="submit"
                                variant="filled"
                                size="lg"
                                fullWidth
                                className="primary-button"
                                loading={isLoading}
                                disabled={isLoading || !canStartVerification}
                            >
                                {primaryActionLabel}
                            </UiButton>
                        </form>
                    ) : activeQuestion ? (
                        <div className="quiz-section">
                            <div className="quiz-window">
                                <div>
                                    <h3>{activeQuestion.text || activeQuestion.question}</h3>
                                </div>
                            </div>

                            <div className="quiz-meta">
                                <span>{t('register.remainingSeconds', { countdown })}</span>
                                {quizSeq === 0 ? (
                                    <UiButton
                                        type="button"
                                        variant="tonal"
                                        size="sm"
                                        className="secondary-button"
                                        onClick={switchPage}
                                    >
                                        {t('register.skipWait')}
                                    </UiButton>
                                ) : null}
                            </div>

                            <div className="options">
                                {activeQuestion.options.map((option, optionIndex) => (
                                    <button
                                        key={optionIndex}
                                        type="button"
                                        onClick={() => selectAnswer(optionIndex)}
                                    >
                                        {isModernUi ? <md-ripple /> : null}
                                        <span>{option}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="result-panel">
                            {isSubmittingQuiz ? (
                                <p className="state-loading">
                                    {isModernUi ? (
                                        <md-circular-progress
                                            className="m3-inline-spinner"
                                            indeterminate
                                            aria-label={t('register.checkingQuiz')}
                                        />
                                    ) : (
                                        <span className="spinner" />
                                    )}
                                    <span>{t('register.checkingQuiz')}</span>
                                </p>
                            ) : message ? (
                                <p className="message">{message}</p>
                            ) : quizResult && !quizResult.passed ? (
                                <p className="message">
                                    {t('register.quizFailed', {
                                        score: quizResult.score,
                                        count: quizQuestionCount,
                                    })}
                                </p>
                            ) : quizResult?.passed && !isLoading ? (
                                <p className="quiz-success">
                                    {t('register.quizPassed', {
                                        score: quizResult.score,
                                        count: quizQuestionCount,
                                        countdown,
                                    })}
                                </p>
                            ) : null}

                            {isLoading ? (
                                <p className="state-loading">
                                    {isModernUi ? (
                                        <md-circular-progress
                                            className="m3-inline-spinner"
                                            indeterminate
                                            aria-label={t('register.registering')}
                                        />
                                    ) : (
                                        <span className="spinner" />
                                    )}
                                    <span>{t('register.registering')}</span>
                                </p>
                            ) : null}
                        </div>
                    )}
                </SwitchTransition>

                {step === 4 && quizSeq === -1 ? (
                    <div className="panel-actions">
                        <p className="configuration-status">{t('register.verificationNotice')}</p>
                    </div>
                ) : null}
            </section>

            {isDialogVisible ? (
                <div
                    className="dialog-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-label={t(isDevMode ? 'register.devSuccessTitle' : 'register.successTitle')}
                >
                    <div className="dialog">
                        <h2>
                            {t(isDevMode ? 'register.devSuccessTitle' : 'register.successTitle')}
                        </h2>
                        <p>
                            {isDevMode
                                ? t('register.devSuccessMessage')
                                : t('register.successMessage')}
                        </p>
                        <UiButton type="button" variant="filled" fullWidth onClick={closeDialog}>
                            {t('common.confirm')}
                        </UiButton>
                    </div>
                </div>
            ) : null}
        </div>
    )
}

export default RegisterPage
