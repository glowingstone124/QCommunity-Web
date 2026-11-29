import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import AppNavigation, { type AppNavigationItem } from '@/components/ui/AppNavigation.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import './AccountSidebar.css'

export interface AccountTabConfig {
    id: number
    titleKey?: string
    title?: string
    descriptionKey?: string
    description?: string
}

export interface AccountSidebarProps {
    currentSetting: number
    tabs: AccountTabConfig[]
    onSelect: (tabId: number) => void
    onLogout: () => void
}

export function AccountSidebar({
    currentSetting,
    tabs,
    onSelect,
    onLogout,
}: AccountSidebarProps) {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()

    const navigationItems = useMemo<AppNavigationItem[]>(
        () =>
            tabs.map(tab => ({
                key: tab.id,
                label: tab.titleKey ? t(tab.titleKey) : tab.title || '',
                description: tab.descriptionKey ? t(tab.descriptionKey) : tab.description,
            })),
        [tabs, t]
    )

    return (
        <aside className="side">
            <div className="side-header">
                <h1>{t('accountPage.title')}</h1>
            </div>
            <AppNavigation
                activeKey={currentSetting}
                items={navigationItems}
                ariaLabel={t('accountPage.navigation')}
                density="panel"
                orientation="vertical"
                onSelect={item => onSelect(Number(item.key))}
            />
            <div className="side-foot">
                <button type="button" className="logout-button" onClick={onLogout}>
                    {isModernUi && <md-ripple />}
                    <span className="logout-title">{t('accountPage.logout')}</span>
                    <span className="logout-desc">{t('accountPage.logoutDescription')}</span>
                </button>
            </div>
        </aside>
    )
}

export default AccountSidebar
