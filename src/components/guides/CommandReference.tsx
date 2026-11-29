import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import UiSearchField from '@/components/ui/UiSearchField.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import { commands } from '@/data/commandReference.js'
import './CommandReference.css'

interface DependencyRule {
    key: string
    value: string
}

interface RawCommandOption {
    value: string
    label: string
}

interface LocalizedCommandOption extends RawCommandOption {
    description: string
}

interface RawCommandArg {
    key: string
    required?: boolean
    placeholder?: string
    dynamic?: string
    suggestions?: string[]
    options?: RawCommandOption[]
    dependsOn?: DependencyRule
    dependsOnAny?: DependencyRule[]
}

interface LocalizedCommandArg extends Omit<RawCommandArg, 'options'> {
    label: string
    options?: LocalizedCommandOption[]
}

interface RawCommandDef {
    name: string
    usage: string
    keywords: string[]
    args: RawCommandArg[]
}

interface LocalizedCommandDef extends Omit<RawCommandDef, 'args'> {
    category: string
    description: string
    args: LocalizedCommandArg[]
}

interface CompletionOption {
    type: 'command' | 'argument'
    value: string
    label: string
    description: string
    command: LocalizedCommandDef
    argKey?: string
    argValue?: string
}

function commandKey(command: RawCommandDef): string {
    return command.name.replace(/^\//, '')
}

function dependencyMatches(
    command: LocalizedCommandDef,
    dependency: DependencyRule,
    selectedArgs: Record<string, string>
): boolean {
    return selectedArgs[`${command.name}:${dependency.key}`] === dependency.value
}

function isArgVisible(
    command: LocalizedCommandDef,
    arg: LocalizedCommandArg,
    selectedArgs: Record<string, string>
): boolean {
    if (arg.dependsOn) {
        return dependencyMatches(command, arg.dependsOn, selectedArgs)
    }
    if (arg.dependsOnAny) {
        return arg.dependsOnAny.some((dep) => dependencyMatches(command, dep, selectedArgs))
    }
    return true
}

function visibleArgsFor(
    command: LocalizedCommandDef,
    selectedArgs: Record<string, string>
): LocalizedCommandArg[] {
    return command.args.filter((arg) => isArgVisible(command, arg, selectedArgs))
}

function composeCommandString(
    command: LocalizedCommandDef,
    selectedArgs: Record<string, string>
): string {
    const args = visibleArgsFor(command, selectedArgs)
    if (!args.length) {
        return command.name
    }
    return [
        command.name,
        ...args
            .filter((arg) => arg.required || selectedArgs[`${command.name}:${arg.key}`])
            .map(
                (arg) =>
                    selectedArgs[`${command.name}:${arg.key}`] ||
                    `<${arg.placeholder || arg.label}>`
            ),
    ].join(' ')
}

export function CommandReference() {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()
    const rawCommands = commands as RawCommandDef[]

    const [query, setQuery] = useState<string>('/')
    const [activeCommandName, setActiveCommandName] = useState<string>(rawCommands[0].name)
    const [selectedArgs, setSelectedArgs] = useState<Record<string, string>>({})

    const localizedCommands = useMemo<LocalizedCommandDef[]>(() => {
        return rawCommands.map((command) => {
            const key = commandKey(command)
            return {
                ...command,
                category: t(`commandPage.categories.${key}`),
                description: t(`commandPage.descriptions.${key}`),
                args: command.args.map((arg) => ({
                    ...arg,
                    label: t(`commandPage.argumentLabels.${arg.key}`),
                    options: arg.options?.map((option) => ({
                        ...option,
                        description: t(`commandPage.options.${key}.${arg.key}.${option.value}`),
                    })),
                })),
            }
        })
    }, [rawCommands, t])

    const suggestionsForArg = useCallback(
        (arg: LocalizedCommandArg): LocalizedCommandOption[] => {
            if (arg.options) {
                return arg.options
            }
            if (arg.suggestions) {
                return arg.suggestions.map((value) => ({
                    value,
                    label: value,
                    description: t('commandPage.fill', { label: arg.label }),
                }))
            }
            if (arg.dynamic === 'onlinePlayerNames') {
                return [
                    {
                        value: '<player>',
                        label: '<player>',
                        description: t('commandPage.onlinePlayerHint'),
                    },
                ]
            }
            if (arg.dynamic === 'fakePlayerNames') {
                return [
                    {
                        value: '<fakePlayer>',
                        label: '<fakePlayer>',
                        description: t('commandPage.fakePlayerHint'),
                    },
                ]
            }
            const token = `<${arg.placeholder || arg.label}>`
            return [
                {
                    value: token,
                    label: token,
                    description: t('commandPage.fill', { label: arg.label }),
                },
            ]
        },
        [t]
    )

    const normalizedQuery = query.trim().toLowerCase()

    const filteredCommands = useMemo(() => {
        const term = normalizedQuery.replace(/^\//, '')
        if (!term) return localizedCommands
        return localizedCommands.filter((command) => {
            const haystack = [
                command.name,
                command.category,
                command.description,
                command.usage,
                ...command.keywords,
                ...command.args.flatMap(
                    (arg) =>
                        arg.options?.map((option) => `${option.label} ${option.description}`) || []
                ),
            ]
                .join(' ')
                .toLowerCase()
            return haystack.includes(term)
        })
    }, [localizedCommands, normalizedQuery])

    const activeCommand = useMemo(
        () =>
            localizedCommands.find((command) => command.name === activeCommandName) ||
            filteredCommands[0] ||
            localizedCommands[0],
        [activeCommandName, filteredCommands, localizedCommands]
    )

    const completionOptions = useMemo<CompletionOption[]>(() => {
        const term = normalizedQuery
        if (!term || term === '/') {
            return localizedCommands.slice(0, 10).map((command) => ({
                type: 'command',
                value: command.name,
                label: command.name,
                description: command.description,
                command,
            }))
        }
        if (!term.includes(' ')) {
            return filteredCommands.slice(0, 10).map((command) => ({
                type: 'command',
                value: command.name,
                label: command.name,
                description: command.description,
                command,
            }))
        }

        const parts = term.split(/\s+/)
        const commandName = parts[0]
        const command = localizedCommands.find(
            (item) => item.name === commandName || item.name.slice(1) === commandName
        )
        const argIndex = Math.max(0, parts.length - 2)
        const arg = command ? visibleArgsFor(command, selectedArgs)[argIndex] : null
        const partial = parts[parts.length - 1] || ''
        if (!command || !arg) return []

        return suggestionsForArg(arg)
            .filter((option) => option.value.toLowerCase().includes(partial))
            .map((option) => ({
                type: 'argument',
                value: [...parts.slice(0, -1), option.value].join(' '),
                label: option.label,
                description: option.description,
                command,
                argKey: arg.key,
                argValue: option.value,
            }))
    }, [filteredCommands, localizedCommands, normalizedQuery, selectedArgs, suggestionsForArg])

    const composedCommand = useMemo(
        () => composeCommandString(activeCommand, selectedArgs),
        [activeCommand, selectedArgs]
    )

    const selectCommand = (command: LocalizedCommandDef) => {
        setActiveCommandName(command.name)
        setQuery(command.name)
    }

    const applyCompletion = (option: CompletionOption) => {
        setActiveCommandName(option.command.name)
        if (option.type === 'argument' && option.argKey && option.argValue !== undefined) {
            const nextSelected: Record<string, string> = {
                ...selectedArgs,
                [`${option.command.name}:${option.argKey}`]: option.argValue,
            }
            setSelectedArgs(nextSelected)
            setQuery(composeCommandString(option.command, nextSelected))
            return
        }
        setQuery(option.value)
    }

    const setArg = (command: LocalizedCommandDef, arg: LocalizedCommandArg, value: string) => {
        const draftSelected: Record<string, string> = {
            ...selectedArgs,
            [`${command.name}:${arg.key}`]: value,
        }
        const visibleKeys = new Set(
            visibleArgsFor(command, draftSelected).map((item) => item.key)
        )
        const nextSelected: Record<string, string> = {
            ...Object.fromEntries(
                Object.entries(selectedArgs).filter(([key]) => {
                    const [, argKey] = key.split(':')
                    return visibleKeys.has(argKey)
                })
            ),
            [`${command.name}:${arg.key}`]: value,
        }
        setSelectedArgs(nextSelected)
        setQuery(composeCommandString(command, nextSelected))
    }

    const copyCommand = async () => {
        await navigator.clipboard?.writeText(composedCommand)
    }

    const activeVisibleArgs = visibleArgsFor(activeCommand, selectedArgs)

    return (
        <section className="command-reference">
            <header className="command-header">
                <h1>{t('commandPage.title')}</h1>
                <p>{t('commandPage.description')}</p>
            </header>

            <div className="command-console">
                <UiSearchField
                    value={query}
                    onChange={setQuery}
                    onClear={() => setQuery('/')}
                    className="command-search"
                    label={t('commandPage.command')}
                    placeholder="/"
                />

                <div className="completion-list" aria-label={t('commandPage.completion')}>
                    {completionOptions.map((option) => (
                        <button
                            key={`${option.type}:${option.value}`}
                            type="button"
                            className="completion-item"
                            onClick={() => applyCompletion(option)}
                        >
                            {isModernUi ? <md-ripple /> : null}
                            <strong>{option.label}</strong>
                            <span>{option.description}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="command-layout">
                <nav className="command-list" aria-label={t('commandPage.list')}>
                    {filteredCommands.map((command) => (
                        <button
                            key={command.name}
                            type="button"
                            className={`command-list-item${command.name === activeCommand.name ? ' is-active' : ''}`}
                            onClick={() => selectCommand(command)}
                        >
                            {isModernUi ? <md-ripple /> : null}
                            <span>{command.category}</span>
                            <strong>{command.name}</strong>
                            <small>{command.description}</small>
                        </button>
                    ))}
                </nav>

                <article className="command-detail">
                    <div className="detail-heading">
                        <span>{activeCommand.category}</span>
                        <h2>{activeCommand.name}</h2>
                        <p>{activeCommand.description}</p>
                    </div>

                    <div className="usage-block">
                        <span>{t('commandPage.usage')}</span>
                        <code>{activeCommand.usage}</code>
                    </div>

                    {activeVisibleArgs.length ? (
                        <div className="arg-builder">
                            {activeVisibleArgs.map((arg) => (
                                <section key={arg.key} className="arg-section">
                                    <h3>
                                        {arg.label}
                                        {!arg.required ? (
                                            <span>{t('commandPage.optional')}</span>
                                        ) : null}
                                    </h3>
                                    <div className="arg-options">
                                        {suggestionsForArg(arg).map((option) => {
                                            const isSelected =
                                                selectedArgs[`${activeCommand.name}:${arg.key}`] ===
                                                option.value
                                            return (
                                                <button
                                                    key={option.value}
                                                    type="button"
                                                    className={`arg-option${isSelected ? ' is-selected' : ''}`}
                                                    onClick={() =>
                                                        setArg(activeCommand, arg, option.value)
                                                    }
                                                >
                                                    {isModernUi ? <md-ripple /> : null}
                                                    <strong>{option.label}</strong>
                                                    <span>{option.description}</span>
                                                </button>
                                            )
                                        })}
                                    </div>
                                </section>
                            ))}
                        </div>
                    ) : null}

                    <div className="command-output">
                        <span>{t('commandPage.generated')}</span>
                        <code>{composedCommand}</code>
                        <UiButton
                            variant="tonal"
                            icon="content_copy"
                            onClick={() => void copyCommand()}
                        >
                            {t('commandPage.copy')}
                        </UiButton>
                    </div>
                </article>
            </div>
        </section>
    )
}

export default CommandReference
