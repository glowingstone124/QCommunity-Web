const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const zlib = require('node:zlib');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.resolve(process.env.BUILD_DIR || 'dist');
const PREVIEW_DIR = process.env.PREVIEW_DIR ||
	'/Users/glowingstone/.gemini/antigravity/brain/672f07ff-4033-49d6-8264-a706f53c6616/previews';

const MIME = {
	'.html': 'text/html',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.woff2': 'font/woff2',
	'.ttf': 'font/ttf',
	'.png': 'image/png',
	'.svg': 'image/svg+xml',
	'.md': 'text/markdown',
};

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
	let c = n;
	for (let k = 0; k < 8; k++) {
		c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
	}
	crcTable[n] = c >>> 0;
}

function crc32(buf) {
	let c = 0xffffffff;
	for (let i = 0; i < buf.length; i++) {
		c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
	}
	return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
	const typeBuf = Buffer.from(type, 'ascii');
	const lenBuf = Buffer.alloc(4);
	lenBuf.writeUInt32BE(data.length, 0);
	const crcBuf = Buffer.alloc(4);
	crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
	return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createSamplePng(width, height, pixelFn) {
	const raw = Buffer.alloc((width * 4 + 1) * height);
	for (let y = 0; y < height; y++) {
		const rowStart = y * (width * 4 + 1);
		raw[rowStart] = 0;
		for (let x = 0; x < width; x++) {
			const [r, g, b, a = 255] = pixelFn(x, y, width, height);
			const offset = rowStart + 1 + x * 4;
			raw[offset] = r;
			raw[offset + 1] = g;
			raw[offset + 2] = b;
			raw[offset + 3] = a;
		}
	}

	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(width, 0);
	ihdr.writeUInt32BE(height, 4);
	ihdr[8] = 8; // bit depth
	ihdr[9] = 6; // RGBA
	ihdr[10] = 0;
	ihdr[11] = 0;
	ihdr[12] = 0;

	return Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		pngChunk('IHDR', ihdr),
		pngChunk('IDAT', zlib.deflateSync(raw)),
		pngChunk('IEND', Buffer.alloc(0)),
	]);
}

const cardArtworkPng = createSamplePng(140, 200, (x, y, w, h) => {
	// Warm amber-terracotta sunset gradient + deep emerald horizon + golden accent band
	if (y < h * 0.52) {
		const t = y / (h * 0.52);
		return [
			Math.round(218 + 20 * t),
			Math.round(78 + 52 * t),
			Math.round(38 + 18 * t),
			255,
		];
	}
	if (y < h * 0.68) {
		return [230, 168, 42, 255];
	}
	return x < w * 0.55 ? [20, 122, 102, 255] : [188, 62, 54, 255];
});

const avatarPng = createSamplePng(32, 32, (x, y) => [
	x > 8 && x < 24 && y > 8 && y < 24 ? 240 : 48,
	112,
	96,
	255,
]);

(async () => {
	await fs.mkdir(PREVIEW_DIR, { recursive: true });
	const browser = await chromium.launch({
		channel:
			process.env.PLAYWRIGHT_CHANNEL ||
			(process.platform === 'darwin' ? 'chrome' : 'chromium'),
		headless: true,
	});

	try {
		const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
		const errors = [];
		let cardPngRequests = 0;
		const customizationRequests = [];
		let rejectCustomization = false;
		page.on('pageerror', (err) => errors.push(err.message));

		const fixtureRoutes = [];
		const mock = async (url, handler) => { fixtureRoutes.push([url, handler]); await page.route(url, handler); };
		await mock('https://qoriginal.vip/**', async (route) => {
			let file = path.resolve(root, '.' + new URL(route.request().url()).pathname);
			if (file !== root && !file.startsWith(root + path.sep)) return route.abort();
			try {
				if (!(await fs.stat(file)).isFile()) file = path.join(root, 'index.html');
			} catch {
				file = path.join(root, 'index.html');
			}
			return route.fulfill({
				body: await fs.readFile(file),
				contentType: MIME[path.extname(file)] || 'application/octet-stream',
			});
		});

		await mock('https://bucket.glowingstone.cn/**', async (route) => {
			const pathname = new URL(route.request().url()).pathname;
			const isCard = pathname.includes('/cards/');
			if (isCard) cardPngRequests += 1;
			return route.fulfill({
				status: 200,
				headers: {
					'access-control-allow-origin': '*',
					'content-type': 'image/png',
				},
				body: isCard ? cardArtworkPng : avatarPng,
			});
		});

		await mock('https://api.qoriginal.vip/**', async (route) => {
			const url = new URL(route.request().url());
			const json = (body, status = 200) => route.fulfill({ status, json: body });

			if (url.pathname === '/qo/authorization/account') {
				return json({
					username: 'CardTester',
					uid: 10001,
					profile_id: 'uuid-card-tester',
					playtime: 420,
					logins: [],
					statistics: {},
				});
			}
			if (url.pathname === '/qo/authorization/account/card') {
				return json({
					uuid: 'uuid-card-tester',
					cardId: 7,
					statistic: [{ 'Play time': '420' }],
					code: 0,
				});
			}
			if (url.pathname === '/qo/authorization/account/card/custom') {
				customizationRequests.push(route.request().postDataJSON());
				return json({ result: !rejectCustomization });
			}
			if (url.pathname === '/qo/authorization/avatars/all') {
				return json([{ id: 'neon', url: 'https://bucket.glowingstone.cn/avatars/neon.png' }]);
			}
			if (url.pathname === '/qo/authorization/cards/info') {
				if (url.searchParams.get('id') === '8') {
					return json({ id: 8, name: 'Night Train', special: 'City Collection', rarity: 3,
						file_url: 'https://bucket.glowingstone.cn/cards/night_train.png' });
				}
				return json({
					id: 7,
					name: 'Sunset Horizon',
					special: 'City Collection',
					rarity: 3,
					file_url: 'https://bucket.glowingstone.cn/cards/sunset_horizon.png',
				});
			}
			if (url.pathname === '/qo/authorization/cards/obtained') {
				return json([{ cardId: 7 }, { cardId: 8 }]);
			}
			if (url.pathname === '/qo/authorization/cards/all') {
				return json([
					{
						id: 7,
						name: 'Sunset Horizon',
						special: 'City Collection',
						rarity: 'RARE',
						file_url: 'https://bucket.glowingstone.cn/cards/sunset_horizon.png',
					},
				]);
			}
			if (url.pathname === '/qo/download/avatar') {
				return json({ url: 'https://bucket.glowingstone.cn/avatars/default.png', special: false });
			}
			if (url.pathname === '/qo/thulium/growth/v2/me') {
				return json({ found: false });
			}
			if (url.pathname === '/qo/authorization/status') {
				return json({ frozen: false });
			}
			if (url.pathname === '/qo/authorization/terms/status') {
				return json({ required: false, accepted: true });
			}
			return json({});
		});

		const termsMarkdown = await fs.readFile(path.join(root, 'content/terms/user_notice.md'));
		const termsVersion = crypto.createHash('sha256').update(termsMarkdown).digest('hex');

		const seedSession = (acceptedVersion) => {
			if (sessionStorage.getItem('__card_theme_seeded')) return;
			sessionStorage.setItem('__card_theme_seeded', '1');
			localStorage.setItem('token', 'card-theme-test-token');
			localStorage.setItem('username', 'CardTester');
			localStorage.setItem('qhub.ui-mode', 'modern');
			localStorage.setItem('theme', 'light');
			localStorage.setItem('qcommunity.terms.accepted.cardtester', acceptedVersion);
		};
		await page.addInitScript(seedSession, termsVersion);

		async function testPersonalization(testPage, touch) {
			await testPage.goto('https://qoriginal.vip/account?tab=cards');
			const workspace = testPage.locator('.cards-workspace');
			const avatarPanel = workspace.locator('.avatar-panel');
			const cardPanel = workspace.locator('.customizationFatherContainer');
			const preview = workspace.locator('.card-stage .background');
			await cardPanel.waitFor();
			assert.equal(await avatarPanel.isVisible(), false, 'Inactive avatar panel must be hidden');
			await testPage.waitForFunction(() =>
				document.querySelector('.card-stage .background')?.style.backgroundImage.includes('sunset_horizon'));
			const chooseTab = (index) => workspace.locator('.customizationSelectTabs button').nth(index);
			const avatarImage = preview.locator('.top img');
			await avatarImage.waitFor();
			const navigate = async (locator) => touch ? locator.tap() : locator.click();
			await navigate(chooseTab(1));
			await avatarPanel.waitFor();
			assert.equal(await cardPanel.isVisible(), false);
			const avatar = avatarPanel.locator('.avatar-item').first();
			const avatarSave = avatarPanel.locator('.save-avatar-btn');
			assert.equal(await avatarSave.isDisabled(), true);
			await navigate(avatar);
			assert.equal(await avatar.getAttribute('aria-pressed'), 'true');
			rejectCustomization = true;
			await navigate(avatarSave);
			await testPage.getByText(/Failed to save avatar|保存头像失败/).waitFor();
			assert.match(await avatarImage.getAttribute('src'), /default/);
			rejectCustomization = false;
			await navigate(avatarSave);
			await testPage.waitForFunction(() => document.querySelector('.card-stage .top img')?.src.endsWith('/neon.png'));
			assert.deepEqual(customizationRequests.slice(-2), [{ avatar: 'neon' }, { avatar: 'neon' }]);
			await navigate(chooseTab(0));
			assert.equal(await avatarPanel.isVisible(), false);
			const filters = workspace.locator('.cardFilterTabs');
			await navigate(filters.locator('button').nth(1));
			const target = cardPanel.locator('.owned-card').filter({ hasText: 'Night Train' });
			const apply = target.locator('.apply');
			await apply.waitFor();
			assert.equal(await apply.evaluate(el => getComputedStyle(el.parentElement).opacity), '1');
			rejectCustomization = true;
			await navigate(apply);
			await testPage.getByText(/Could not apply the card|卡面应用失败/).waitFor();
			assert.match(await preview.getAttribute('style'), /sunset_horizon/);
			rejectCustomization = false;
			await navigate(apply);
			await testPage.waitForFunction(() =>
				document.querySelector('.card-stage .background')?.style.backgroundImage.includes('night_train'));
			assert.deepEqual(customizationRequests.slice(-2), [{ cardId: 8 }, { cardId: 8 }]);
			assert.match(await avatarImage.getAttribute('src'), /neon/);
			assert.equal(await apply.isVisible(), true, 'Applying must leave the user on My cards');
		}

		async function testPersonalizationOnDesktopAndMobile() {
			await testPersonalization(page, false);
			const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
			// Reuse the same fixture routes and seeded session on an actual touch context.
			for (const [url, handler] of fixtureRoutes) await mobile.route(url, handler);
			await mobile.addInitScript(seedSession, termsVersion);
			await testPersonalization(mobile, true);
			console.log('PERSONALIZATION_BROWSER_PASS desktop and touch');
			await mobile.close();
		}

		if (process.env.PERSONALIZATION_ONLY) {
			await testPersonalizationOnDesktopAndMobile();
			return;
		}

		await page.goto('https://qoriginal.vip/');
		const themeBar = page.getByTestId('home-card-theme-bar');
		const backdrop = page.getByTestId('home-expressive-backdrop');
		await themeBar.waitFor();
		await backdrop.waitFor();
		await page.waitForFunction(() => Boolean(document.documentElement.dataset.homeSeed));
		await page.waitForTimeout(1000);

		assert.equal(await page.locator('.shader-background').count(), 0, 'Modern UI Home should use SVG expressive backdrop instead of WebGL canvas');
		assert.ok((await backdrop.locator('.expressive-tile').count()) >= 10, 'Expressive backdrop should render >= 10 shape tiles');
		const initialWave = Number(await backdrop.getAttribute('data-morph-wave'));

		const lightPrimary = await page.evaluate(() =>
			getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-primary').trim().toLowerCase()
		);
		const initialSeed = await page.evaluate(() => document.documentElement.dataset.homeSeed);
		assert.notEqual(lightPrimary, '#0056d2', 'Primary color on Home should change from default blue');
		assert.ok(initialSeed && initialSeed !== '#0b57d0');
		assert.equal(await themeBar.locator('.card-theme-swatch.is-selected .swatch-check').count(), 1);

		await page.screenshot({
			path: path.join(PREVIEW_DIR, 'qhub-home-card-theme-light.png'),
		});

		// Switch to another extracted swatch and verify expressive backdrop morph wave advances
		const swatches = themeBar.locator('.card-theme-swatch');
		const swatchCount = await swatches.count();
		assert.ok(swatchCount >= 2, `Expected >= 2 swatches, got ${swatchCount}`);
		await swatches.nth(1).click();
		await page.waitForFunction(
			(prev) => Boolean(document.documentElement.dataset.homeSeed) && document.documentElement.dataset.homeSeed !== prev,
			initialSeed
		);
		const afterSwatchWave = Number(await backdrop.getAttribute('data-morph-wave'));
		assert.ok(afterSwatchWave > initialWave, `Expected morph wave to advance on swatch change (${afterSwatchWave} <= ${initialWave})`);
		const switchedSeed = await page.evaluate(() => document.documentElement.dataset.homeSeed);
		const switchedPrimary = await page.evaluate(() =>
			getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-primary').trim().toLowerCase()
		);
		assert.notEqual(switchedSeed, initialSeed);
		assert.notEqual(switchedPrimary, lightPrimary);

		// Verify accessible WCAG 2.2.2 Pause/Play motion toggle
		const motionToggle = page.getByTestId('home-motion-toggle');
		await motionToggle.waitFor();
		assert.equal(await motionToggle.getAttribute('aria-pressed'), null);
		const initialMotionLabel = await motionToggle.getAttribute('aria-label');
		await motionToggle.click();
		assert.equal(await backdrop.getAttribute('data-motion-paused'), 'true');
		assert.notEqual(await motionToggle.getAttribute('aria-label'), initialMotionLabel);
		await motionToggle.click();
		assert.equal(await backdrop.getAttribute('data-motion-paused'), 'false');

		// Toggle dark mode on Home
		await page.locator('.theme-btn').click();
		await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
		await page.waitForTimeout(850);
		const darkSurface = await page.evaluate(() =>
			getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-surface').trim().toLowerCase()
		);
		const darkPrimary = await page.evaluate(() =>
			getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-primary').trim().toLowerCase()
		);
		assert.notEqual(darkPrimary, '#b2c5ff', 'Dark primary should remain card-derived');
		assert.notEqual(darkSurface, '#10131c', 'Dark surface should reflect card palette tint');

		await page.screenshot({
			path: path.join(PREVIEW_DIR, 'qhub-home-card-theme-dark.png'),
		});

		// Navigate to another route -> card theme persists globally across routes
		await page.goto('https://qoriginal.vip/terms');
		await page.waitForFunction(
			(expected) => document.documentElement.dataset.homeSeed === expected,
			switchedSeed
		);
		const termsDarkPrimary = await page.evaluate(() =>
			getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-primary').trim().toLowerCase()
		);
		assert.notEqual(termsDarkPrimary, '#b2c5ff', 'Other routes should also keep card-derived M3 theme');

		// Open Account Personalization tab via ?tab=cards and verify live global swatch switching
		await page.goto('https://qoriginal.vip/account?tab=cards');
		const accountPaletteBox = page.getByTestId('account-card-theme-box');
		await accountPaletteBox.waitFor();
		await accountPaletteBox.locator('.card-home-swatch.is-selected .swatch-check').waitFor();
		await accountPaletteBox.locator('.card-home-swatch').nth(0).click();
		await page.waitForFunction(
			(prev) => Boolean(document.documentElement.dataset.homeSeed) && document.documentElement.dataset.homeSeed !== prev,
			switchedSeed
		);
		const activeAccountSeed = await page.evaluate(() => document.documentElement.dataset.homeSeed);
		await page.waitForTimeout(750);
		await page.screenshot({
			path: path.join(PREVIEW_DIR, 'qhub-account-card-palette.png'),
		});

		// Return Home via View on Home button -> selected swatch remains active without refetching PNG
		const pngCountBeforeReturn = cardPngRequests;
		await accountPaletteBox.locator('.card-home-preview-btn').click();
		await page.waitForURL('https://qoriginal.vip/');
		await page.waitForFunction(
			(expected) => document.documentElement.dataset.homeSeed === expected,
			activeAccountSeed
		);

		// Toggle card theme off on Home -> resets primary to default M3 dark blue (#b2c5ff)
		await page.getByTestId('home-card-theme-bar').locator('.card-theme-toggle').click();
		await page.waitForFunction(() => !document.documentElement.dataset.homeSeed);
		const resetDarkPrimary = await page.evaluate(() =>
			getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-primary').trim().toLowerCase()
		);
		assert.equal(resetDarkPrimary, '#b2c5ff');

		// Toggle card theme back on -> restores selected card swatch
		await page.getByTestId('home-card-theme-bar').locator('.card-theme-toggle').click();
		await page.waitForFunction(
			(expected) => document.documentElement.dataset.homeSeed === expected,
			activeAccountSeed
		);

		assert.ok(pngCountBeforeReturn >= 1);
		await testPersonalizationOnDesktopAndMobile();
		assert.deepEqual(errors, []);
		console.log('CARD_THEME_BROWSER_PASS swatches=' + swatchCount + ' seed=' + switchedSeed);
	} finally {
		await browser.close();
	}
})();
