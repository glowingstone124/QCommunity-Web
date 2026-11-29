import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import { isValidQqNumber } from '@/utils/taAccess.js'
import './TaUpgradeCard.css'

export interface TaUpgradeCardProps {
    playtime?: number
    requiredPlaytime?: number
    remainingMinutes?: number
    progressPercent?: number
    canUpgrade?: boolean
    submitting?: boolean
    errorMessage?: string
    pendingCommand?: string
    onSubmitBind: (qq: string) => void
}

export function TaUpgradeCard({
    playtime = 0,
    requiredPlaytime = 180,
    remainingMinutes = 180,
    progressPercent = 0,
    canUpgrade = false,
    submitting = false,
    errorMessage = '',
    pendingCommand = '',
    onSubmitBind,
}: TaUpgradeCardProps) {
    const { isModernUi } = useUiPreferences()
    const { t } = useTranslation()

    const [qqInput, setQqInput] = useState<string>('')
    const [localValidationError, setLocalValidationError] = useState<string>('')
    const [copied, setCopied] = useState<boolean>(false)
    const copyTimerRef = useRef<number>(0)

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
        }
    }, [])

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault()
        setLocalValidationError('')
        const normalized = qqInput.trim()
        if (!canUpgrade) {
            setLocalValidationError(
                t('taAccount.insufficientPlaytime', {
                    current: playtime,
                    required: requiredPlaytime,
                })
            )
            return
        }
        if (!isValidQqNumber(normalized)) {
            setLocalValidationError(t('taAccount.invalidQq'))
            return
        }
        onSubmitBind(normalized)
    }

    async function copyApprovalCommand(): Promise<void> {
        if (!pendingCommand) return
        try {
            await navigator.clipboard?.writeText(pendingCommand)
            setCopied(true)
            if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
            copyTimerRef.current = window.setTimeout(() => {
                setCopied(false)
            }, 2000)
        } catch {
            setCopied(false)
        }
    }

    const linearValue = Math.max(0, Math.min(1, Number(progressPercent || 0) / 100))

    return (
        <section className="ta-upgrade-card" aria-labelledby="ta-upgrade-heading">
            <div className="ta-upgrade-head">
                <div>
                    <span className="ta-badge">{t('taAccount.badge')}</span>
                    <h3 id="ta-upgrade-heading" className="ta-title">
                        {t('taAccount.title')}
                    </h3>
                </div>
                <span className="ta-progress-pill">
                    {t('taAccount.progressCount', {
                        current: playtime,
                        required: requiredPlaytime,
                    })}
                </span>
            </div>

            <p className="ta-description">
                {t('taAccount.description', { required: requiredPlaytime })}
            </p>

            <div className="ta-progress-block">
                <div className="ta-progress-meta">
                    <span>{t('taAccount.progressLabel')}</span>
                    <span>{progressPercent}%</span>
                </div>
                {isModernUi ? (
                    <md-linear-progress
                        value={linearValue}
                        aria-label={t('taAccount.progressLabel')}
                    />
                ) : (
                    <div
                        className="ta-progress-track"
                        role="progressbar"
                        aria-valuenow={progressPercent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                    >
                        <div className="ta-progress-fill" style={{ width: `${progressPercent}%` }} />
                    </div>
                )}
                <p className={`ta-progress-hint${canUpgrade ? ' is-ready' : ''}`}>
                    {canUpgrade
                        ? t('taAccount.readyToBind')
                        : t('taAccount.remainingMinutes', { remaining: remainingMinutes })}
                </p>
            </div>

            <form className="ta-bind-form" onSubmit={handleSubmit} noValidate>
                <label className="ta-field" htmlFor="ta-qq-input">
                    <span className="ta-field-label">{t('taAccount.qqLabel')}</span>
                    <div className="ta-input-row">
                        <input
                            id="ta-qq-input"
                            value={qqInput}
                            onChange={event => setQqInput(event.target.value)}
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            className="ta-input"
                            placeholder={t('taAccount.qqPlaceholder')}
                            disabled={submitting}
                        />
                        <UiButton
                            type="submit"
                            variant="filled"
                            className="ta-submit-btn"
                            loading={submitting}
                            disabled={!canUpgrade || submitting}
                        >
                            {submitting ? t('taAccount.submittingBind') : t('taAccount.submitBind')}
                        </UiButton>
                    </div>
                </label>
            </form>

            {(localValidationError || errorMessage) && (
                <UiStatePanel
                    state="error"
                    compact
                    role="alert"
                    message={localValidationError || errorMessage}
                />
            )}

            {pendingCommand && (
                <div className="ta-pending-box" role="status">
                    <h4>{t('taAccount.pendingTitle')}</h4>
                    <p>{t('taAccount.pendingDescription')}</p>
                    <div className="ta-command-row">
                        <code className="ta-command-code">{pendingCommand}</code>
                        <UiButton
                            type="button"
                            variant="tonal"
                            size="sm"
                            icon={copied ? 'check' : 'content_copy'}
                            className="ta-copy-btn"
                            onClick={() => void copyApprovalCommand()}
                        >
                            {copied ? t('taAccount.copiedCommand') : t('taAccount.copyCommand')}
                        </UiButton>
                    </div>
                    <a
                        href="https://qm.qq.com/q/ca25kxwf0k"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ta-group-link"
                    >
                        {t('nav.join_us_qq')}
                    </a>
                </div>
            )}
        </section>
    )
}

export default TaUpgradeCard
