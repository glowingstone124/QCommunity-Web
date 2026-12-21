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
		for (const quota5h of [
			undefined,
			{ exempt: true },
			{ exempt: false, limit: 25, used: 25, remaining: 0, reset_at: 1900000000 },
		]) {
			const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 390, height: 844 } });
			const errors = [];
			page.on('pageerror', error => errors.push(error.message));
			await page.addInitScript(version => {
				localStorage.setItem('token', 'fixture-token');
				localStorage.setItem('username', 'QuotaTester');
				localStorage.setItem('qcommunity.terms.accepted.quotatester', version);
			}, termsVersion);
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
					return route.fulfill({ json: { quota: { limit: 192, used: 12, remaining: 180, quota_5h: quota5h } } });
				}
				return route.fulfill({ json: {} });
			});
			await page.goto(site + '/account?tab=kotshi');
			await page.getByText('180', { exact: true }).waitFor();
			const exemption = page.getByText('正式 QO 账号不受 5 小时额度限制。');
			const register = page.getByRole('link', { name: '注册正式 QO 账号，解除 5 小时限制' });
			assert.equal(await exemption.count(), quota5h?.exempt ? 1 : 0);
			assert.equal(await register.count(), quota5h?.exempt === false ? 1 : 0);
			if (quota5h?.exempt === false) assert.equal(await register.getAttribute('href'), '/register');
			assert.deepEqual(errors, []);
			await page.close();
		}
		console.log('KOTSHI_QUOTA_BROWSER_PASS legacy, exempt and capped');
	} finally {
		await browser.close();
	}
})().catch(error => { console.error(error); process.exitCode = 1; });
