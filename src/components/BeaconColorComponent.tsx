import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatCard from '@/components/ui/UiStatCard.tsx'
import UiStatGrid from '@/components/ui/UiStatGrid.tsx'
import './BeaconColorComponent.css'

type RgbTuple = [number, number, number]

interface GlassColor {
    key: string
    label: string
    hex: string
    rgb: RgbTuple
}

interface BeaconSequenceResult {
    colors: GlassColor[]
    rgb: RgbTuple
    error: number
}

const GLASS_COLORS: GlassColor[] = [
    { key: 'white', label: '白色', hex: '#f9fffe', rgb: [249, 255, 254] },
    { key: 'orange', label: '橙色', hex: '#f9801d', rgb: [249, 128, 29] },
    { key: 'magenta', label: '品红色', hex: '#c74ebd', rgb: [199, 78, 189] },
    { key: 'light_blue', label: '淡蓝色', hex: '#3ab3da', rgb: [58, 179, 218] },
    { key: 'yellow', label: '黄色', hex: '#fed83d', rgb: [254, 216, 61] },
    { key: 'lime', label: '黄绿色', hex: '#80c71f', rgb: [128, 199, 31] },
    { key: 'pink', label: '粉红色', hex: '#f38baa', rgb: [243, 139, 170] },
    { key: 'gray', label: '灰色', hex: '#474f52', rgb: [71, 79, 82] },
    { key: 'light_gray', label: '淡灰色', hex: '#9d9d97', rgb: [157, 157, 151] },
    { key: 'cyan', label: '青色', hex: '#169c9c', rgb: [22, 156, 156] },
    { key: 'purple', label: '紫色', hex: '#8932b8', rgb: [137, 50, 184] },
    { key: 'blue', label: '蓝色', hex: '#3c44aa', rgb: [60, 68, 170] },
    { key: 'brown', label: '棕色', hex: '#835432', rgb: [131, 84, 50] },
    { key: 'green', label: '绿色', hex: '#5e7c16', rgb: [94, 124, 22] },
    { key: 'red', label: '红色', hex: '#b02e26', rgb: [176, 46, 38] },
    { key: 'black', label: '黑色', hex: '#1d1d21', rgb: [29, 29, 33] },
]

function hexToRgb(hex: string): RgbTuple {
    const normalized = hex.replace('#', '').padEnd(6, '0').slice(0, 6)
    return [
        Number.parseInt(normalized.slice(0, 2), 16),
        Number.parseInt(normalized.slice(2, 4), 16),
        Number.parseInt(normalized.slice(4, 6), 16),
    ]
}

function rgbToHex(rgb: RgbTuple): string {
    return `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`
}

function mixBeamColor(currentColor: RgbTuple | null, nextColor: RgbTuple): RgbTuple {
    if (!currentColor) return nextColor
    return [
        Math.floor((currentColor[0] + nextColor[0]) / 2),
        Math.floor((currentColor[1] + nextColor[1]) / 2),
        Math.floor((currentColor[2] + nextColor[2]) / 2),
    ]
}

function colorDistance(a: RgbTuple, b: RgbTuple): number {
    return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)
}

function calculateBestSequence(targetRgb: RgbTuple, maxLength: number): BeaconSequenceResult {
    let best: BeaconSequenceResult = {
        colors: [GLASS_COLORS[0]],
        rgb: GLASS_COLORS[0].rgb,
        error: colorDistance(GLASS_COLORS[0].rgb, targetRgb),
    }

    function visit(depth: number, currentRgb: RgbTuple | null, colors: GlassColor[]) {
        if (colors.length > 0 && currentRgb) {
            const error = colorDistance(currentRgb, targetRgb)
            if (error < best.error) {
                best = { colors: [...colors], rgb: [...currentRgb], error }
            }
        }
        if (depth >= maxLength) return

        for (const glassColor of GLASS_COLORS) {
            visit(depth + 1, mixBeamColor(currentRgb, glassColor.rgb), [...colors, glassColor])
        }
    }

    visit(0, null, [])
    return best
}

const LAYER_COUNTS = [1, 2, 3, 4] as const

export function BeaconColorComponent() {
    const { t } = useTranslation()
    const [targetColor, setTargetColor] = useState<string>('#f9fffe')
    const [sequenceLength, setSequenceLength] = useState<number>(3)
    const [result, setResult] = useState<BeaconSequenceResult>(() =>
        calculateBestSequence(hexToRgb('#f9fffe'), 3)
    )

    const handleHexTextChange = (raw: string) => {
        const cleanValue = raw.startsWith('#') ? raw : `#${raw}`
        setTargetColor(cleanValue.slice(0, 7))
    }

    const calculate = () => {
        setResult(calculateBestSequence(hexToRgb(targetColor), sequenceLength))
    }

    const approximateHex = rgbToHex(result.rgb)

    return (
        <section className="beacon-panel">
            <div className="tool-bar">
                <div>
                    <h2>{t('beaconPage.title')}</h2>
                </div>
                <span className="edition-badge">{t('beaconPage.javaOnly')}</span>
            </div>

            <div className="control-panel">
                <label className="field">
                    <span>{t('beaconPage.targetColor')}</span>
                    <div className="color-row">
                        <input
                            type="color"
                            className="color-picker"
                            value={targetColor}
                            onChange={(event) => setTargetColor(event.target.value)}
                        />
                        <input
                            type="text"
                            className="text-input"
                            spellCheck={false}
                            value={targetColor}
                            onChange={(event) => handleHexTextChange(event.target.value)}
                        />
                    </div>
                </label>

                <label className="field">
                    <span>{t('beaconPage.maxLayers')}</span>
                    <select
                        className="text-input"
                        value={sequenceLength}
                        onChange={(event) => setSequenceLength(Number(event.target.value))}
                    >
                        {LAYER_COUNTS.map((count) => (
                            <option key={count} value={count}>
                                {t('beaconPage.layers', { count })}
                            </option>
                        ))}
                    </select>
                </label>

                <UiButton variant="filled" icon="palette" onClick={calculate}>
                    {t('beaconPage.calculate')}
                </UiButton>
            </div>

            <UiStatGrid columns={2}>
                <UiStatCard
                    label={t('beaconPage.approximate')}
                    value={approximateHex}
                    icon="colorize"
                    tone="primary"
                >
                    <div className="color-preview" style={{ backgroundColor: approximateHex }} />
                </UiStatCard>
                <UiStatCard
                    label={t('beaconPage.error')}
                    value={result.error.toFixed(2)}
                    helper={t('beaconPage.errorHint')}
                    icon="difference"
                />
            </UiStatGrid>

            <div className="sequence-panel">
                <div className="section-head">
                    <h3>{t('beaconPage.sequence')}</h3>
                    <span>{t('beaconPage.layers', { count: result.colors.length })}</span>
                </div>
                <div className="glass-list">
                    {result.colors.map((color, index) => (
                        <div key={`${color.key}-${index}`} className="glass-item">
                            <div className="swatch" style={{ backgroundColor: color.hex }} />
                            <div>
                                <strong>
                                    {index + 1}. {t(`beaconColors.${color.key}`)}
                                </strong>
                                <span>{color.hex}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}

export default BeaconColorComponent
