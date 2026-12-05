import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

import {
    COVER_EFFECTS,
    createCoverBackground,
    getCoverComposition,
} from '../src/utils/coverGenerator.js'

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outputDirectory = path.join(rootDirectory, 'examples')
const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), 'qhub-cover-examples-'))
const width = 1200
const height = 630
const seeds = ['aurora-21', 'field-104', 'drift-7', 'vector-630', 'quiet-88']
const sourceColorExamples = [
    { name: 'amber', sourceColor: '#B27C46' },
    { name: 'sage', sourceColor: '#81966D' },
    { name: 'slate-blue', sourceColor: '#647DA8' },
    { name: 'dusty-rose', sourceColor: '#B17B89' },
]
const entries = []
let viteServer

if (!globalThis.ImageData) {
    globalThis.ImageData = class ImageData {
        constructor(data, imageWidth, imageHeight) {
            this.data = data
            this.width = imageWidth
            this.height = imageHeight
        }
    }
}

try {
    await mkdir(outputDirectory, { recursive: true })
    viteServer = await createServer({
        configFile: false,
        root: path.join(rootDirectory, 'src'),
        appType: 'custom',
        server: { middlewareMode: true },
        optimizeDeps: { noDiscovery: true, entries: [] },
        ssr: { noExternal: ['@material/material-color-utilities'] },
    })
    const { DEFAULT_COLOR_CONFIG, generateColorRamp } = await viteServer.ssrLoadModule(
        '/utils/coverColorRamp.js'
    )
    const colorRamps = new Map(
        sourceColorExamples.map((color) => [
            color.name,
            generateColorRamp({ ...DEFAULT_COLOR_CONFIG, sourceColor: color.sourceColor }),
        ])
    )

    for (const [effectIndex, effect] of COVER_EFFECTS.entries()) {
        for (const [colorIndex, color] of sourceColorExamples.entries()) {
            const seed = seeds[(effectIndex + colorIndex) % seeds.length]
            const colorRamp = colorRamps.get(color.name)
            if (!colorRamp) throw new Error(`Missing color ramp for ${color.name}.`)
            const image = createCoverBackground(width, height, seed, effect, colorRamp).imageData
            const rgb = Buffer.allocUnsafe(width * height * 3)
            for (let source = 0, destination = 0; source < image.data.length; source += 4) {
                rgb[destination] = image.data[source]
                rgb[destination + 1] = image.data[source + 1]
                rgb[destination + 2] = image.data[source + 2]
                destination += 3
            }

            const fileName = `${effect}-${color.name}.webp`
            const rawPath = path.join(temporaryDirectory, `${effect}-${color.name}.rgb`)
            await writeFile(rawPath, rgb)
            entries.push({
                effect,
                sourceColorName: color.name,
                sourceColor: color.sourceColor,
                seed,
                composition: getCoverComposition(seed, width, height),
                fileName,
                rawPath,
            })
        }
    }

    const entryFor = (effect, sourceColorName) => {
        const entry = entries.find(
            (item) => item.effect === effect && item.sourceColorName === sourceColorName
        )
        if (!entry) {
            throw new Error(`Missing cover example for ${effect} and ${sourceColorName}.`)
        }
        return entry
    }

    const titleSamples = [
        {
            entry: entryFor('aurora', 'slate-blue'),
            fileName: 'title-english-short.webp',
            title: 'Powering K2',
            variant: 'short English',
        },
        {
            entry: entryFor('ascii', 'sage'),
            fileName: 'title-english-long.webp',
            title: 'Research Begins Where Order Meets the Unknown',
            variant: 'long English',
        },
        {
            entry: entryFor('pixel', 'dusty-rose'),
            fileName: 'title-chinese.webp',
            title: '在未知边界，寻找新的秩序',
            variant: 'Chinese',
        },
        {
            entry: entryFor('halftone', 'amber'),
            fileName: 'title-mixed.webp',
            title: 'Research in Color\n让复杂结构清晰可见',
            variant: 'mixed',
        },
        {
            entry: entryFor('contour', 'slate-blue'),
            fileName: 'title-multiline.webp',
            title: 'Signals from the field\nA softer view of science\n让色彩形成空间',
            variant: 'multiline',
        },
        {
            entry: entryFor('aurora', 'amber'),
            fileName: 'title-custom-color.webp',
            title: 'A brighter point of view',
            variant: 'custom color',
            color: '#A34EB1',
        },
    ]

    const richTitleSamples = [
        {
            fileName: 'rich-title-01.webp',
            sourceColorName: 'slate-blue',
            sourceColor: '#647DA8',
            seed: 'rich-blue-01',
            titleMarkup:
                '<title>Build Apps Using</title>\n<newline/>\n<subtitle><solid>Kotshi AI</solid></subtitle>',
            variant: 'title + solid subtitle',
        },
        {
            fileName: 'rich-title-02.webp',
            sourceColorName: 'amber',
            sourceColor: '#B27C46',
            seed: 'rich-cyan-02',
            titleMarkup: '<title>Build <solid>Apps</solid> Using AI</title>',
            variant: 'inline solid span',
        },
        {
            fileName: 'rich-title-03.webp',
            sourceColorName: 'sage',
            sourceColor: '#81966D',
            seed: 'rich-green-03',
            titleMarkup: '<title>Hello</title> <subtitle>World</subtitle>',
            variant: 'mixed-size baseline',
        },
        {
            fileName: 'rich-title-cn.webp',
            sourceColorName: 'dusty-rose',
            sourceColor: '#B17B89',
            seed: 'rich-violet-cn',
            titleMarkup:
                '<title>中文标题</title>\n<newline/>\n<subtitle><solid>第二行</solid></subtitle>',
            variant: 'Chinese title + solid subtitle',
        },
        {
            fileName: 'theme-blue.webp',
            sourceColorName: 'slate-blue',
            sourceColor: '#647DA8',
            seed: 'theme-blue-cover',
            titleMarkup:
                '<title>Build Apps Using</title>\n<newline/>\n<subtitle><solid>Kotshi AI</solid></subtitle>',
            variant: 'blue theme foreground + solid',
        },
        {
            fileName: 'theme-green.webp',
            sourceColorName: 'sage',
            sourceColor: '#81966D',
            seed: 'theme-green-cover',
            titleMarkup:
                '<title>Build Apps Using</title>\n<newline/>\n<subtitle><solid>Kotshi AI</solid></subtitle>',
            variant: 'green theme foreground + solid',
        },
        {
            fileName: 'theme-violet.webp',
            sourceColorName: 'dusty-rose',
            sourceColor: '#B17B89',
            seed: 'theme-violet-cover',
            titleMarkup:
                '<title>Build Apps Using</title>\n<newline/>\n<subtitle><solid>Kotshi AI</solid></subtitle>',
            variant: 'violet theme foreground + solid',
        },
        {
            fileName: 'theme-orange.webp',
            sourceColorName: 'amber',
            sourceColor: '#B27C46',
            seed: 'theme-orange-cover',
            titleMarkup:
                '<title>Build Apps Using</title>\n<newline/>\n<subtitle><solid>Kotshi AI</solid></subtitle>',
            variant: 'orange theme foreground + solid',
        },
        {
            fileName: 'accent.webp',
            sourceColorName: 'slate-blue',
            sourceColor: '#647DA8',
            seed: 'accent-blue-cover',
            titleMarkup: '<title>Powered by <accent>AI</accent></title>',
            variant: 'blue accent gradient',
        },
        {
            fileName: 'solid-accent.webp',
            sourceColorName: 'sage',
            sourceColor: '#81966D',
            seed: 'solid-accent-cyan-cover',
            titleMarkup: '<title>Powered by <solid><accent>AI</accent></solid></title>',
            variant: 'cyan solid + accent gradient',
        },
    ].map((sample) => ({
        ...sample,
        effect: 'aurora',
        composition: getCoverComposition(sample.seed, width, height),
    }))

    const manifestPath = path.join(temporaryDirectory, 'manifest.json')
    await writeFile(
        manifestPath,
        JSON.stringify({
            width,
            height,
            outputDirectory,
            entries,
            titleSamples,
            richTitleSamples,
        })
    )

    execFileSync(
        'python3',
        [path.join(rootDirectory, 'scripts', 'build-cover-contact-sheet.py'), manifestPath],
        { stdio: 'inherit' }
    )
} finally {
    if (viteServer) await viteServer.close()
    await rm(temporaryDirectory, { recursive: true, force: true })
}
