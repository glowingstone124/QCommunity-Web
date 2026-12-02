export const CAS_TOKEN_KEY = 'qo.cas.token'

const EXACT_HOST_BRANDS = {
	'qoriginal.vip': 'QuantumOriginal',
	'app.qoriginal.vip': 'QuantumOriginal',
	'ai.qoriginal.vip': 'Kotshi AI Service',
	'kotshi.qoriginal.vip': 'Kotshi AI Service',
	'orin.qoriginal.vip': 'Orin Console',
}

export function resolveCasServiceInfo(serviceUrl) {
	if (!serviceUrl || typeof serviceUrl !== 'string') {
		return { brandName: null, displayUrl: '' }
	}

	const trimmed = serviceUrl.trim()
	if (!trimmed) {
		return { brandName: null, displayUrl: '' }
	}

	let parsed
	try {
		parsed = new URL(trimmed)
	} catch {
		return { brandName: null, displayUrl: trimmed }
	}

	const displayUrl = parsed.origin + parsed.pathname
	const protocol = parsed.protocol.toLowerCase()
	const hostname = parsed.hostname.toLowerCase()

	if (protocol === 'https:' && Object.hasOwn(EXACT_HOST_BRANDS, hostname)) {
		return { brandName: EXACT_HOST_BRANDS[hostname], displayUrl }
	}

	if ((protocol === 'http:' || protocol === 'https:') && (hostname === '127.0.0.1' || hostname === 'localhost')) {
		const isQModCallback = parsed.pathname === '/qmod/callback' || parsed.pathname.startsWith('/qmod/callback/')
		return { brandName: isQModCallback ? 'QMod Client' : 'Dev', displayUrl }
	}

	return { brandName: null, displayUrl }
}

export async function grantServiceTicket(apiBaseUrl, token, service, fetcher = fetch) {
	const response = await fetcher(`${apiBaseUrl}/qo/auth/ticket/grant`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
		body: JSON.stringify({ service }),
	})
	const data = await response.json()
	if (!response.ok || !data.result || !data.redirectUrl) {
		const error = new Error(data.message || 'CAS authorization failed')
		error.status = response.status
		throw error
	}
	// Only navigate to the requested service, with the ticket issued by QAPI.
	const redirect = new URL(data.redirectUrl)
	const issuedTicket = redirect.searchParams.get('ticket')
	redirect.searchParams.delete('ticket')
	const expected = new URL(service)
	expected.searchParams.delete('ticket')
	if (!issuedTicket || redirect.href !== expected.href) {
		throw new Error('Invalid CAS callback destination')
	}
	return data.redirectUrl
}
