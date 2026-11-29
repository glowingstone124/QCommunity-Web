import {
    cloneElement,
    useCallback,
    useLayoutEffect,
    useRef,
    useState,
    type ReactElement,
    type Ref,
} from 'react'

/**
 * CSS class driven enter/leave transitions.
 *
 * Class lifecycle (`name` = "fade"):
 *   enter:  fade-enter-from + fade-enter-active  ->  fade-enter-active + fade-enter-to  ->  (none)
 *   leave:  fade-leave-from + fade-leave-active  ->  fade-leave-active + fade-leave-to  ->  unmounted
 * The transition/animation duration is read from the computed style once the active class
 * is applied, so `prefers-reduced-motion` overrides in CSS shorten it automatically.
 */

type Phase =
    | 'gone'
    | 'enter-from'
    | 'enter-to'
    | 'idle'
    | 'leave-from'
    | 'leave-to'

export interface TransitionProps {
    /** CSS class prefix, e.g. "options-modal". */
    name: string
    show: boolean
    /** Play the enter transition on first mount when `show` is initially true. */
    appear?: boolean
    onEntered?: () => void
    onExited?: () => void
    /** A single DOM element. Its own `ref` is preserved. */
    children: ReactElement<{ className?: string; ref?: Ref<HTMLElement> }>
}

function parseTimes(value: string): number[] {
    return value.split(',').map((part) => {
        const text = part.trim()
        if (!text) return 0
        const seconds = text.endsWith('ms') ? parseFloat(text) / 1000 : parseFloat(text)
        return Number.isFinite(seconds) ? seconds : 0
    })
}

function maxTimeMs(durations: string, delays: string): number {
    const durationList = parseTimes(durations)
    const delayList = parseTimes(delays)
    let max = 0
    for (let index = 0; index < durationList.length; index += 1) {
        const total = durationList[index] + (delayList[index % delayList.length] ?? 0)
        if (total > max) max = total
    }
    return max * 1000
}

function measureMs(element: HTMLElement | null): number {
    if (!element) return 0
    const style = getComputedStyle(element)
    return Math.max(
        maxTimeMs(style.transitionDuration, style.transitionDelay),
        maxTimeMs(style.animationDuration, style.animationDelay)
    )
}

function phaseClassNames(name: string, phase: Phase): string {
    switch (phase) {
        case 'enter-from':
            return `${name}-enter-from ${name}-enter-active`
        case 'enter-to':
            return `${name}-enter-to ${name}-enter-active`
        case 'leave-from':
            return `${name}-leave-from ${name}-leave-active`
        case 'leave-to':
            return `${name}-leave-to ${name}-leave-active`
        default:
            return ''
    }
}

/** Attaches `node` to a child's own ref; returns that ref's cleanup function if it has one. */
function attachRef(ref: Ref<HTMLElement> | undefined, node: HTMLElement | null): (() => void) | undefined {
    if (typeof ref === 'function') {
        const cleanup = ref(node)
        return typeof cleanup === 'function' ? cleanup : undefined
    }
    if (ref) {
        ;(ref as { current: HTMLElement | null }).current = node
    }
    return undefined
}

export function Transition({
    name,
    show,
    appear = false,
    onEntered,
    onExited,
    children,
}: TransitionProps) {
    const [phase, setPhase] = useState<Phase>(show ? (appear ? 'enter-from' : 'idle') : 'gone')
    const elementRef = useRef<HTMLElement | null>(null)
    const onEnteredRef = useRef(onEntered)
    const onExitedRef = useRef(onExited)
    const childRef = children.props.ref

    useLayoutEffect(() => {
        onEnteredRef.current = onEntered
        onExitedRef.current = onExited
    })

    const [previousShow, setPreviousShow] = useState<boolean>(show)
    if (show !== previousShow) {
        setPreviousShow(show)
        if (show) {
            setPhase((current) =>
                current === 'idle' || current === 'enter-from' || current === 'enter-to'
                    ? current
                    : 'enter-from'
            )
        } else {
            setPhase((current) =>
                current === 'gone' || current === 'leave-from' || current === 'leave-to'
                    ? current
                    : 'leave-from'
            )
        }
    }

    useLayoutEffect(() => {
        if (phase === 'enter-from' || phase === 'leave-from') {
            // Let the "from" state paint for one frame before flipping to "to".
            let secondFrame = 0
            const firstFrame = requestAnimationFrame(() => {
                secondFrame = requestAnimationFrame(() => {
                    setPhase(phase === 'enter-from' ? 'enter-to' : 'leave-to')
                })
            })
            return () => {
                cancelAnimationFrame(firstFrame)
                cancelAnimationFrame(secondFrame)
            }
        }
        if (phase === 'enter-to' || phase === 'leave-to') {
            const isLeaving = phase === 'leave-to'
            const timer = window.setTimeout(() => {
                setPhase(isLeaving ? 'gone' : 'idle')
                if (isLeaving) onExitedRef.current?.()
                else onEnteredRef.current?.()
            }, measureMs(elementRef.current))
            return () => window.clearTimeout(timer)
        }
        return undefined
    }, [phase])

    const setElement = useCallback(
        (node: HTMLElement | null): (() => void) | undefined => {
            elementRef.current = node
            const cleanup = attachRef(childRef, node)
            if (!cleanup) return undefined
            return () => {
                elementRef.current = null
                cleanup()
            }
        },
        [childRef]
    )

    if (phase === 'gone') return null

    const stateClassName = phaseClassNames(name, phase)
    const className = [children.props.className, stateClassName].filter(Boolean).join(' ')
    // The callback ref only runs at commit time; it is never read while rendering.
    // eslint-disable-next-line react-hooks/refs
    return cloneElement(children, { className, ref: setElement })
}

export interface SwitchTransitionProps {
    name: string
    /** Changing this key leaves the current child, then enters the new one (out-in). */
    itemKey: string | number
    appear?: boolean
    /** Called once the incoming content has finished its enter transition. */
    onEntered?: () => void
    children: ReactElement<{ className?: string; ref?: Ref<HTMLElement> }>
}

/** Waits for outgoing keyed content to leave before rendering its replacement. */
export function SwitchTransition({
    name,
    itemKey,
    appear = false,
    onEntered,
    children,
}: SwitchTransitionProps) {
    const [displayedKey, setDisplayedKey] = useState<string | number>(itemKey)
    const [hasSwapped, setHasSwapped] = useState<boolean>(false)
    const [snapshot, setSnapshot] = useState<TransitionProps['children']>(children)
    const isLeaving = itemKey !== displayedKey

    // While the key is stable the snapshot tracks live children; once it changes the
    // last snapshot keeps rendering the old content until its leave transition ends.
    if (!isLeaving && snapshot !== children) {
        setSnapshot(children)
    }

    const handleExited = useCallback(() => {
        setHasSwapped(true)
        setDisplayedKey(itemKey)
    }, [itemKey])

    return (
        <Transition
            key={displayedKey}
            name={name}
            show={!isLeaving}
            appear={appear || hasSwapped}
            onEntered={onEntered}
            onExited={handleExited}
        >
            {isLeaving ? snapshot : children}
        </Transition>
    )
}

export default Transition
