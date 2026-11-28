const SEGMENTS = 16
const EPS = 0.001

function clampCoord(value) {
	return Math.min(98, Math.max(2, Number(value.toFixed(2))))
}

function pointAt(radiusAtAngle, theta, cx, cy) {
	const r = radiusAtAngle(theta)
	return [cx + r * Math.cos(theta), cy + r * Math.sin(theta)]
}

function derivativeAt(radiusAtAngle, theta, cx, cy) {
	const [x1, y1] = pointAt(radiusAtAngle, theta - EPS, cx, cy)
	const [x2, y2] = pointAt(radiusAtAngle, theta + EPS, cx, cy)
	return [(x2 - x1) / (2 * EPS), (y2 - y1) / (2 * EPS)]
}

export function buildPolarBezierPath(radiusAtAngle, { segments = SEGMENTS, cx = 50, cy = 50 } = {}) {
	const delta = (Math.PI * 2) / segments
	const handleScale = delta / 3
	const points = []
	const tangents = []

	for (let i = 0; i < segments; i++) {
		const theta = delta * i
		points.push(pointAt(radiusAtAngle, theta, cx, cy))
		tangents.push(derivativeAt(radiusAtAngle, theta, cx, cy))
	}

	const startX = clampCoord(points[0][0])
	const startY = clampCoord(points[0][1])
	const commands = [`M ${startX} ${startY}`]

	for (let i = 0; i < segments; i++) {
		const next = (i + 1) % segments
		const p1 = points[i]
		const v1 = tangents[i]
		const p2 = points[next]
		const v2 = tangents[next]

		const cp1x = clampCoord(p1[0] + v1[0] * handleScale)
		const cp1y = clampCoord(p1[1] + v1[1] * handleScale)
		const cp2x = clampCoord(p2[0] - v2[0] * handleScale)
		const cp2y = clampCoord(p2[1] - v2[1] * handleScale)
		const endX = clampCoord(p2[0])
		const endY = clampCoord(p2[1])

		commands.push(`C ${cp1x} ${cp1y} ${cp2x} ${cp2y} ${endX} ${endY}`)
	}

	commands.push('Z')
	return commands.join(' ')
}

function superellipseRadius(exponent, scale, phase = 0) {
	return (theta) => {
		const angle = theta - phase
		const a = Math.pow(Math.abs(Math.cos(angle)), exponent)
		const b = Math.pow(Math.abs(Math.sin(angle)), exponent)
		return scale * Math.pow(Math.max(a + b, 1e-6), -1 / exponent)
	}
}

export const M3_EXPRESSIVE_SHAPES = Object.freeze({
	circle: buildPolarBezierPath(() => 43),
	squircle: buildPolarBezierPath(superellipseRadius(3.8, 43)),
	clover: buildPolarBezierPath((theta) => 37 + 7.5 * Math.cos(4 * theta)),
	cookie: buildPolarBezierPath((theta) => 40 + 4.2 * Math.cos(8 * theta)),
	star: buildPolarBezierPath((theta) => 34.5 + 10.5 * Math.cos(4 * (theta - Math.PI / 4))),
	diamond: buildPolarBezierPath(superellipseRadius(2.8, 43, Math.PI / 4)),
})

export const M3_SHAPE_NAMES = Object.freeze(Object.keys(M3_EXPRESSIVE_SHAPES))

export const M3_EXPRESSIVE_TONES = Object.freeze([
	'primary-container',
	'secondary-container',
	'tertiary-container',
	'surface-container-high',
	'surface-container-highest',
	'primary',
	'tertiary',
])

export function buildExpressiveTiles() {
	return [
		{
			id: 't1',
			col: 4,
			row: 1,
			colSpan: 2,
			rowSpan: 2,
			tone: 'primary-container',
			cycle: ['clover', 'cookie', 'squircle', 'star'],
			initialRotation: 0,
			morphStepRotation: 15,
			order: 1,
			accentMotif: 'ring',
			mobileHidden: false,
		},
		{
			id: 't2',
			col: 6,
			row: 1,
			colSpan: 1,
			rowSpan: 1,
			tone: 'tertiary-container',
			cycle: ['star', 'diamond', 'clover'],
			initialRotation: 12,
			morphStepRotation: 22,
			order: 2,
			accentMotif: 'dot',
			mobileHidden: false,
		},
		{
			id: 't3',
			col: 6,
			row: 2,
			colSpan: 1,
			rowSpan: 1,
			tone: 'secondary-container',
			cycle: ['squircle', 'circle', 'cookie'],
			initialRotation: -8,
			morphStepRotation: -15,
			order: 3,
			accentMotif: 'none',
			mobileHidden: false,
		},
		{
			id: 't4',
			col: 3,
			row: 1,
			colSpan: 1,
			rowSpan: 1,
			tone: 'surface-container-highest',
			cycle: ['diamond', 'squircle', 'clover'],
			initialRotation: 0,
			morphStepRotation: 15,
			order: 4,
			accentMotif: 'none',
			mobileHidden: false,
		},
		{
			id: 't5',
			col: 3,
			row: 2,
			colSpan: 1,
			rowSpan: 1,
			tone: 'surface-container-high',
			cycle: ['circle', 'cookie', 'squircle'],
			initialRotation: 0,
			morphStepRotation: -12,
			order: 5,
			accentMotif: 'none',
			mobileHidden: true,
		},
		{
			id: 't6',
			col: 5,
			row: 3,
			colSpan: 1,
			rowSpan: 1,
			tone: 'primary',
			cycle: ['cookie', 'star', 'squircle'],
			initialRotation: 10,
			morphStepRotation: 18,
			order: 6,
			accentMotif: 'cross',
			mobileHidden: false,
		},
		{
			id: 't7',
			col: 6,
			row: 3,
			colSpan: 1,
			rowSpan: 1,
			tone: 'primary-container',
			cycle: ['diamond', 'clover', 'circle'],
			initialRotation: 0,
			morphStepRotation: 15,
			order: 7,
			accentMotif: 'none',
			mobileHidden: false,
		},
		{
			id: 't8',
			col: 4,
			row: 3,
			colSpan: 1,
			rowSpan: 1,
			tone: 'secondary-container',
			cycle: ['squircle', 'diamond', 'cookie'],
			initialRotation: -6,
			morphStepRotation: -15,
			order: 8,
			accentMotif: 'dot',
			mobileHidden: false,
		},
		{
			id: 't9',
			col: 2,
			row: 1,
			colSpan: 1,
			rowSpan: 1,
			tone: 'surface-container-high',
			cycle: ['circle', 'squircle', 'star'],
			initialRotation: 0,
			morphStepRotation: 12,
			order: 9,
			accentMotif: 'none',
			mobileHidden: false,
		},
		{
			id: 't10',
			col: 1,
			row: 1,
			colSpan: 1,
			rowSpan: 1,
			tone: 'tertiary-container',
			cycle: ['squircle', 'clover', 'diamond'],
			initialRotation: 8,
			morphStepRotation: 15,
			order: 10,
			accentMotif: 'ring',
			mobileHidden: false,
		},
		{
			id: 't11',
			col: 1,
			row: 2,
			colSpan: 1,
			rowSpan: 1,
			tone: 'surface-container-high',
			cycle: ['diamond', 'circle', 'squircle'],
			initialRotation: 0,
			morphStepRotation: -15,
			order: 11,
			accentMotif: 'none',
			mobileHidden: true,
		},
		{
			id: 't12',
			col: 2,
			row: 2,
			colSpan: 1,
			rowSpan: 1,
			tone: 'surface-container-highest',
			cycle: ['star', 'cookie', 'circle'],
			initialRotation: 15,
			morphStepRotation: 15,
			order: 12,
			accentMotif: 'none',
			mobileHidden: true,
		},
		{
			id: 't13',
			col: 1,
			row: 3,
			colSpan: 1,
			rowSpan: 1,
			tone: 'surface-container-high',
			cycle: ['cookie', 'diamond', 'squircle'],
			initialRotation: 0,
			morphStepRotation: 15,
			order: 13,
			accentMotif: 'none',
			mobileHidden: true,
		},
		{
			id: 't14',
			col: 2,
			row: 3,
			colSpan: 1,
			rowSpan: 1,
			tone: 'surface-container-highest',
			cycle: ['clover', 'squircle', 'circle'],
			initialRotation: -10,
			morphStepRotation: -15,
			order: 14,
			accentMotif: 'none',
			mobileHidden: true,
		},
	]
}
