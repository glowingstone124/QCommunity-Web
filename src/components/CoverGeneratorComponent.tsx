import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import BlogArticleStudio from './BlogArticleStudio.tsx'
import { ARTICLE_STYLES, articlePalette, getArticleCoverTitle } from '@/utils/articleStudio.js'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import {
    COVER_EFFECTS,
    MAX_COVER_DIMENSION,
    createCoverSeed,
    createCoverBackground,
    isValidCoverDimensions,
} from '@/utils/coverGenerator.js'
import {
    COVER_SOURCE_PRESETS,
    DEFAULT_COLOR_CONFIG,
    generateColorRamp,
} from '@/utils/coverColorRamp.js'
import type { ColorConfig } from '@/utils/coverColorRamp.js'
import { drawCoverTitle, getCoverTitleEffectFontSize, getCoverTitleFontFamily } from '@/utils/coverTitle.js'
import { parseCoverTitleMarkup, resolveCoverTitleRuns } from '@/utils/coverTitleMarkup.js'
import { COVER_ANCHORS, drawCoverLogo } from '@/utils/coverComposition.js'
import { loadCoverLogo } from '@/utils/coverLogo.ts'
import './CoverGeneratorComponent.css'

const DEFAULT_COVER_WIDTH = 2560
const DEFAULT_COVER_HEIGHT = 1440
const MIN_TITLE_FONT_SIZE = 16
const MAX_TITLE_FONT_SIZE = 1024

interface TitleMarkupErrorInfo {
    line: number
    column: number
    message: string
}

interface Dimensions {
    width: number
    height: number
}

function parseNumberOrNaN(raw: string): number {
    if (raw.trim() === '') return Number.NaN
    return Number(raw)
}

function getVideoMimeType(formatName: string): string {
    if (
        typeof MediaRecorder === 'undefined' ||
        typeof MediaRecorder.isTypeSupported !== 'function'
    ) {
        return ''
    }
    const candidatesByFormat: Record<string, string[]> = {
        webm: ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'],
        mp4: ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4'],
        mov: ['video/quicktime;codecs=h264', 'video/quicktime'],
    }
    const candidates = candidatesByFormat[formatName]
    if (!candidates) return ''
    return candidates.find((mimeType) => MediaRecorder.isTypeSupported(mimeType)) || ''
}

export function CoverGeneratorComponent() {
    const { t } = useTranslation()
    const { isModernUi } = useUiPreferences()

    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const motionCanvasRef = useRef<HTMLCanvasElement | null>(null)
    const backgroundImageDataRef = useRef<ImageData | null>(null)
    const backgroundRenderRef = useRef<ReturnType<typeof createCoverBackground> | null>(null)
    const backgroundKeyRef = useRef<string>('')
    const renderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
    const forceBackgroundRef = useRef<boolean>(false)
    const activeVideoRecorderRef = useRef<MediaRecorder | null>(null)
    const activeVideoStreamRef = useRef<MediaStream | null>(null)
    const videoPreviewObjectUrlRef = useRef<string>('')
    const effectDefaultFontSizeRef = useRef<number>(getCoverTitleEffectFontSize('aurora'))
    const mountedRef = useRef<boolean>(true)

    const [title, setTitle] = useState<string>('')
    const [titleFontSize, setTitleFontSize] = useState<number>(() =>
        getCoverTitleEffectFontSize('aurora')
    )
    const [titleFont, setTitleFont] = useState('auto')
    const [articleStyle, setArticleStyle] = useState<keyof typeof ARTICLE_STYLES>('modern')
    const [titleAnchor, setTitleAnchor] = useState('center')
    const [subtitleAnchor, setSubtitleAnchor] = useState('center')
    const [subtitleSize, setSubtitleSize] = useState(100)
    const [edgeInset, setEdgeInset] = useState(6)
    const [textAnimation, setTextAnimation] = useState('words')
    const [logo, setLogo] = useState<{ image: HTMLImageElement; name: string } | null>(null)
    const [logoAnchor, setLogoAnchor] = useState('topRight')
    const [logoSize, setLogoSize] = useState(14)
    const [logoMotion, setLogoMotion] = useState(true)
    const [logoError, setLogoError] = useState(false)
    const logoRequest = useRef(0)
    const [loadedFontFamily, setLoadedFontFamily] = useState<string | null>(null)
    const [titleColorMode, setTitleColorMode] = useState<string>('auto')
    const [titleColor, setTitleColor] = useState<string>('#173A59')
    const [seed, setSeed] = useState<string>(() => createCoverSeed())
    const [sourceColor, setSourceColor] = useState<string>(DEFAULT_COLOR_CONFIG.sourceColor)
    const [baseTheme, setBaseTheme] = useState<'light' | 'dark'>('light')
    const [diamondTheme, setDiamondTheme] = useState<'light' | 'dark'>('dark')
    const [toneRange, setToneRange] = useState<number>(DEFAULT_COLOR_CONFIG.toneRange)
    const [chromaScale, setChromaScale] = useState<number>(DEFAULT_COLOR_CONFIG.chromaScale)
    const [hueShift, setHueShift] = useState<number>(DEFAULT_COLOR_CONFIG.hueShift)
    const [effect, setEffect] = useState<string>('aurora')
    const isDiamondWave = effect === 'diamondWave'
    const theme = isDiamondWave ? diamondTheme : baseTheme
    const [glitch, setGlitch] = useState('none')
    const [playMotion, setPlayMotion] = useState(false)
    const glitchMode = isDiamondWave ? glitch : 'none'
    const [width, setWidth] = useState<number>(DEFAULT_COVER_WIDTH)
    const [height, setHeight] = useState<number>(DEFAULT_COVER_HEIGHT)
    const [format, setFormat] = useState<'webp' | 'png'>('webp')
    const [videoDuration, setVideoDuration] = useState<number>(4)
    const [videoFps, setVideoFps] = useState<number>(24)
    const [videoFormat, setVideoFormat] = useState<'webm' | 'mp4' | 'mov'>('webm')
    const [lightAngle, setLightAngle] = useState<number>(35)
    const [lightSweep, setLightSweep] = useState<number>(180)
    const [animationSpeed, setAnimationSpeed] = useState<number>(1.5)
    const [renderError, setRenderError] = useState<string>('')
    const [downloadError, setDownloadError] = useState<string>('')
    const [videoError, setVideoError] = useState<string>('')
    const [isRecording, setIsRecording] = useState<boolean>(false)
    const [videoProgress, setVideoProgress] = useState<number>(0)
    const [videoPreviewUrl, setVideoPreviewUrl] = useState<string>('')
    const [videoPreviewFormat, setVideoPreviewFormat] = useState<string>('webm')

    const parsedTitleState = useMemo(() => {
        try {
            const doc = parseCoverTitleMarkup(title)
            resolveCoverTitleRuns(doc)
            return {
                doc,
                error: null as TitleMarkupErrorInfo | null,
            }
        } catch (error) {
            const err = error as Error & { line?: number; column?: number }
            return {
                doc: parseCoverTitleMarkup(''),
                error: {
                    line: Number.isInteger(err.line) ? (err.line as number) : 1,
                    column: Number.isInteger(err.column) ? (err.column as number) : 1,
                    message: error instanceof Error ? error.message : String(error),
                } as TitleMarkupErrorInfo,
            }
        }
    }, [title])

    const titleDocument = parsedTitleState.doc
    const titleMarkupError = parsedTitleState.error
    const articleTitle = useMemo(() => getArticleCoverTitle(resolveCoverTitleRuns(titleDocument)), [titleDocument])
    const effectiveSeed = seed.trim() || 'cover'
    const colorConfig = useMemo<ColorConfig>(
        () => ({
            sourceColor,
            theme,
            contrastRatio: DEFAULT_COLOR_CONFIG.contrastRatio,
            toneRange,
            chromaScale,
            hueShift,
            gamma: DEFAULT_COLOR_CONFIG.gamma,
        }),
        [chromaScale, hueShift, sourceColor, theme, toneRange]
    )
    const colorConfigKey = JSON.stringify(colorConfig)
    const colorRamp = useMemo(() => generateColorRamp(colorConfig), [colorConfig])
    const colorRampStops = useMemo(() => colorRamp.quantize(6), [colorRamp])

    const dimensions = useMemo<Dimensions | null>(() => {
        if (!isValidCoverDimensions(width, height)) return null
        return { width, height }
    }, [height, width])

    const validFontSize = useMemo<number | null>(() => {
        return Number.isInteger(titleFontSize) &&
            titleFontSize >= MIN_TITLE_FONT_SIZE &&
            titleFontSize <= MAX_TITLE_FONT_SIZE
            ? titleFontSize
            : null
    }, [titleFontSize])

    const fontFamily = getCoverTitleFontFamily(effect, titleFont)
    const fontReady = loadedFontFamily === fontFamily || !title.trim()
    const articleFont = fontFamily.startsWith('"Newsreader"') ? 'newsreader'
        : fontFamily.startsWith('"SpaceMono"') ? 'spaceMono'
        : fontFamily.startsWith('"JetBrains Mono"') ? 'jetbrains' : 'inter'

    useEffect(() => {
        let cancelled = false
        const fontName = fontFamily.split(',')[0]
        const fonts = [400, 700].map((weight) => document.fonts.load(`${weight} 16px ${fontName}`))
        void Promise.allSettled(fonts).then(() => {
            if (!cancelled) setLoadedFontFamily(fontFamily)
        })
        return () => {
            cancelled = true
        }
    }, [fontFamily])

    const canDownload = Boolean(
        dimensions && validFontSize !== null && !renderError && !titleMarkupError && fontReady
    )
    const canGenerateVideo =
        canDownload &&
        Number.isFinite(videoDuration) &&
        videoDuration >= 2 &&
        videoDuration <= 12 &&
        [24, 30, 60].includes(videoFps) &&
        ['webm', 'mp4', 'mov'].includes(videoFormat) &&
        Number.isFinite(lightAngle) &&
        lightAngle >= 0 &&
        lightAngle <= 360 &&
        Number.isFinite(lightSweep) &&
        lightSweep >= 0 &&
        lightSweep <= 360 &&
        Number.isFinite(animationSpeed) &&
        animationSpeed >= 0.5 &&
        animationSpeed <= 3

    const videoPercent = `${Math.round(videoProgress * 100)}%`
    const previewWidth = dimensions?.width ?? '—'
    const previewHeight = dimensions?.height ?? '—'
    const previewDimensions = `${previewWidth} × ${previewHeight}`
    const canvasAspectRatio = dimensions ? `${dimensions.width} / ${dimensions.height}` : '16 / 9'

    const drawComposition = useCallback((
        context: CanvasRenderingContext2D, frame: ImageData, fontSize: number, progress?: number
    ) => {
        const options = {
            fontSize, fontFamily, colorMode: titleColorMode, textColor: titleColor, colorRamp,
            effect, titleAnchor, subtitleAnchor, subtitleScale: subtitleSize / 100,
            edgeMargin: edgeInset / 100, textAnimation, animationProgress: progress,
            animationSpeed, wordDuration: 0.44 / animationSpeed, wordStagger: 0.12 / animationSpeed,
            logoAnchor, logoSize: logoSize / 100, logoMotion,
        }
        context.putImageData(frame, 0, 0)
        drawCoverLogo(context, logo?.image, frame.width, frame.height, options)
        drawCoverTitle(context, frame, titleDocument, options)
    }, [
        fontFamily, titleColorMode, titleColor, colorRamp, effect, titleAnchor, subtitleAnchor, subtitleSize,
        edgeInset, textAnimation, animationSpeed, logoAnchor, logoSize, logoMotion, logo, titleDocument,
    ])

    const importLogo = async (file: File) => {
        const request = ++logoRequest.current
        try {
            const image = await loadCoverLogo(file)
            if (!mountedRef.current || request !== logoRequest.current) return
            setLogo({ image, name: file.name })
            setLogoError(false)
        } catch {
            if (mountedRef.current && request === logoRequest.current) setLogoError(true)
        }
    }

    const renderCover = useCallback(
        (regenerateBackground = false) => {
            if (titleMarkupError || !fontReady) return
            if (!dimensions) {
                setRenderError(t('coverPage.sizeError'))
                return
            }
            if (validFontSize === null) {
                setRenderError(t('coverPage.fontSizeError'))
                return
            }

            const canvas = canvasRef.current
            if (!canvas) return

            try {
                const { width: imageWidth, height: imageHeight } = dimensions
                const cacheKey = `${effectiveSeed}\u0000${colorConfigKey}\u0000${effect}\u0000${glitchMode}\u0000${imageWidth}\u0000${imageHeight}`
                const needsBackground =
                    regenerateBackground ||
                    !backgroundImageDataRef.current ||
                    backgroundKeyRef.current !== cacheKey
                if (needsBackground) {
                    const background = createCoverBackground(
                        imageWidth,
                        imageHeight,
                        effectiveSeed,
                        effect,
                        colorRamp,
                        { glitch: glitchMode }
                    )
                    backgroundRenderRef.current = background
                    backgroundImageDataRef.current = background.imageData
                    backgroundKeyRef.current = cacheKey
                }

                if (canvas.width !== imageWidth) canvas.width = imageWidth
                if (canvas.height !== imageHeight) canvas.height = imageHeight
                const context = canvas.getContext('2d', { alpha: false })
                if (!context) throw new Error(t('coverPage.canvasUnavailable'))
                const bgData = backgroundImageDataRef.current
                if (!bgData) throw new Error(t('coverPage.canvasUnavailable'))

                drawComposition(context, bgData, validFontSize)
                setRenderError('')
                return true
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error)
                setRenderError(t('coverPage.renderError', { message }))
            }
        },
        [
            colorConfigKey,
            colorRamp,
            dimensions,
            effect,
            effectiveSeed,
            drawComposition,
            fontReady,
            t,
            titleMarkupError,
            glitchMode,
            validFontSize,
        ]
    )

    const captureArticleCover = useCallback(() => {
        if (!renderCover(false)) return null
        const canvas = canvasRef.current
        if (!canvas) return null
        const scale = Math.min(1, 1200 / Math.max(canvas.width, canvas.height))
        const preview = document.createElement('canvas')
        preview.width = Math.max(1, Math.round(canvas.width * scale))
        preview.height = Math.max(1, Math.round(canvas.height * scale))
        const context = preview.getContext('2d')
        if (!context) return null
        context.drawImage(canvas, 0, 0, preview.width, preview.height)
        return preview.toDataURL('image/png')
    }, [renderCover])

    const chooseEffect = (nextEffect: string) => {
        const previousDefault = effectDefaultFontSizeRef.current
        const nextDefault = getCoverTitleEffectFontSize(nextEffect)
        setDownloadError('')
        setTitleFontSize((current) => current === previousDefault ? nextDefault : current)
        effectDefaultFontSizeRef.current = nextDefault
        setEffect(nextEffect)
    }

    const applyArticleStyle = (styleName: keyof typeof ARTICLE_STYLES) => {
        setArticleStyle(styleName)
        setTitleFont(ARTICLE_STYLES[styleName].font)
        chooseEffect(ARTICLE_STYLES[styleName].effect)
    }

    const chooseTheme = (nextTheme: 'light' | 'dark') => {
        if (isDiamondWave) setDiamondTheme(nextTheme)
        else setBaseTheme(nextTheme)
    }

    const prevBgDepsRef = useRef<string>('')
    const hasMountedRenderRef = useRef<boolean>(false)

    useEffect(() => {
        const bgDepsKey = `${effectiveSeed}\u0000${colorConfigKey}\u0000${effect}\u0000${glitchMode}\u0000${width}\u0000${height}`
        const bgChanged = prevBgDepsRef.current !== bgDepsKey
        prevBgDepsRef.current = bgDepsKey

        if (!hasMountedRenderRef.current) {
            hasMountedRenderRef.current = true
            renderCover(true)
            return undefined
        }

        if (bgChanged) {
            forceBackgroundRef.current = true
        }
        if (renderTimerRef.current !== null) {
            clearTimeout(renderTimerRef.current)
        }
        renderTimerRef.current = setTimeout(() => {
            renderTimerRef.current = null
            const regenerate = forceBackgroundRef.current
            forceBackgroundRef.current = false
            renderCover(regenerate)
        }, 120)

        return () => {
            if (renderTimerRef.current !== null) {
                clearTimeout(renderTimerRef.current)
                renderTimerRef.current = null
            }
        }
    }, [
        colorConfigKey,
        effectiveSeed,
        effect,
        height,
        renderCover,
        titleColor,
        titleColorMode,
        titleDocument,
        titleFontSize,
        glitchMode,
        width,
    ])

    useEffect(() => {
        mountedRef.current = true
        return () => {
            mountedRef.current = false
            if (renderTimerRef.current !== null) clearTimeout(renderTimerRef.current)
            if (
                activeVideoRecorderRef.current &&
                activeVideoRecorderRef.current.state !== 'inactive'
            ) {
                activeVideoRecorderRef.current.stop()
            }
            activeVideoStreamRef.current?.getTracks().forEach((track) => track.stop())
            if (videoPreviewObjectUrlRef.current) {
                URL.revokeObjectURL(videoPreviewObjectUrlRef.current)
            }
        }
    }, [])

    const showMotion = playMotion && !isRecording && fontReady &&
        !!dimensions && !titleMarkupError && validFontSize !== null
    const previewLoopMs = videoDuration >= 2 && videoDuration <= 12 ? videoDuration * 1000 : 4000

    useEffect(() => {
        if (!showMotion || !dimensions || validFontSize === null) return
        const canvas = motionCanvasRef.current
        const context = canvas?.getContext('2d', { alpha: false })
        if (!canvas || !context) return

        const scale = Math.min(1, 900 / Math.max(dimensions.width, dimensions.height))
        const previewWidth = Math.max(64, Math.round(dimensions.width * scale))
        const previewHeight = Math.max(64, Math.round(dimensions.height * scale))
        canvas.width = previewWidth
        canvas.height = previewHeight

        const background = createCoverBackground(
            previewWidth, previewHeight, effectiveSeed, effect, colorRamp,
            { glitch: glitchMode }
        )
        const startedAt = performance.now()
        let lastFrame = startedAt - 50
        let requestId = 0
        const animate = (now: number) => {
            if (now - lastFrame >= 49) {
                const progress = ((now - startedAt) % previewLoopMs) / previewLoopMs
                const angle = (Number.isFinite(lightAngle) ? lightAngle : 35) +
                    Math.sin(progress * Math.PI * 2) * (Number.isFinite(lightSweep) ? lightSweep : 180) / 2
                const frame = background.renderFrame(angle, progress)
                drawComposition(context, frame, validFontSize * scale, progress)
                lastFrame = now
            }
            requestId = requestAnimationFrame(animate)
        }
        animate(startedAt)
        return () => cancelAnimationFrame(requestId)
    }, [
        showMotion, dimensions, validFontSize, effectiveSeed, effect, colorRamp, glitchMode,
        previewLoopMs, drawComposition, lightAngle, lightSweep,
    ])

    const setVideoPreview = (blob: Blob, formatName: string) => {
        if (videoPreviewObjectUrlRef.current) {
            URL.revokeObjectURL(videoPreviewObjectUrlRef.current)
        }
        const url = URL.createObjectURL(blob)
        videoPreviewObjectUrlRef.current = url
        setVideoPreviewUrl(url)
        setVideoPreviewFormat(formatName)
    }

    const safeFileName = (): string => {
        const source = title.trim() || `cover-${effectiveSeed}`
        return (
            source
                .replace(/[\s\\/:*?"<>|]+/g, '-')
                .replace(/^-+|-+$/g, '')
                .slice(0, 64) || 'cover'
        )
    }

    const downloadVideo = () => {
        if (!videoPreviewUrl) return
        const link = document.createElement('a')
        link.href = videoPreviewUrl
        link.download = `${safeFileName()}.${videoPreviewFormat}`
        document.body.append(link)
        link.click()
        link.remove()
    }

    const generateVideo = async () => {
        setVideoError('')
        setVideoProgress(0)
        if (!canGenerateVideo || !dimensions || validFontSize === null) return

        const mimeType = getVideoMimeType(videoFormat)
        if (!mimeType) {
            setVideoError(t('coverPage.videoUnsupported'))
            return
        }
        if (
            typeof HTMLCanvasElement === 'undefined' ||
            !HTMLCanvasElement.prototype.captureStream
        ) {
            setVideoError(t('coverPage.videoUnsupported'))
            return
        }

        renderCover(false)
        const background = backgroundRenderRef.current
        if (!background) return

        const recordingCanvas = document.createElement('canvas')
        recordingCanvas.width = dimensions.width
        recordingCanvas.height = dimensions.height
        const context = recordingCanvas.getContext('2d', { alpha: false })
        if (!context) {
            setVideoError(t('coverPage.canvasUnavailable'))
            return
        }

        const duration = Number(videoDuration)
        const fps = Number(videoFps)
        const frameInterval = 1000 / fps
        const baseAngle = Number(lightAngle)
        const sweep = Number(lightSweep)
        const stream = recordingCanvas.captureStream(fps)
        const recorder = new MediaRecorder(stream, { mimeType })
        const chunks: Blob[] = []
        activeVideoRecorderRef.current = recorder
        activeVideoStreamRef.current = stream
        setIsRecording(true)

        const recordingComplete = new Promise<Blob>((resolve, reject) => {
            recorder.addEventListener('dataavailable', (event: BlobEvent) => {
                if (event.data?.size) chunks.push(event.data)
            })
            recorder.addEventListener(
                'error',
                () => reject(new Error(t('coverPage.videoRecordError'))),
                { once: true }
            )
            recorder.addEventListener(
                'stop',
                () => resolve(new Blob(chunks, { type: mimeType.split(';', 1)[0] })),
                { once: true }
            )
        })

        try {
            recorder.start()
            const startedAt = performance.now()
            let nextFrameAt = startedAt
            await new Promise<void>((resolve) => {
                const drawNextFrame = (now: number) => {
                    if (!mountedRef.current) {
                        resolve()
                        return
                    }
                    const elapsed = Math.min(duration * 1000, Math.max(0, now - startedAt))
                    const progress = duration ? elapsed / (duration * 1000) : 1
                    const angle = baseAngle + Math.sin(progress * Math.PI * 2) * (sweep / 2)
                    const frameImageData = background.renderFrame(angle, progress)
                    drawComposition(context, frameImageData, validFontSize, progress)
                    setVideoProgress(progress)
                    if (progress >= 1) {
                        recorder.stop()
                        resolve()
                        return
                    }
                    nextFrameAt += frameInterval
                    window.setTimeout(
                        () => drawNextFrame(performance.now()),
                        Math.max(0, nextFrameAt - performance.now())
                    )
                }
                drawNextFrame(startedAt)
            })

            const blob = await recordingComplete
            if (!blob.size) throw new Error(t('coverPage.videoRecordError'))
            if (mountedRef.current) {
                setVideoPreview(blob, videoFormat)
            }
        } catch (error) {
            if (recorder.state !== 'inactive') recorder.stop()
            const message = error instanceof Error ? error.message : String(error)
            if (mountedRef.current) {
                setVideoError(t('coverPage.videoError', { message }))
            }
        } finally {
            stream.getTracks().forEach((track) => track.stop())
            activeVideoRecorderRef.current = null
            activeVideoStreamRef.current = null
            if (mountedRef.current) {
                setIsRecording(false)
                setVideoProgress(0)
                renderCover(false)
            }
        }
    }

    const downloadCover = async () => {
        setDownloadError('')
        if (titleMarkupError || !fontReady) return
        if (!dimensions) {
            setRenderError(t('coverPage.sizeError'))
            return
        }
        renderCover(false)

        const canvas = canvasRef.current
        if (!canvas) return

        const mimeType = format === 'png' ? 'image/png' : 'image/webp'
        let objectUrl = ''
        try {
            const blob = await new Promise<Blob>((resolve, reject) => {
                canvas.toBlob(
                    (result) =>
                        result
                            ? resolve(result)
                            : reject(new Error('The browser returned an empty image.')),
                    mimeType,
                    format === 'webp' ? 0.94 : undefined
                )
            })
            if (blob.type.toLowerCase() !== mimeType) {
                throw new Error(t('coverPage.formatUnsupported'))
            }

            const downloadUrl = URL.createObjectURL(blob)
            objectUrl = downloadUrl
            const link = document.createElement('a')
            link.href = downloadUrl
            link.download = `${safeFileName()}.${format}`
            document.body.append(link)
            link.click()
            link.remove()
            window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
            objectUrl = ''
            setDownloadError('')
        } catch (error) {
            if (objectUrl) URL.revokeObjectURL(objectUrl)
            const message = error instanceof Error ? error.message : String(error)
            setDownloadError(t('coverPage.downloadError', { message }))
        }
    }

    const insertRichTitleExample = () => {
        setDownloadError('')
        setTitle(
            [
                '<subtitle><solid>KOTSHI AI</solid></subtitle>',
                '<newline/>',
                '<title>Build Apps Using</title>',
                '<newline/>',
                '<title>Powered by <accent>AI</accent></title>',
            ].join('\n')
        )
    }

    const coverEffects = COVER_EFFECTS as string[]

    const renderSharedControls = (inArticle: boolean) => (
        <div className="article-style-picker" aria-label={t('articleStudio.sharedStyle')}>
            <label>
                <span>{t('articleStudio.sharedStyle')}</span>
                <select value={articleStyle} onChange={(event) =>
                    applyArticleStyle(event.target.value as keyof typeof ARTICLE_STYLES)}>
                    <option value="modern">{t('articleStudio.modern')}</option>
                    <option value="editorial">{t('articleStudio.editorial')}</option>
                    <option value="wireframe">{t('articleStudio.wireframe')}</option>
                </select>
            </label>
            <label>
                <span>{t('articleStudio.palette')}</span>
                <input type="color" value={sourceColor} onChange={(event) => setSourceColor(event.target.value)} />
            </label>
            <div className="article-style-picker__swatches" aria-label={t('articleStudio.swatches')}>
                {COVER_SOURCE_PRESETS.map((preset) => (
                    <button key={preset.name} type="button"
                        aria-label={t(`coverPage.${preset.name}`, { defaultValue: preset.name })}
                        aria-pressed={sourceColor.toLowerCase() === preset.sourceColor.toLowerCase()}
                        style={{ background: preset.sourceColor }}
                        onClick={() => setSourceColor(preset.sourceColor)} />
                ))}
            </div>
            <label>
                <span>{t('articleStudio.appearance')}</span>
                <select value={theme} onChange={(event) => chooseTheme(event.target.value as 'light' | 'dark')}>
                    <option value="light">{t('articleStudio.light')}</option>
                    <option value="dark">{t('articleStudio.dark')}</option>
                </select>
            </label>
            <a href={inArticle ? "#blog-cover-studio" : "#blog-article-studio"}>
                {t(inArticle ? 'articleStudio.backToCover' : 'articleStudio.open')}
            </a>
        </div>
    )

    return (
        <section className="cover-panel" id="blog-cover-studio">
            <div className="tool-bar">
                <div className="tool-bar__copy">
                    <h2>{t('coverPage.heading')}</h2>
                    <p>{t('coverPage.description')}</p>
                </div>
                <span className="local-badge">{t('coverPage.localBadge')}</span>
            </div>

            {renderSharedControls(false)}
            <div className="generator-grid">
                <section className="preview-panel" aria-label={t('coverPage.preview')}>
                    <header className="preview-header">
                        <h3>{t('coverPage.preview')}</h3>
                        <span>{previewDimensions}</span>
                    </header>
                    <div className="preview-frame">
                        <canvas
                            ref={canvasRef}
                            className="cover-canvas"
                            width={DEFAULT_COVER_WIDTH}
                            height={DEFAULT_COVER_HEIGHT}
                            style={{ aspectRatio: canvasAspectRatio }}
                            aria-label={t('coverPage.previewAlt', {
                                width: previewWidth,
                                height: previewHeight,
                            })}
                            role="img"
                        />
                        {showMotion ? (
                            <canvas
                                ref={motionCanvasRef}
                                className="cover-canvas cover-motion-canvas"
                                style={{ aspectRatio: canvasAspectRatio }}
                                aria-hidden="true"
                            />
                        ) : null}
                    </div>
                    <div className="cover-motion-controls">
                            <UiButton
                                variant="tonal"
                                size="sm"
                                icon={playMotion ? 'pause' : 'play_arrow'}
                                disabled={!dimensions || isRecording || !!titleMarkupError}
                                onClick={() => setPlayMotion((playing) => !playing)}
                            >
                                {t(playMotion ? 'coverPage.pauseMotion' : 'coverPage.playMotion')}
                            </UiButton>
                            {isDiamondWave ? <label className="field cover-glitch-picker">
                                <span>{t('coverPage.glitchEffect')}</span>
                                <select
                                    value={glitch}
                                    disabled={isRecording}
                                    onChange={(event) => setGlitch(event.target.value)}
                                >
                                    <option value="none">{t('coverPage.glitchOff')}</option>
                                    <option value="strips">{t('coverPage.glitchStrips')}</option>
                                    <option value="melt">{t('coverPage.glitchMelt')}</option>
                                </select>
                            </label> : null}
                    </div>
                    <p className="preview-caption" aria-live="polite">
                        {t('coverPage.seedCaption', { seed: effectiveSeed })}
                    </p>
                    {videoPreviewUrl ? (
                        <div className="video-preview">
                            <video
                                className="video-preview-player"
                                src={videoPreviewUrl}
                                controls
                                autoPlay
                                loop
                                muted
                                playsInline
                                aria-label={t('coverPage.videoPreviewAlt')}
                            />
                            <div className="video-preview-footer">
                                <span>{videoPreviewFormat.toUpperCase()}</span>
                                <UiButton
                                    variant="tonal"
                                    size="sm"
                                    icon="download"
                                    onClick={downloadVideo}
                                >
                                    {t('coverPage.downloadVideo')}
                                </UiButton>
                            </div>
                        </div>
                    ) : null}
                    {renderError || downloadError ? (
                        <UiStatePanel state="error" compact message={renderError || downloadError} />
                    ) : null}
                    {videoError ? (
                        <UiStatePanel state="error" compact message={videoError} />
                    ) : null}
                </section>

                <div className="control-panel">
                    <label className="field">
                        <span>{t('coverPage.titleLabel')}</span>
                        <textarea
                            value={title}
                            rows={3}
                            maxLength={240}
                            aria-invalid={Boolean(titleMarkupError)}
                            aria-describedby="cover-title-markup-help"
                            placeholder={t('coverPage.titleHint')}
                            onChange={(event) => {
                                setDownloadError('')
                                setTitle(event.target.value)
                            }}
                        />
                    </label>

                    <div className="title-markup-help">
                        <small id="cover-title-markup-help">
                            {t('coverPage.titleMarkupHelp')}
                        </small>
                        <button
                            type="button"
                            className="title-example-button"
                            onClick={insertRichTitleExample}
                        >
                            {t('coverPage.titleMarkupExample')}
                        </button>
                    </div>

                    {titleMarkupError ? (
                        <p className="title-markup-error" role="alert">
                            {t('coverPage.titleMarkupError', {
                                line: titleMarkupError.line,
                                column: titleMarkupError.column,
                                message: titleMarkupError.message,
                            })}
                        </p>
                    ) : null}

                    <label className="field">
                        <span>{t('coverPage.titleSize')}</span>
                        <input
                            type="number"
                            min={MIN_TITLE_FONT_SIZE}
                            max={MAX_TITLE_FONT_SIZE}
                            step={1}
                            value={Number.isNaN(titleFontSize) ? '' : titleFontSize}
                            onChange={(event) => {
                                setDownloadError('')
                                setTitleFontSize(parseNumberOrNaN(event.target.value))
                            }}
                        />
                    </label>

                    <label className="field">
                        <span>{t('coverPage.titleFont')}</span>
                        <select
                            value={titleFont}
                            onChange={(event) => {
                                setDownloadError('')
                                setTitleFont(event.target.value)
                            }}
                        >
                            <option value="auto">{t('coverPage.titleFontAuto')}</option>
                            <option value="inter">Inter</option>
                            <option value="newsreader">Newsreader</option>
                            <option value="jetbrains">JetBrains Mono</option>
                            <option value="spaceMono">Space Mono</option>
                        </select>
                    </label>

                    <label className="field">
                        <span>{t('coverPage.titleColor')}</span>
                        <select
                            value={titleColorMode}
                            onChange={(event) => {
                                setDownloadError('')
                                setTitleColorMode(event.target.value)
                            }}
                        >
                            <option value="auto">{t('coverPage.titleColorAuto')}</option>
                            <option value="dark">{t('coverPage.titleColorDark')}</option>
                            <option value="light">{t('coverPage.titleColorLight')}</option>
                            <option value="custom">{t('coverPage.titleColorCustom')}</option>
                        </select>
                    </label>

                    {titleColorMode === 'custom' ? (
                        <label className="field">
                            <span>{t('coverPage.customTitleColor')}</span>
                            <input
                                type="color"
                                value={titleColor}
                                onChange={(event) => {
                                    setDownloadError('')
                                    setTitleColor(event.target.value)
                                }}
                            />
                        </label>
                    ) : null}

                    <h3 className="control-section-heading">{t('coverPage.composition')}</h3>
                    <div className="cover-composition-grid">
                        {[
                            { label: 'titlePosition', value: titleAnchor, set: setTitleAnchor },
                            { label: 'subtitlePosition', value: subtitleAnchor, set: setSubtitleAnchor },
                        ].map((position) => (
                            <label className="field" key={position.label}>
                                <span>{t(`coverPage.${position.label}`)}</span>
                                <select value={position.value} onChange={(event) => position.set(event.target.value)}>
                                    {COVER_ANCHORS.map((anchor) => (
                                        <option value={anchor} key={anchor}>{t(`coverPage.anchor.${anchor}`)}</option>
                                    ))}
                                </select>
                            </label>
                        ))}
                        <label className="field range-field">
                            <span>{t('coverPage.subtitleSize')} <output>{subtitleSize}%</output></span>
                            <input type="range" min={50} max={160} step={5} value={subtitleSize}
                                onChange={(event) => setSubtitleSize(Number(event.target.value))} />
                        </label>
                        <label className="field range-field">
                            <span>{t('coverPage.edgeInset')} <output>{edgeInset}%</output></span>
                            <input type="range" min={2} max={15} step={1} value={edgeInset}
                                onChange={(event) => setEdgeInset(Number(event.target.value))} />
                        </label>
                    </div>
                    <label className="field">
                        <span>{t('coverPage.textAnimation')}</span>
                        <select value={textAnimation} onChange={(event) => setTextAnimation(event.target.value)}>
                            <option value="none">{t('coverPage.animationNone')}</option>
                            <option value="words">{t('coverPage.animationWords')}</option>
                            <option value="typewriter">{t('coverPage.animationTypewriter')}</option>
                            <option value="typewriterRise">{t('coverPage.animationTypewriterRise')}</option>
                            <option value="typewriterPush">{t('coverPage.animationTypewriterPush')}</option>
                        </select>
                    </label>
                    <label className="field">
                        <span>{t('coverPage.logoUpload')}</span>
                        <input type="file" accept="image/svg+xml,.svg" onChange={(event) => {
                            const file = event.currentTarget.files?.[0]
                            if (file) void importLogo(file)
                            event.currentTarget.value = ''
                        }} />
                    </label>
                    <small>{t('coverPage.logoHint')}</small>
                    {logoError ? <p className="title-markup-error" role="alert">{t('coverPage.logoError')}</p> : null}
                    {logo ? (
                        <>
                            <div className="cover-logo-file">
                                <span>{logo.name}</span>
                                <button type="button" className="title-example-button" onClick={() => {
                                    logoRequest.current += 1
                                    setLogo(null)
                                    setLogoError(false)
                                }}>{t('coverPage.logoRemove')}</button>
                            </div>
                            <div className="cover-composition-grid">
                                <label className="field">
                                    <span>{t('coverPage.logoPosition')}</span>
                                    <select value={logoAnchor} onChange={(event) => setLogoAnchor(event.target.value)}>
                                        {COVER_ANCHORS.map((anchor) => (
                                            <option value={anchor} key={anchor}>{t(`coverPage.anchor.${anchor}`)}</option>
                                        ))}
                                    </select>
                                </label>
                                <label className="field range-field">
                                    <span>{t('coverPage.logoSize')} <output>{logoSize}%</output></span>
                                    <input type="range" min={5} max={45} step={1} value={logoSize}
                                        onChange={(event) => setLogoSize(Number(event.target.value))} />
                                </label>
                            </div>
                            <label className="cover-logo-motion">
                                <input type="checkbox" checked={logoMotion}
                                    onChange={(event) => setLogoMotion(event.target.checked)} />
                                {t('coverPage.logoMotion')}
                            </label>
                        </>
                    ) : null}

                    <h3 className="control-section-heading">
                        {t('coverPage.backgroundSettings')}
                    </h3>

                    <label className="field">
                        <span>{t('coverPage.seedLabel')}</span>
                        <input
                            type="text"
                            maxLength={80}
                            spellCheck={false}
                            placeholder={t('coverPage.seedHint')}
                            value={seed}
                            onChange={(event) => {
                                setDownloadError('')
                                setSeed(event.target.value)
                            }}
                        />
                    </label>

                    <fieldset className="style-picker color-ramp-picker">
                        <legend>{t('coverPage.colorRamp')}</legend>
                        <label className="field">
                            <span>{t('coverPage.sourceColor')}</span>
                            <span className="color-source-control">
                                <input
                                    type="color"
                                    value={sourceColor}
                                    aria-label={t('coverPage.sourceColor')}
                                    onChange={(event) => {
                                        setDownloadError('')
                                        setSourceColor(event.target.value)
                                    }}
                                />
                                <output>{sourceColor.toUpperCase()}</output>
                            </span>
                        </label>

                        <fieldset className="style-picker color-preset-picker">
                            <legend>{t('coverPage.presets')}</legend>
                            <div className="style-options style-options--presets">
                                {COVER_SOURCE_PRESETS.map((preset) => (
                                    <label key={preset.name} className="style-option">
                                        <input
                                            type="radio"
                                            name="cover-source-preset"
                                            value={preset.sourceColor}
                                            checked={
                                                sourceColor.toLowerCase() ===
                                                preset.sourceColor.toLowerCase()
                                            }
                                            onChange={() => {
                                                setDownloadError('')
                                                setSourceColor(preset.sourceColor)
                                            }}
                                        />
                                        <span className="style-option-face">
                                            <span
                                                className="cover-preset-swatch"
                                                style={{ backgroundColor: preset.sourceColor }}
                                                aria-hidden="true"
                                            />
                                            <span>{t(`coverPage.${preset.name}`)}</span>
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>

                        <div
                            className="color-ramp-preview"
                            role="img"
                            aria-label={t('coverPage.rampPreview')}
                            style={{
                                background: `linear-gradient(90deg, ${colorRampStops
                                    .map(
                                        (color, index) =>
                                            `${color} ${(index / (colorRampStops.length - 1)) * 100}%`
                                    )
                                    .join(', ')})`,
                            }}
                        />
                        <p className="color-ramp-contrast">
                            {t('coverPage.contrastTarget', {
                                ratio: colorConfig.contrastRatio.toFixed(1),
                            })}
                        </p>

                        <fieldset className="style-picker color-theme-picker">
                            <legend>{t('coverPage.theme')}</legend>
                            <div className="style-options style-options--theme">
                                {(['light', 'dark'] as const).map((coverTheme) => (
                                    <label key={coverTheme} className="style-option">
                                        <input
                                            type="radio"
                                            name="cover-theme"
                                            value={coverTheme}
                                            checked={theme === coverTheme}
                                            onChange={() => {
                                                setDownloadError('')
                                                if (effect === 'diamondWave') setDiamondTheme(coverTheme)
                                                else setBaseTheme(coverTheme)
                                            }}
                                        />
                                        <span className="style-option-face">
                                            <span>{t(`coverPage.${coverTheme}`)}</span>
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>

                        <label className="field cover-range-field">
                            <span className="cover-range-label">
                                <span>{t('coverPage.chroma')}</span>
                                <output>{Math.round(chromaScale * 100)}%</output>
                            </span>
                            <input
                                type="range"
                                min={0}
                                max={150}
                                step={1}
                                value={Math.round(chromaScale * 100)}
                                onChange={(event) => {
                                    setDownloadError('')
                                    setChromaScale(Number(event.target.value) / 100)
                                }}
                            />
                        </label>

                        <label className="field cover-range-field">
                            <span className="cover-range-label">
                                <span>{t('coverPage.toneRange')}</span>
                                <output>{toneRange}</output>
                            </span>
                            <input
                                type="range"
                                min={0}
                                max={50}
                                step={1}
                                value={toneRange}
                                onChange={(event) => {
                                    setDownloadError('')
                                    setToneRange(Number(event.target.value))
                                }}
                            />
                        </label>

                        <label className="field cover-range-field">
                            <span className="cover-range-label">
                                <span>{t('coverPage.hueShift')}</span>
                                <output>{`${hueShift > 0 ? '+' : ''}${hueShift}°`}</output>
                            </span>
                            <input
                                type="range"
                                min={-8}
                                max={8}
                                step={1}
                                value={hueShift}
                                onChange={(event) => {
                                    setDownloadError('')
                                    setHueShift(Number(event.target.value))
                                }}
                            />
                        </label>
                    </fieldset>

                    <fieldset className="style-picker">
                        <legend>{t('coverPage.effect')}</legend>
                        <div className="style-options style-options--effects">
                            {coverEffects.map((coverEffect) => (
                                <label key={coverEffect} className="style-option">
                                    <input
                                        type="radio"
                                        name="cover-effect"
                                        value={coverEffect}
                                        checked={effect === coverEffect}
                                        onChange={(event) => chooseEffect(event.target.value)}
                                    />
                                    <span className="style-option-face">
                                        <span>{t(`coverPage.${coverEffect}`)}</span>
                                    </span>
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    <h3 className="control-section-heading">{t('coverPage.exportSettings')}</h3>

                    <div className="size-grid">
                        <label className="field">
                            <span>{t('coverPage.width')}</span>
                            <input
                                type="number"
                                min={64}
                                max={MAX_COVER_DIMENSION}
                                step={1}
                                value={Number.isNaN(width) ? '' : width}
                                onChange={(event) => {
                                    setDownloadError('')
                                    setWidth(parseNumberOrNaN(event.target.value))
                                }}
                            />
                        </label>
                        <label className="field">
                            <span>{t('coverPage.height')}</span>
                            <input
                                type="number"
                                min={64}
                                max={MAX_COVER_DIMENSION}
                                step={1}
                                value={Number.isNaN(height) ? '' : height}
                                onChange={(event) => {
                                    setDownloadError('')
                                    setHeight(parseNumberOrNaN(event.target.value))
                                }}
                            />
                        </label>
                    </div>

                    <label className="field">
                        <span>{t('coverPage.format')}</span>
                        <select
                            value={format}
                            onChange={(event) => {
                                setDownloadError('')
                                setFormat(event.target.value as 'webp' | 'png')
                            }}
                        >
                            <option value="webp">{t('coverPage.webp')}</option>
                            <option value="png">{t('coverPage.png')}</option>
                        </select>
                    </label>

                    <p className="size-hint">{t('coverPage.sizeHint')}</p>

                    <h3 className="control-section-heading">{t('coverPage.videoSettings')}</h3>

                    <div className="size-grid">
                        <label className="field">
                            <span>{t('coverPage.videoDuration')}</span>
                            <input
                                type="number"
                                min={2}
                                max={12}
                                step={0.5}
                                value={Number.isNaN(videoDuration) ? '' : videoDuration}
                                onChange={(event) => {
                                    setVideoError('')
                                    setVideoDuration(parseNumberOrNaN(event.target.value))
                                }}
                            />
                        </label>
                        <label className="field">
                            <span>{t('coverPage.videoFps')}</span>
                            <select
                                value={videoFps}
                                onChange={(event) => {
                                    setVideoError('')
                                    setVideoFps(Number(event.target.value))
                                }}
                            >
                                <option value={24}>24</option>
                                <option value={30}>30</option>
                                <option value={60}>60</option>
                            </select>
                        </label>
                    </div>

                    <div className="size-grid">
                        <label className="field">
                            <span>{t('coverPage.lightAngle')}</span>
                            <input
                                type="number"
                                min={0}
                                max={360}
                                step={1}
                                value={Number.isNaN(lightAngle) ? '' : lightAngle}
                                onChange={(event) => {
                                    setVideoError('')
                                    setLightAngle(parseNumberOrNaN(event.target.value))
                                }}
                            />
                        </label>
                        <label className="field">
                            <span>{t('coverPage.lightSweep')}</span>
                            <input
                                type="number"
                                min={0}
                                max={360}
                                step={1}
                                value={Number.isNaN(lightSweep) ? '' : lightSweep}
                                onChange={(event) => {
                                    setVideoError('')
                                    setLightSweep(parseNumberOrNaN(event.target.value))
                                }}
                            />
                        </label>
                    </div>

                    <label className="field">
                        <span>{t('coverPage.videoFormat')}</span>
                        <select
                            value={videoFormat}
                            onChange={(event) => {
                                setVideoError('')
                                setVideoFormat(event.target.value as 'webm' | 'mp4' | 'mov')
                            }}
                        >
                            <option value="webm">WebM</option>
                            <option value="mp4">MP4</option>
                            <option value="mov">MOV</option>
                        </select>
                    </label>

                    <label className="field range-field">
                        <span>
                            {t('coverPage.wordAnimationSpeed')}
                            <output>{Number(animationSpeed).toFixed(1)}×</output>
                        </span>
                        <input
                            type="range"
                            min={0.5}
                            max={3}
                            step={0.1}
                            value={animationSpeed}
                            onChange={(event) => {
                                setVideoError('')
                                setAnimationSpeed(Number(event.target.value))
                            }}
                        />
                    </label>

                    <p className="size-hint">{t('coverPage.videoHint')}</p>

                    <div className="actions">
                        <UiButton
                            variant="outlined"
                            icon="casino"
                            onClick={() => {
                                setDownloadError('')
                                setSeed(createCoverSeed())
                            }}
                        >
                            {t('coverPage.randomSeed')}
                        </UiButton>
                        <UiButton
                            variant="filled"
                            icon="download"
                            disabled={!canDownload}
                            onClick={() => void downloadCover()}
                        >
                            {t('coverPage.downloadAction')}
                        </UiButton>
                        <UiButton
                            variant="tonal"
                            icon="movie"
                            disabled={!canGenerateVideo || isRecording}
                            loading={isRecording}
                            onClick={() => void generateVideo()}
                        >
                            {isRecording
                                ? t('coverPage.videoGenerating', { progress: videoPercent })
                                : t('coverPage.generateVideo')}
                        </UiButton>
                    </div>

                    {isRecording && isModernUi ? (
                        <md-linear-progress
                            className="m3-video-progress"
                            value={Math.max(0, Math.min(1, Number(videoProgress || 0)))}
                            aria-label={t('coverPage.videoProgress', { progress: videoPercent })}
                        />
                    ) : isRecording ? (
                        <progress
                            className="video-progress"
                            value={videoProgress}
                            max={1}
                            aria-label={t('coverPage.videoProgress', { progress: videoPercent })}
                        />
                    ) : null}
                </div>
            </div>
            <BlogArticleStudio coverTitle={articleTitle} styleName={articleStyle}
                palette={articlePalette(colorRamp)} font={articleFont} fontFamily={fontFamily}
                captureCover={captureArticleCover} sharedControls={renderSharedControls(true)} />
        </section>
    )
}

export default CoverGeneratorComponent
