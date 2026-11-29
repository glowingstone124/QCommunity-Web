import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import UiButton from '@/components/ui/UiButton.tsx'
import UiStatePanel from '@/components/ui/UiStatePanel.tsx'
import { useUiPreferences } from '@/composables/useUiPreferences.ts'
import {
    COVER_STYLES,
    MAX_COVER_DIMENSION,
    createCoverSeed,
    generateCoverBackground,
    isValidCoverDimensions,
} from '@/utils/coverGenerator.js'
import { drawCoverTitle } from '@/utils/coverTitle.js'
import { parseCoverTitleMarkup, resolveCoverTitleRuns } from '@/utils/coverTitleMarkup.js'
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

function drawDynamicLight(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    angle: number
) {
    const radians = ((angle - 90) * Math.PI) / 180
    const distance = Math.hypot(width, height) * 0.62
    const centerX = width / 2 + Math.cos(radians) * distance
    const centerY = height / 2 + Math.sin(radians) * distance
    const radius = Math.hypot(width, height) * 0.9
    const light = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius)
    light.addColorStop(0, 'rgba(255, 255, 255, 0.22)')
    light.addColorStop(0.28, 'rgba(255, 255, 255, 0.09)')
    light.addColorStop(0.72, 'rgba(255, 255, 255, 0.015)')
    light.addColorStop(1, 'rgba(255, 255, 255, 0)')

    const shadowAngle = radians + Math.PI
    const shadowX = width / 2 + Math.cos(shadowAngle) * distance * 0.72
    const shadowY = height / 2 + Math.sin(shadowAngle) * distance * 0.72
    const shadow = context.createLinearGradient(shadowX, shadowY, centerX, centerY)
    shadow.addColorStop(0, 'rgba(0, 0, 0, 0.16)')
    shadow.addColorStop(0.48, 'rgba(0, 0, 0, 0.035)')
    shadow.addColorStop(1, 'rgba(0, 0, 0, 0)')

    context.save()
    context.globalCompositeOperation = 'screen'
    context.fillStyle = light
    context.fillRect(0, 0, width, height)
    context.globalCompositeOperation = 'multiply'
    context.fillStyle = shadow
    context.fillRect(0, 0, width, height)
    context.restore()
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
    const backgroundImageDataRef = useRef<ImageData | null>(null)
    const backgroundKeyRef = useRef<string>('')
    const renderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
    const forceBackgroundRef = useRef<boolean>(false)
    const activeVideoRecorderRef = useRef<MediaRecorder | null>(null)
    const activeVideoStreamRef = useRef<MediaStream | null>(null)
    const videoPreviewObjectUrlRef = useRef<string>('')
    const mountedRef = useRef<boolean>(true)

    const [title, setTitle] = useState<string>('')
    const [titleFontSize, setTitleFontSize] = useState<number>(208)
    const [titleColorMode, setTitleColorMode] = useState<string>('auto')
    const [titleColor, setTitleColor] = useState<string>('#173A59')
    const [seed, setSeed] = useState<string>(() => createCoverSeed())
    const [style, setStyle] = useState<string>('blue')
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
    const effectiveSeed = seed.trim() || 'cover'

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

    const canDownload = Boolean(
        dimensions && validFontSize !== null && !renderError && !titleMarkupError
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

    const renderCover = useCallback(
        (regenerateBackground = false) => {
            if (titleMarkupError) return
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
                const cacheKey = `${effectiveSeed}\u0000${style}\u0000${imageWidth}\u0000${imageHeight}`
                const needsBackground =
                    regenerateBackground ||
                    !backgroundImageDataRef.current ||
                    backgroundKeyRef.current !== cacheKey
                if (needsBackground) {
                    backgroundImageDataRef.current = generateCoverBackground(
                        imageWidth,
                        imageHeight,
                        style,
                        effectiveSeed
                    )
                    backgroundKeyRef.current = cacheKey
                }

                if (canvas.width !== imageWidth) canvas.width = imageWidth
                if (canvas.height !== imageHeight) canvas.height = imageHeight
                const context = canvas.getContext('2d', { alpha: false })
                if (!context) throw new Error(t('coverPage.canvasUnavailable'))
                const bgData = backgroundImageDataRef.current
                if (!bgData) throw new Error(t('coverPage.canvasUnavailable'))

                context.putImageData(bgData, 0, 0)
                drawCoverTitle(context, bgData, titleDocument, {
                    fontSize: validFontSize,
                    colorMode: titleColorMode,
                    textColor: titleColor,
                    themeStyle: style,
                })
                setRenderError('')
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error)
                setRenderError(t('coverPage.renderError', { message }))
            }
        },
        [
            dimensions,
            effectiveSeed,
            style,
            t,
            titleColor,
            titleColorMode,
            titleDocument,
            titleMarkupError,
            validFontSize,
        ]
    )

    const prevBgDepsRef = useRef<string>('')
    const hasMountedRenderRef = useRef<boolean>(false)

    useEffect(() => {
        const bgDepsKey = `${effectiveSeed}\u0000${style}\u0000${width}\u0000${height}`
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
        effectiveSeed,
        height,
        renderCover,
        style,
        titleColor,
        titleColorMode,
        titleDocument,
        titleFontSize,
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
        const bgData = backgroundImageDataRef.current
        if (!bgData) return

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
                    context.putImageData(bgData, 0, 0)
                    drawDynamicLight(context, dimensions.width, dimensions.height, angle)
                    drawCoverTitle(context, bgData, titleDocument, {
                        fontSize: validFontSize,
                        colorMode: titleColorMode,
                        textColor: titleColor,
                        themeStyle: style,
                        animationProgress: progress,
                        wordDuration: 0.44 / Number(animationSpeed),
                        wordStagger: 0.12 / Number(animationSpeed),
                    })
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
        if (titleMarkupError) return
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

    const coverStyles = COVER_STYLES as string[]

    return (
        <section className="cover-panel">
            <div className="tool-bar">
                <div className="tool-bar__copy">
                    <h2>{t('coverPage.heading')}</h2>
                    <p>{t('coverPage.description')}</p>
                </div>
                <span className="local-badge">{t('coverPage.localBadge')}</span>
            </div>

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

                    <fieldset className="style-picker">
                        <legend>{t('coverPage.style')}</legend>
                        <div className="style-options">
                            {coverStyles.map((coverStyle) => (
                                <label key={coverStyle} className="style-option">
                                    <input
                                        type="radio"
                                        name="cover-style"
                                        value={coverStyle}
                                        checked={style === coverStyle}
                                        onChange={(event) => {
                                            setDownloadError('')
                                            setStyle(event.target.value)
                                        }}
                                    />
                                    <span className="style-option-face">
                                        <span
                                            className={`style-swatch style-swatch--${coverStyle}`}
                                            aria-hidden="true"
                                        />
                                        <span>{t(`coverPage.${coverStyle}`)}</span>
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
        </section>
    )
}

export default CoverGeneratorComponent
