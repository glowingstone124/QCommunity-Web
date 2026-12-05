export type ColorTheme = 'light' | 'dark'
export type ColorPresetName =
    | 'blue'
    | 'cyan'
    | 'green'
    | 'violet'
    | 'orange'
    | 'amber'
    | 'sage'
    | 'slateBlue'
    | 'dustyRose'

export interface ColorPreset {
    readonly name: ColorPresetName
    readonly sourceColor: string
}

export interface ColorConfig {
    sourceColor: string
    theme: ColorTheme
    contrastRatio: number
    toneRange: number
    chromaScale: number
    hueShift: number
    gamma: number
}

export interface ColorRamp {
    readonly sourceColor: string
    readonly theme?: ColorTheme
    readonly foreground: string
    readonly darkForeground: string
    readonly lightForeground: string
    readonly background: string
    sample(t: number): string
    quantize(count: number): readonly string[]
}

export const DEFAULT_COLOR_CONFIG: Readonly<ColorConfig>
export const COVER_SOURCE_PRESETS: readonly ColorPreset[]

export function generateColorRamp(config?: Partial<ColorConfig>): ColorRamp
