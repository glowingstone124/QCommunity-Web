// Run after npm run build. Exported fixtures can be kept with ARTICLE_EXPORT_TEST_DIR.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')

;(async () => {
    const root = path.resolve(__dirname, '..')
    const out = process.env.ARTICLE_EXPORT_TEST_DIR || await fs.mkdtemp(path.join(os.tmpdir(), 'article-exports-'))
    await fs.mkdir(out, { recursive: true })
    const { preview } = await import('vite')
    const server = await preview({ root, logLevel: 'error', preview: { host: '127.0.0.1', port: 0 } })
    const site = 'http://127.0.0.1:' + server.httpServer.address().port
    let browser
    try {
        let launch = {}
        if (process.env.PLAYWRIGHT_CHROMIUM_ADAPTER) {
            const adapter = (await import(process.env.PLAYWRIGHT_CHROMIUM_ADAPTER)).default
            launch = { executablePath: await adapter.executablePath(), args: adapter.args }
        }
        browser = await chromium.launch(launch)
        const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: 'en-US' })
        const jsErrors = []
        page.on('pageerror', error => jsErrors.push(error.message))
        await page.route('**/*', route => route.request().url().startsWith(site) ? route.continue() : route.fulfill({ json: {} }))
        await page.goto(site + '/miscs')
        await page.getByText(/^(Blog Cover Generator|博客封面图)$/).first().click()
        await page.locator('.size-grid input').nth(0).fill('960')
        await page.locator('.size-grid input').nth(1).fill('540')
        const studio = page.locator('#blog-article-studio')
        await studio.locator('input[type=text]').last().fill('Paper Trails')
        const body = studio.locator('.article-markdown')
        const blocks = Array.from({ length: 18 }, (_, i) =>
            '## Field notes ' + (i + 1) + '\n\n' +
            'At dawn, I took the road beyond the last bus stop with a notebook. The ridge came into view after the rain. ' +
            '河谷里雾很重，山路边的草仍带着水珠。 I stopped at the stone wall and drew the slope in one line.')
        await body.fill(blocks.join('\n\n') + '\n\n```python\nprint("tail marker")\n```')
        await studio.getByRole('checkbox').check()
        await studio.locator('.article-sheet__cover').waitFor()
        await studio.locator('.article-style-picker select').first().selectOption('editorial')
        async function download(button) {
            const [artifact] = await Promise.all([page.waitForEvent('download'), button.click()])
            const file = path.join(out, artifact.suggestedFilename())
            await artifact.saveAs(file)
            return file
        }
        const htmlPath = await download(studio.getByRole('button', { name: /Download styled HTML|下载排版好的 HTML/ }))
        const offline = await browser.newPage({ offline: true })
        await offline.goto(pathToFileURL(htmlPath).href)
        assert.equal(await offline.locator('h1').innerText(), 'Paper Trails')
        assert.match(await offline.locator('pre').innerText(), /tail marker/)
        assert.ok(await offline.locator('.article-sheet__cover').evaluate(img => img.complete && img.naturalWidth > 0))
        await offline.close()
        await studio.getByRole('button', { name: /Export slides|导出分页/ }).click()
        const dialog = page.getByRole('dialog')
        await dialog.waitFor()
        const counter = dialog.locator('output')
        const total = Number((await counter.innerText()).split('/')[1])
        assert.ok(total >= 3, 'Long article with cover produces multiple slides')
        const prev = dialog.getByRole('button', { name: /Previous|上一页/ })
        const next = dialog.getByRole('button', { name: /Next|下一页/ })
        assert.ok(await prev.isDisabled())
        const cover = await dialog.locator('canvas').evaluate(c => c.toDataURL())
        await next.click()
        assert.equal(await counter.innerText(), '2 / ' + total)
        assert.notEqual(await dialog.locator('canvas').evaluate(c => c.toDataURL()), cover)
        const pngPath = await download(dialog.getByRole('button', { name: /Download PNG|下载 PNG/ }))
        assert.equal(path.basename(pngPath), 'Paper-Trails-02.png')
        const png = await fs.readFile(pngPath)
        assert.equal(png.readUInt32BE(16), 1280)
        assert.equal(png.readUInt32BE(20), 720)
        const pdfPath = await download(dialog.getByRole('button', { name: /Download PDF|下载 PDF/ }))
        const pdf = await fs.readFile(pdfPath)
        assert.equal(pdf.subarray(0, 8).toString(), '%PDF-1.4')
        assert.equal([...pdf.toString('latin1').matchAll(/\/Type \/Page\b/g)].length, total)
        assert.equal([...pdf.toString('latin1').matchAll(/\/Subtype \/Image\b/g)].length, total)
        await page.setViewportSize({ width: 390, height: 844 })
        const bounds = await dialog.boundingBox()
        assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 390, 'slide dialog fits narrow phones')
        await page.keyboard.press('Escape')
        await dialog.waitFor({ state: 'detached' })
        assert.match(await body.inputValue(), /tail marker/)
        assert.deepEqual(jsErrors, [])
        console.log(`Exported HTML, 1280×720 PNG and ${total}-page PDF: ${out}`)
    } finally {
        await browser?.close()
        await new Promise(resolve => server.httpServer.close(resolve))
        if (!process.env.ARTICLE_EXPORT_TEST_DIR) await fs.rm(out, { recursive: true, force: true })
    }
})().catch(error => { console.error(error); process.exitCode = 1 })
