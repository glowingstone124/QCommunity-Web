import { useId, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useUiPreferences } from '../../composables/useUiPreferences.ts'
import './UiSearchField.css'

export interface UiSearchFieldProps {
    value: string
    onChange: (nextValue: string) => void
    onSubmit?: (currentValue: string) => void
    onClear?: () => void
    id?: string
    label?: string
    hideLabel?: boolean
    placeholder?: string
    disabled?: boolean
    clearable?: boolean
    landmark?: boolean
    enterKeyHint?: 'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send'
    className?: string
    actions?: ReactNode
}

export function UiSearchField({
    value,
    onChange,
    onSubmit,
    onClear,
    id,
    label = '',
    hideLabel = false,
    placeholder = '',
    disabled = false,
    clearable = true,
    landmark = true,
    enterKeyHint = 'search',
    className = '',
    actions,
}: UiSearchFieldProps) {
    const generatedId = useId()
    const resolvedId = id || `ui-search-${generatedId}`
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        onSubmit?.(value)
    }

    const handleClear = () => {
        onChange('')
        onClear?.()
    }

    const inner = (
        <form className="ui-search__form" onSubmit={handleSubmit}>
            {label ? (
                <label
                    htmlFor={resolvedId}
                    className={`ui-search__label${hideLabel ? ' visually-hidden' : ''}`}
                >
                    {label}
                </label>
            ) : null}

            <div className="ui-search__controls">
                <div className="ui-search__field">
                    {isModernUi ? (
                        <span className="material-symbols-rounded ui-search__leading" aria-hidden="true">
                            search
                        </span>
                    ) : null}
                    <input
                        id={resolvedId}
                        value={value}
                        type="search"
                        placeholder={placeholder}
                        disabled={disabled}
                        enterKeyHint={enterKeyHint}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        className="ui-search__input"
                        onChange={(event) => onChange(event.target.value)}
                    />
                    {clearable && value && !disabled ? (
                        <button
                            type="button"
                            className="ui-search__clear"
                            aria-label={t('common.clear')}
                            onClick={handleClear}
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
                    ) : null}
                </div>

                {actions ? <div className="ui-search__actions">{actions}</div> : null}
            </div>
        </form>
    )

    if (landmark) {
        return <search className={`ui-search${className ? ` ${className}` : ''}`}>{inner}</search>
    }
    return <div className={`ui-search${className ? ` ${className}` : ''}`}>{inner}</div>
}

export default UiSearchField
