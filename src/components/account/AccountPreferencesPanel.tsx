import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useOnboardingGuide } from '@/composables/useOnboardingGuide.ts'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import TaFeatureNotice from '@/components/account/TaFeatureNotice.tsx'
import UiSwitch from '@/components/ui/UiSwitch.tsx'
import UiTabs from '@/components/ui/UiTabs.tsx'
import './AccountPreferencesPanel.css'

export interface AccountPreferencesPanelProps {
    isTaAccount?: boolean
    requiredPlaytime?: number
    kotshiQueryEnabled?: boolean
    kotshiQuerySettingLoaded?: boolean
    kotshiQuerySettingSaving?: boolean
    kotshiQuerySettingFeedback?: string
    kotshiQuerySettingFeedbackType?: string
    qbotActiveResponseEnabled?: boolean
    qbotActiveResponseSettingLoaded?: boolean
    qbotActiveResponseSettingSaving?: boolean
    onUpdateKotshiQueryEnabled: (next: boolean) => void
    onUpdateQbotActiveResponseEnabled: (next: boolean) => void
    onGoOverview: () => void
}

export function AccountPreferencesPanel({
    isTaAccount = false,
    requiredPlaytime = 180,
    kotshiQueryEnabled = true,
    kotshiQuerySettingLoaded = false,
    kotshiQuerySettingSaving = false,
    kotshiQuerySettingFeedback = '',
    kotshiQuerySettingFeedbackType = '',
    qbotActiveResponseEnabled = true,
    qbotActiveResponseSettingLoaded = false,
    qbotActiveResponseSettingSaving = false,
    onUpdateKotshiQueryEnabled,
    onUpdateQbotActiveResponseEnabled,
    onGoOverview,
}: AccountPreferencesPanelProps) {
    const { isGuideButtonVisible, setGuideButtonVisible } = useOnboardingGuide()
    const {
        homeCardThemeEnabled,
        isModernUi,
        osPrefersDark,
        setHomeCardThemeEnabled,
        setThemePreference,
        setUiMode,
        themePreference,
    } = useUiPreferences()
    const { t } = useTranslation()

    const systemThemeLabel = useMemo(
        () =>
            t('preferencesPage.themeSystem', {
                current: t(osPrefersDark ? 'preferencesPage.dark' : 'preferencesPage.light'),
            }),
        [osPrefersDark, t]
    )

    const themeOptions = useMemo(
        () => [
            { key: 'system', label: systemThemeLabel, icon: 'contrast' },
            { key: 'light', label: t('preferencesPage.light'), icon: 'light_mode' },
            { key: 'dark', label: t('preferencesPage.dark'), icon: 'dark_mode' },
        ],
        [systemThemeLabel, t]
    )

    function handleSetTheme(nextKey: string | number): void {
        const nextTheme = String(nextKey)
        if (nextTheme !== 'system' && nextTheme !== 'light' && nextTheme !== 'dark') return
        setThemePreference(nextTheme, { animate: true })
    }

    function handleToggleUiExperience(checked: boolean): void {
        setUiMode(checked ? 'modern' : 'classic', { animate: true })
    }

    return (
        <section className="panel preferences-panel">
            <header className="panel-header">
                <div>
                    <h2 className="panel-title">{t('preferencesPage.title')}</h2>
                </div>
            </header>

            {kotshiQuerySettingFeedback && (
                <p
                    className={`feedback${kotshiQuerySettingFeedbackType ? ` ${kotshiQuerySettingFeedbackType}` : ''}`}
                    role="status"
                >
                    {kotshiQuerySettingFeedback}
                </p>
            )}

            <div className="preference-groups">
                <section className="preference-group">
                    <header className="preference-group-header">
                        <h3>{t('preferencesPage.appearanceGroup')}</h3>
                    </header>
                    <div className="preference-list">
                        <section className="preference-row preference-row--featured">
                            <div className="preference-copy">
                                <div className="preference-title-line">
                                    <h3>{t('preferencesPage.uiExperience')}</h3>
                                    <span
                                        className={`ui-experience-badge${isModernUi ? ' is-modern' : ''}`}
                                    >
                                        {isModernUi
                                            ? t('preferencesPage.uiModern')
                                            : t('preferencesPage.uiClassic')}
                                    </span>
                                </div>
                                <p>{t('preferencesPage.uiExperienceDescription')}</p>
                            </div>
                            <UiSwitch
                                checked={isModernUi}
                                statusText={
                                    isModernUi
                                        ? t('preferencesPage.uiModern')
                                        : t('preferencesPage.uiClassic')
                                }
                                ariaLabel={t('preferencesPage.uiExperience')}
                                onChange={handleToggleUiExperience}
                            />
                        </section>

                        <section className="preference-row">
                            <div className="preference-copy">
                                <h3>{t('preferencesPage.defaultTheme')}</h3>
                                <p>{t('preferencesPage.themeDescription')}</p>
                            </div>
                            <UiTabs
                                value={themePreference}
                                items={themeOptions}
                                variant="segmented"
                                ariaLabel={t('preferencesPage.defaultTheme')}
                                className="theme-segmented-tabs"
                                onChange={handleSetTheme}
                            />
                        </section>

                        {isModernUi && (
                            <section className="preference-row">
                                <div className="preference-copy">
                                    <h3>{t('preferencesPage.homeCardTheme')}</h3>
                                    <p>{t('preferencesPage.homeCardThemeDescription')}</p>
                                </div>
                                <UiSwitch
                                    checked={homeCardThemeEnabled}
                                    statusText={
                                        homeCardThemeEnabled
                                            ? t('preferencesPage.enabled')
                                            : t('preferencesPage.disabled')
                                    }
                                    ariaLabel={t('preferencesPage.homeCardTheme')}
                                    onChange={checked =>
                                        setHomeCardThemeEnabled(checked, { animate: true })
                                    }
                                />
                            </section>
                        )}
                    </div>
                </section>

                <section className="preference-group">
                    <header className="preference-group-header">
                        <h3>{t('preferencesPage.guidanceGroup')}</h3>
                    </header>
                    <div className="preference-list">
                        <section className="preference-row">
                            <div className="preference-copy">
                                <h3>{t('preferencesPage.guideButton')}</h3>
                                <p>{t('preferencesPage.guideButtonDescription')}</p>
                            </div>
                            <UiSwitch
                                checked={isGuideButtonVisible}
                                statusText={t('preferencesPage.showButton')}
                                ariaLabel={t('preferencesPage.guideButton')}
                                onChange={setGuideButtonVisible}
                            />
                        </section>
                    </div>
                </section>

                <section className="preference-group">
                    <header className="preference-group-header">
                        <h3>{t('preferencesPage.privacyGroup')}</h3>
                    </header>
                    {isTaAccount ? (
                        <div className="preference-ta-gate">
                            <TaFeatureNotice
                                title={t('taAccount.featureGateTitle')}
                                message={t('taAccount.featureGateKotshi', {
                                    required: requiredPlaytime,
                                })}
                                actionLabel={t('taAccount.goOverview')}
                                onAction={onGoOverview}
                            />
                        </div>
                    ) : (
                        <div className="preference-list">
                            <section className="preference-row">
                                <div className="preference-copy">
                                    <h3>{t('preferencesPage.kotshiQuery')}</h3>
                                    <p>{t('preferencesPage.kotshiQueryDescription')}</p>
                                </div>
                                <UiSwitch
                                    checked={kotshiQueryEnabled}
                                    statusText={
                                        kotshiQuerySettingSaving
                                            ? t('preferencesPage.saving')
                                            : kotshiQueryEnabled
                                              ? t('preferencesPage.enabled')
                                              : t('preferencesPage.disabled')
                                    }
                                    disabled={!kotshiQuerySettingLoaded || kotshiQuerySettingSaving}
                                    ariaLabel={t('preferencesPage.kotshiQuery')}
                                    onChange={onUpdateKotshiQueryEnabled}
                                />
                            </section>

                            <section className="preference-row">
                                <div className="preference-copy">
                                    <h3>{t('preferencesPage.qbotActiveResponse')}</h3>
                                    <p>{t('preferencesPage.qbotActiveResponseDescription')}</p>
                                </div>
                                <UiSwitch
                                    checked={qbotActiveResponseEnabled}
                                    statusText={
                                        qbotActiveResponseSettingSaving
                                            ? t('preferencesPage.saving')
                                            : qbotActiveResponseEnabled
                                              ? t('preferencesPage.enabled')
                                              : t('preferencesPage.disabled')
                                    }
                                    disabled={
                                        !qbotActiveResponseSettingLoaded ||
                                        qbotActiveResponseSettingSaving
                                    }
                                    ariaLabel={t('preferencesPage.qbotActiveResponse')}
                                    onChange={onUpdateQbotActiveResponseEnabled}
                                />
                            </section>
                        </div>
                    )}
                </section>
            </div>
        </section>
    )
}

export default AccountPreferencesPanel
