import { useEffect, useState } from 'react'
import axios from 'axios'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import { notificationActions } from '@/stores/notification.ts'
import './ChangeAvatarComponent.css'

export interface AvatarChoice {
    id: string
    url: string
}

export function ChangeAvatarComponent({ onSaved }: { onSaved: (url: string) => void }) {
    const { t } = useTranslation()
    const [avatars, setAvatars] = useState<AvatarChoice[]>([])
    const [selectedAvatarId, setSelectedAvatarId] = useState<string | null>(null)
    const [saving, setSaving] = useState<boolean>(false)

    useEffect(() => {
        let cancelled = false
        async function loadAvatars() {
            try {
                const response = await axios.get<AvatarChoice[]>(
                    'https://api.qoriginal.vip/qo/authorization/avatars/all'
                )
                if (!cancelled) {
                    setAvatars(Array.isArray(response.data) ? response.data : [])
                }
            } catch (error) {
                console.error('Failed to fetch avatars:', error)
            }
        }
        void loadAvatars()
        return () => {
            cancelled = true
        }
    }, [])

    const selectedAvatar = avatars.find(avatar => avatar.id === selectedAvatarId)

    async function saveAvatar(): Promise<void> {
        if (!selectedAvatar || saving) {
            notificationActions.warning(t('avatarPage.selectFirst'))
            return
        }
        setSaving(true)
        try {
            const { data } = await axios.post<{ result: boolean }>(
                'https://api.qoriginal.vip/qo/authorization/account/card/custom',
                { avatar: selectedAvatar.id },
                {
                    headers: {
                        token: localStorage.getItem('token') || '',
                    },
                }
            )
            if (data?.result !== true) throw new Error('Avatar update rejected')
            onSaved(selectedAvatar.url)
            notificationActions.success(t('avatarPage.saved'))
        } catch (error) {
            console.error('Failed to save avatar:', error)
            notificationActions.error(t('avatarPage.saveFailed'))
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="change-avatar-panel">
            <h4>{t('avatarPage.choose')}</h4>
            <div className="avatar-list">
                {avatars.map(avatar => {
                    const selected = avatar.id === selectedAvatarId
                    return (
                        <button
                            key={avatar.id}
                            type="button"
                            className={`avatar-item${selected ? ' selected' : ''}`}
                            aria-pressed={selected}
                            disabled={saving}
                            onClick={() => setSelectedAvatarId(avatar.id)}
                        >
                            <img src={avatar.url} alt={avatar.id} className="avatar-image" />
                        </button>
                    )
                })}
            </div>
            <UiButton
                type="button"
                variant="filled"
                className="save-avatar-btn"
                loading={saving}
                disabled={saving || !selectedAvatar}
                onClick={() => void saveAvatar()}
            >
                {t('avatarPage.save')}
            </UiButton>
        </div>
    )
}

export default ChangeAvatarComponent
