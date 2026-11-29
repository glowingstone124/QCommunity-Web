import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import './UiRollingNumber.css'

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

export interface UiRollingNumberProps {
    value: string | number
}

export function UiRollingNumber({ value }: UiRollingNumberProps) {
    const text = String(value)
    const trimmedText = text.trim()
    const isNumeric = /^[+-]?[\d,]+(\.\d+)?%?$/.test(trimmedText)

    const prefersReducedMotion =
        typeof window !== 'undefined' &&
        Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
    const [mounted, setMounted] = useState<boolean>(prefersReducedMotion)

    useEffect(() => {
        if (mounted) return
        const rafId = window.requestAnimationFrame(() => {
            setMounted(true)
        })
        return () => {
            window.cancelAnimationFrame(rafId)
        }
    }, [mounted])

    const chars = useMemo(
        () =>
            Array.from(trimmedText).map((ch, i) => ({
                ch,
                digit: /\d/.test(ch) ? Number(ch) : null,
                key: `${trimmedText.length - i}`,
            })),
        [trimmedText]
    )

    if (!isNumeric) {
        return <span className="ui-rolling">{text}</span>
    }

    return (
        <span className="ui-rolling" aria-label={trimmedText}>
            {chars.map((charItem, index) =>
                charItem.digit !== null ? (
                    <span
                        key={charItem.key}
                        className="ui-rolling__col"
                        aria-hidden="true"
                        style={
                            {
                                '--d': mounted ? charItem.digit : 0,
                                '--i': index,
                            } as CSSProperties
                        }
                    >
                        <span className="ui-rolling__strip">
                            {DIGITS.map((digit) => (
                                <span key={digit}>{digit}</span>
                            ))}
                        </span>
                    </span>
                ) : (
                    <span key={charItem.key} className="ui-rolling__sym" aria-hidden="true">
                        {charItem.ch}
                    </span>
                )
            )}
        </span>
    )
}

export default UiRollingNumber
