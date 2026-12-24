const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.resolve('dist');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const site = 'https://qoriginal.vip';

(async () => {
	const terms = await fs.readFile(path.join(root, 'content/terms/user_notice.md'));
	const termsVersion = crypto.createHash('sha256').update(terms).digest('hex');
	const browser = await chromium.launch({
		channel: process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'darwin' ? 'chrome' : 'chromium'),
		headless: true,
	});
	try {
		for (const testCase of [
			{
				name: 'legacy',
				quota: { limit: 192, used: 12, remaining: 180, paid_credits: 120.5 },
				remaining: '93.8%', used: '已消耗 6.3%', paid: '120.5',
			},
			{
				name: 'exempt',
				quota: { limit: 192, used: 192, remaining: 0, paid_credits: 0, quota_5h: { exempt: true } },
				remaining: '0.0%', used: '已消耗 100.0%', paid: '0',
			},
			{
				name: 'capped guest',
				quota: {
					limit: 192, used: 12, remaining: 180, paid_credits: 0,
					quota_5h: { exempt: false, limit: 25, used: 25, remaining: 0, reset_at: 1900000000 },
				},
				remaining: '93.8%', used: '已消耗 6.3%', paid: '0', fiveHour: '0.0%',
			},
			{
				name: 'zero limits',
				quota: {
					limit: 0, used: 0, remaining: 0, paid_credits: 0,
					quota_5h: { exempt: false, limit: 0, used: 0, remaining: 0, reset_at: null },
				},
				remaining: '—', paid: '0', fiveHour: '—',
			},
			{
				name: 'missing quota',
				quota: {},
				remaining: '—', paid: '—',
			},
			{
				name: 'large paid balance',
				quota: { limit: 192, used: 0, remaining: 192, paid_credits: 2147483647 },
				remaining: '100.0%', used: '已消耗 0.0%', paid: '2,147,483,647',
			},
			{
				name: 'overused English',
				locale: 'en',
				quota: { limit: 100, used: 150, remaining: -50, paid_credits: 120 },
				remaining: '0.0%', used: '150.0% used', paid: '120',
			},
		]) {
			const locale = testCase.locale || 'zh';
			const page = await browser.newPage({
				locale: locale === 'en' ? 'en-US' : 'zh-CN',
				viewport: locale === 'en' ? { width: 1440, height: 900 } : { width: 390, height: 844 },
			});
			const errors = [];
			page.on('pageerror', error => errors.push(error.message));
			await page.addInitScript(({ version, locale }) => {
				localStorage.setItem('token', 'fixture-token');
				localStorage.setItem('username', 'QuotaTester');
				localStorage.setItem('qcommunity.terms.accepted.quotatester', version);
				localStorage.setItem('locale', locale);
			}, { version: termsVersion, locale });
			await page.route(site + '/**', async route => {
				let file = path.resolve(root, '.' + new URL(route.request().url()).pathname);
				if (file !== root && !file.startsWith(root + path.sep)) return route.abort();
				try {
					if (!(await fs.stat(file)).isFile()) file = path.join(root, 'index.html');
				} catch {
					file = path.join(root, 'index.html');
				}
				await route.fulfill({ body: await fs.readFile(file), contentType: mime[path.extname(file)] || 'application/octet-stream' });
			});
			await page.route('https://api.qoriginal.vip/**', route => {
				const endpoint = new URL(route.request().url()).pathname;
				if (endpoint === '/qo/authorization/account') {
					return route.fulfill({ json: { username: 'QuotaTester', uid: 42 } });
				}
				if (endpoint === '/qo/authorization/terms/status') {
					return route.fulfill({ json: { required: false, accepted: true } });
				}
				if (endpoint === '/qo/authorization/account/kotshi') {
					return route.fulfill({ json: { quota: testCase.quota } });
				}
				return route.fulfill({ json: {} });
			});
			await page.goto(site + '/account?tab=kotshi');
			const weekly = page.locator('.summary-card.quota-card').first();
			await weekly.locator('.quota-value strong').waitFor();
			assert.equal(await weekly.locator('.quota-value strong').textContent(), testCase.remaining, testCase.name);
			assert.equal(await page.locator('.paid-card .quota-value strong').textContent(), testCase.paid, testCase.name);
			if (testCase.used) {
				assert.equal(await weekly.locator('.quota-pill').textContent(), testCase.used, testCase.name);
				const title = await weekly.locator('[title]').first().getAttribute('title');
				assert.ok(title.includes(testCase.remaining), testCase.name);
				assert.doesNotMatch(title, /\b(?:180|192|25|150)\b/, testCase.name);
			} else {
				assert.equal(await weekly.locator('.quota-pill').count(), 0, testCase.name);
				assert.equal(await weekly.locator('[role="progressbar"], md-linear-progress').count(), 0, testCase.name);
			}
			const quota5h = testCase.quota.quota_5h;
			const exemption = page.getByText('正式 QO 账号不受 5 小时额度限制。');
			const register = page.getByRole('link', { name: '注册正式 QO 账号，解除 5 小时限制' });
			assert.equal(await exemption.count(), quota5h?.exempt ? 1 : 0);
			assert.equal(await register.count(), quota5h?.exempt === false ? 1 : 0);
			if (quota5h?.exempt === false) assert.equal(await register.getAttribute('href'), '/register');
			if (testCase.fiveHour) {
				assert.equal(
					await page.locator('.summary-card.quota-card').nth(1).locator('.quota-value strong').textContent(),
					testCase.fiveHour,
					testCase.name,
				);
			}
			const quotaCards = await page.locator('.summary-card.quota-card').allTextContents();
			assert.doesNotMatch(quotaCards.join(' '), /\b(?:180|192|25)\b/, testCase.name);
			for (const card of await page.locator('.summary-card').all()) {
				const bounds = await card.boundingBox();
				assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= page.viewportSize().width + 1, testCase.name);
				assert.equal(await card.evaluate(element => element.scrollWidth > element.clientWidth), false, testCase.name);
			}
			assert.deepEqual(errors, []);
			await page.close();
		}
		console.log('KOTSHI_QUOTA_BROWSER_PASS percentages, paid balance, zero and missing limits, guest, English');
	} finally {
		await browser.close();
	}
})().catch(error => { console.error(error); process.exitCode = 1; });
