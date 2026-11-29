import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import BeaconColorComponent from '@/components/BeaconColorComponent.tsx'
import CoverGeneratorComponent from '@/components/CoverGeneratorComponent.tsx'
import FortuneComponent from '@/components/FortuneComponent.tsx'
import UiPageHeader from '@/components/ui/UiPageHeader.tsx'
import UiTabs from '@/components/ui/UiTabs.tsx'
import './MiscPage.css'

type MiscTabKey = 'fortune' | 'beacon-color' | 'cover-generator'

export function MiscPage() {
    const { t } = useTranslation()
    const [activeKey, setActiveKey] = useState<MiscTabKey>('fortune')

    const menuItems = useMemo(
        () => [
            {
                key: 'fortune',
                label: t('miscPage.fortune'),
                icon: 'auto_awesome',
            },
            {
                key: 'beacon-color',
                label: t('miscPage.beacon_color'),
                icon: 'light_mode',
            },
            {
                key: 'cover-generator',
                label: t('miscPage.cover_generator'),
                icon: 'image',
            },
        ],
        [t]
    )

    return (
        <div className="misc-page page-shell">
            <UiPageHeader
                title={t('miscPage.title')}
                subtitle={t('miscPage.description')}
                divider={false}
            >
                <UiTabs
                    value={activeKey}
                    items={menuItems}
                    variant="tabs"
                    ariaLabel={t('miscPage.nav_label')}
                    onChange={(nextKey) => setActiveKey(nextKey as MiscTabKey)}
                />
            </UiPageHeader>

            <section className="content">
                {activeKey === 'fortune' ? (
                    <FortuneComponent />
                ) : activeKey === 'beacon-color' ? (
                    <BeaconColorComponent />
                ) : (
                    <CoverGeneratorComponent />
                )}
            </section>
        </div>
    )
}

export default MiscPage
