import {createProgram} from './webgl.js'
import {homeFragmentSource, homeVertexSource} from './homeShaderSources.js'
import {generateM3ShaderPalette} from './m3Theme.js'

const shaderFrameInterval = 1000 / 36
const shaderTimeScale = 2.2

function cloneShaderPalette(palette) {
	return {
		light: palette.light.map((stop) => [...stop]),
		dark: palette.dark.map((stop) => [...stop]),
	}
}

export function initHomeShaderBackground(canvas) {
	let animationFrame = 0
	let shaderTheme = 0
	const reduceMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')

	if (!canvas || reduceMotionQuery?.matches) {
		return
	}

	const gl = canvas.getContext('webgl', {
		antialias: false,
		alpha: true,
		depth: false,
		stencil: false,
		preserveDrawingBuffer: false,
		powerPreference: 'low-power',
	})

	if (!gl) {
		return
	}

	const program = createProgram(gl, homeVertexSource, homeFragmentSource)
	if (!program) {
		return
	}

	const positionBuffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
	gl.bufferData(
		gl.ARRAY_BUFFER,
		new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
		gl.STATIC_DRAW
	)

	const positionLocation = gl.getAttribLocation(program, 'a_position')
	const resolutionLocation = gl.getUniformLocation(program, 'u_resolution')
	const timeLocation = gl.getUniformLocation(program, 'u_time')
	const themeLocation = gl.getUniformLocation(program, 'u_theme')
	const darkLocations = Array.from({length: 6}, (_, index) => gl.getUniformLocation(program, `u_dark_c${index}`))
	const lightLocations = Array.from({length: 6}, (_, index) => gl.getUniformLocation(program, `u_light_c${index}`))
	const start = window.__qoSharedShaderStart ?? performance.now()
	window.__qoSharedShaderStart = start
	let isCanvasVisible = true
	let shouldRender = true
	let isLoopRunning = false
	let needsResize = true
	let lastFrameTime = 0
	let targetPalette = generateM3ShaderPalette(null)
	let currentPalette = cloneShaderPalette(targetPalette)
	let hasInitializedPalette = false

	const syncTheme = () => {
		const dataset = document.documentElement.dataset
		shaderTheme = dataset.theme === 'dark' ? 1 : 0
		const activeSeed = dataset.ui === 'modern' ? (dataset.homeSeed || null) : null
		targetPalette = generateM3ShaderPalette(activeSeed)
		if (!hasInitializedPalette) {
			currentPalette = cloneShaderPalette(targetPalette)
			hasInitializedPalette = true
		}
	}

	const stepPalette = () => {
		for (const key of ['light', 'dark']) {
			const currentStops = currentPalette[key]
			const targetStops = targetPalette[key]
			for (let i = 0; i < 6; i++) {
				for (let c = 0; c < 3; c++) {
					const delta = targetStops[i][c] - currentStops[i][c]
					currentStops[i][c] = Math.abs(delta) < 0.001
						? targetStops[i][c]
						: currentStops[i][c] + delta * 0.18
				}
			}
		}
	}

	const uploadPaletteUniforms = () => {
		for (let i = 0; i < 6; i++) {
			if (darkLocations[i]) gl.uniform3fv(darkLocations[i], currentPalette.dark[i])
			if (lightLocations[i]) gl.uniform3fv(lightLocations[i], currentPalette.light[i])
		}
	}

	const resize = () => {
		const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
		const width = Math.max(1, Math.floor(canvas.clientWidth * dpr))
		const height = Math.max(1, Math.floor(canvas.clientHeight * dpr))

		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width
			canvas.height = height
			gl.viewport(0, 0, width, height)
		}
	}

	const requestResize = () => {
		needsResize = true
	}

	const renderFrame = () => {
		if (needsResize) {
			resize()
			needsResize = false
		}

		stepPalette()
		gl.clearColor(0, 0, 0, 0)
		gl.clear(gl.COLOR_BUFFER_BIT)
		gl.useProgram(program)
		gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
		gl.enableVertexAttribArray(positionLocation)
		gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0)
		gl.uniform2f(resolutionLocation, canvas.width, canvas.height)
		gl.uniform1f(timeLocation, ((performance.now() - start) / 1000) * shaderTimeScale)
		gl.uniform1f(themeLocation, shaderTheme)
		uploadPaletteUniforms()
		gl.drawArrays(gl.TRIANGLES, 0, 6)
	}

	const render = (now) => {
		if (!shouldRender) {
			isLoopRunning = false
			return
		}

		if (now - lastFrameTime >= shaderFrameInterval) {
			lastFrameTime = now
			renderFrame()
		}

		animationFrame = requestAnimationFrame(render)
	}

	const startRenderLoop = () => {
		if (!isLoopRunning) {
			isLoopRunning = true
			animationFrame = requestAnimationFrame(render)
		}
	}

	const updateRenderState = () => {
		shouldRender = document.visibilityState === 'visible' && isCanvasVisible

		if (shouldRender) {
			startRenderLoop()
		} else {
			cancelAnimationFrame(animationFrame)
			isLoopRunning = false
		}
	}

	const syncVisibility = () => {
		updateRenderState()
	}

	const visibilityObserver = new IntersectionObserver(([entry]) => {
		isCanvasVisible = entry.isIntersecting
		updateRenderState()
	}, {
		threshold: 0,
	})

	window.addEventListener('resize', requestResize, {passive: true})
	document.addEventListener('visibilitychange', syncVisibility)
	visibilityObserver.observe(canvas)
	syncTheme()
	const themeObserver = new MutationObserver(syncTheme)
	themeObserver.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ['data-theme', 'data-ui', 'data-home-seed'],
	})
	renderFrame()
	startRenderLoop()

	return () => {
		cancelAnimationFrame(animationFrame)
		window.removeEventListener('resize', requestResize)
		document.removeEventListener('visibilitychange', syncVisibility)
		visibilityObserver.disconnect()
		themeObserver.disconnect()
		gl.deleteBuffer(positionBuffer)
		gl.deleteProgram(program)
	}
}
