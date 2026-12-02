import assert from 'node:assert/strict'
import test from 'node:test'
import { grantServiceTicket, resolveCasServiceInfo } from './casPortal.js'

test('both authentication methods exchange their credential for a service-bound ticket', async () => {
	const service = 'https://ai.qoriginal.vip/?tab=hello+world#builder'
	for (const token of ['qo-credential', 'qq-credential']) {
		const redirect = await grantServiceTicket('https://api.qoriginal.vip', token, service, async (url, request) => {
			assert.equal(url, 'https://api.qoriginal.vip/qo/auth/ticket/grant')
			assert.equal(request.headers.Authorization, `Bearer ${token}`)
			assert.deepEqual(JSON.parse(request.body), { service })
			return Response.json({ result: true, redirectUrl: 'https://ai.qoriginal.vip/?tab=hello+world&ticket=ST-test#builder' })
		})
		assert.ok(redirect.includes('ticket=ST-test'))
		assert.ok(!redirect.includes(token))
	}
})

test('failed authorization and unrelated callback destinations cannot complete login', async () => {
	for (const response of [
		Response.json({ result: false, message: 'Expired session' }, { status: 401 }),
		Response.json({ result: true, redirectUrl: 'https://evil.example/?ticket=ST-test' }),
		Response.json({ result: true, redirectUrl: 'https://ai.qoriginal.vip/' }),
	]) {
		await assert.rejects(grantServiceTicket('https://api.qoriginal.vip', 'credential', 'https://ai.qoriginal.vip/', async () => response))
	}
})

test('resolveCasServiceInfo maps known services to brand names and falls back to URL for unknown services', () => {
	assert.deepEqual(resolveCasServiceInfo('https://qoriginal.vip/login?redirect=%2F'), {
		brandName: 'QuantumOriginal',
		displayUrl: 'https://qoriginal.vip/login',
	})
	assert.deepEqual(resolveCasServiceInfo('https://app.qoriginal.vip/dashboard'), {
		brandName: 'QuantumOriginal',
		displayUrl: 'https://app.qoriginal.vip/dashboard',
	})
	assert.deepEqual(resolveCasServiceInfo('https://ai.qoriginal.vip/?view=builder#workspace'), {
		brandName: 'Kotshi AI Service',
		displayUrl: 'https://ai.qoriginal.vip/',
	})
	assert.deepEqual(resolveCasServiceInfo('https://kotshi.qoriginal.vip/callback'), {
		brandName: 'Kotshi AI Service',
		displayUrl: 'https://kotshi.qoriginal.vip/callback',
	})
	assert.deepEqual(resolveCasServiceInfo('https://orin.qoriginal.vip/auth/callback?state=test'), {
		brandName: 'Orin Console',
		displayUrl: 'https://orin.qoriginal.vip/auth/callback',
	})
	assert.deepEqual(resolveCasServiceInfo('http://127.0.0.1:51234/qmod/callback/123e4567'), {
		brandName: 'QMod Client',
		displayUrl: 'http://127.0.0.1:51234/qmod/callback/123e4567',
	})
	assert.deepEqual(resolveCasServiceInfo('http://localhost:5173/login'), {
		brandName: 'Dev',
		displayUrl: 'http://localhost:5173/login',
	})
	assert.deepEqual(resolveCasServiceInfo('http://127.0.0.1:8080/callback'), {
		brandName: 'Dev',
		displayUrl: 'http://127.0.0.1:8080/callback',
	})
	assert.deepEqual(resolveCasServiceInfo('https://partner.example.com/auth/cb?x=1'), {
		brandName: null,
		displayUrl: 'https://partner.example.com/auth/cb',
	})
	assert.deepEqual(resolveCasServiceInfo('not-a-valid-url'), {
		brandName: null,
		displayUrl: 'not-a-valid-url',
	})
})
