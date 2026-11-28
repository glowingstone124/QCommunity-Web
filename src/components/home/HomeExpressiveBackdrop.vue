<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useUiPreferences } from '@/composables/useUiPreferences.js'
import { M3_EXPRESSIVE_SHAPES, buildExpressiveTiles } from '@/utils/m3ExpressiveShapes.js'

const props = defineProps({
	paused: {
		type: Boolean,
		default: false,
	},
})

const { effectiveHomeSeedHex, resolvedTheme } = useUiPreferences()
const tiles = buildExpressiveTiles()
const tileSteps = ref(tiles.map(() => 0))
const morphWave = ref(0)

let morphTimer = 0
let morphTick = 0

function isReducedMotionPreferred() {
	if (typeof window === 'undefined' || !window.matchMedia) return false
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function advanceAllTiles() {
	tileSteps.value = tileSteps.value.map((step) => step + 1)
}

function advanceCuratedTiles() {
	if (props.paused || isReducedMotionPreferred()) return
	if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
	morphTick += 1
	const next = [...tileSteps.value]
	const indices = [
		(morphTick * 3) % tiles.length,
		(morphTick * 3 + 5) % tiles.length,
		(morphTick * 3 + 9) % tiles.length,
	]
	for (const index of indices) {
		next[index] += 1
	}
	tileSteps.value = next
}

function stopAmbientTimer() {
	if (morphTimer) {
		window.clearInterval(morphTimer)
		morphTimer = 0
	}
}

function syncAmbientTimer() {
	stopAmbientTimer()
	if (typeof window === 'undefined') return
	if (props.paused || isReducedMotionPreferred()) return
	if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
	morphTimer = window.setInterval(advanceCuratedTiles, 3800)
}

function currentPath(tile, index) {
	const step = tileSteps.value[index] || 0
	const shapeName = tile.cycle[step % tile.cycle.length]
	return M3_EXPRESSIVE_SHAPES[shapeName] || M3_EXPRESSIVE_SHAPES.squircle
}

function tileStyle(tile, index) {
	const step = tileSteps.value[index] || 0
	const rotation = tile.initialRotation + step * tile.morphStepRotation
	return {
		gridColumn: `${tile.col} / span ${tile.colSpan}`,
		gridRow: `${tile.row} / span ${tile.rowSpan}`,
		'--tile-order': String(tile.order),
		'--tile-rotation': `${rotation}deg`,
	}
}

watch([effectiveHomeSeedHex, resolvedTheme], () => {
	morphWave.value += 1
	if (!props.paused && !isReducedMotionPreferred()) {
		advanceAllTiles()
	}
})

watch(() => props.paused, syncAmbientTimer)

onMounted(() => {
	syncAmbientTimer()
	document.addEventListener('visibilitychange', syncAmbientTimer)
})

onBeforeUnmount(() => {
	stopAmbientTimer()
	document.removeEventListener('visibilitychange', syncAmbientTimer)
})
</script>

<template>
	<div
		class="expressive-backdrop"
		:data-motion-paused="String(paused)"
		:data-morph-wave="String(morphWave)"
		data-testid="home-expressive-backdrop"
		aria-hidden="true"
	>
		<div class="expressive-grid">
			<div
				v-for="(tile, index) in tiles"
				:key="tile.id"
				class="expressive-tile"
				:class="[
					`tone--${tile.tone}`,
					{ 'expressive-tile--mobile-hide': tile.mobileHidden },
				]"
				:style="tileStyle(tile, index)"
			>
				<svg class="expressive-shape-svg" viewBox="0 0 100 100" focusable="false">
					<path
						class="expressive-shape-path"
						:d="currentPath(tile, index)"
						:style="{ '--shape-path': `path('${currentPath(tile, index)}')` }"
					/>
					<circle
						v-if="tile.accentMotif === 'ring'"
						cx="50"
						cy="50"
						r="17"
						fill="none"
						stroke="currentColor"
						stroke-width="3.2"
						class="expressive-motif"
					/>
					<circle
						v-else-if="tile.accentMotif === 'dot'"
						cx="50"
						cy="50"
						r="9"
						fill="currentColor"
						class="expressive-motif"
					/>
					<g v-else-if="tile.accentMotif === 'cross'" fill="currentColor" class="expressive-motif">
						<rect x="46.5" y="34" width="7" height="32" rx="3.5" />
						<rect x="34" y="46.5" width="32" height="7" rx="3.5" />
					</g>
				</svg>
			</div>
		</div>
	</div>
</template>

<style scoped>
.expressive-backdrop {
	position: fixed;
	inset: 0;
	top: var(--app-header-height, 72px);
	z-index: 0;
	pointer-events: none;
	overflow: hidden;
	display: grid;
	place-items: center;
	padding: clamp(1rem, 3vw, 2.5rem);
	opacity: calc(1 - var(--feed-scroll-progress, 0) * 0.72);
	transform: scale(calc(1 - var(--feed-scroll-progress, 0) * 0.04));
	will-change: opacity, transform;
	transition: opacity 160ms var(--md-sys-motion-easing-standard);
}

.expressive-grid {
	width: min(1480px, 100%);
	height: min(760px, 100%);
	display: grid;
	grid-template-columns: repeat(6, minmax(0, 1fr));
	grid-template-rows: repeat(3, minmax(0, 1fr));
	gap: clamp(0.75rem, 1.8vw, 1.5rem);
}

.expressive-tile {
	display: grid;
	place-items: center;
	min-width: 0;
	min-height: 0;
	opacity: 1;
	transform: none;
}

.expressive-shape-svg {
	width: min(100%, 100%);
	height: min(100%, 100%);
	max-width: 100%;
	max-height: 100%;
	overflow: visible;
	transform: rotate(var(--tile-rotation, 0deg));
}

.expressive-shape-path {
	transition: fill 280ms var(--md-sys-motion-easing-standard);
}

.expressive-motif {
	opacity: 0.18;
}

.tone--primary-container {
	color: var(--md-sys-color-on-primary-container);
}
.tone--primary-container .expressive-shape-path {
	fill: var(--md-sys-color-primary-container);
}

.tone--secondary-container {
	color: var(--md-sys-color-on-secondary-container);
}
.tone--secondary-container .expressive-shape-path {
	fill: var(--md-sys-color-secondary-container);
}

.tone--tertiary-container {
	color: var(--md-sys-color-on-tertiary-container);
}
.tone--tertiary-container .expressive-shape-path {
	fill: var(--md-sys-color-tertiary-container);
}

.tone--surface-container-high {
	color: var(--md-sys-color-on-surface-variant);
}
.tone--surface-container-high .expressive-shape-path {
	fill: var(--md-sys-color-surface-container-high);
}

.tone--surface-container-highest {
	color: var(--md-sys-color-on-surface-variant);
}
.tone--surface-container-highest .expressive-shape-path {
	fill: var(--md-sys-color-surface-container-highest);
}

.tone--primary {
	color: var(--md-sys-color-on-primary);
}
.tone--primary .expressive-shape-path {
	fill: var(--md-sys-color-primary);
}

.tone--tertiary {
	color: var(--md-sys-color-on-tertiary);
}
.tone--tertiary .expressive-shape-path {
	fill: var(--md-sys-color-tertiary);
}

@media (prefers-reduced-motion: no-preference) {
	.expressive-tile {
		--tile-stagger-delay: calc(var(--tile-order, 1) * 42ms);
		animation:
			expressive-tile-opacity 420ms cubic-bezier(0.2, 0, 0, 1) var(--tile-stagger-delay) both,
			expressive-tile-rise 680ms cubic-bezier(0.2, 0, 0, 1) var(--tile-stagger-delay) both;
	}

	@supports (animation-delay: calc(sibling-index() * 0.1s)) {
		.expressive-tile {
			--tile-stagger-delay: calc(sibling-index() * 38ms);
		}
	}

	@supports (animation-timing-function: linear(0, 1)) {
		.expressive-tile {
			animation-timing-function:
				cubic-bezier(0.2, 0, 0, 1),
				var(--md-sys-motion-spring-default);
		}
	}

	.expressive-shape-svg {
		transition: transform 620ms cubic-bezier(0.2, 0, 0, 1);
	}

	@supports (transition-timing-function: linear(0, 1)) {
		.expressive-shape-svg {
			transition-timing-function: var(--md-sys-motion-spring-default);
		}
	}

	@supports (d: path('M 0 0 L 1 1 Z')) {
		.expressive-shape-path {
			d: var(--shape-path);
			transition:
				d 620ms cubic-bezier(0.2, 0, 0, 1),
				fill 280ms var(--md-sys-motion-easing-standard);
		}
	}
}

.expressive-backdrop[data-motion-paused='true'] .expressive-tile {
	animation: none;
	opacity: 1;
	transform: none;
}

.expressive-backdrop[data-motion-paused='true'] .expressive-shape-svg {
	transition: none;
}

@keyframes expressive-tile-opacity {
	from {
		opacity: 0;
	}
	to {
		opacity: 1;
	}
}

@keyframes expressive-tile-rise {
	from {
		transform: scale(0.76) translateY(20px);
	}
	to {
		transform: scale(1) translateY(0);
	}
}

@media (max-width: 900px) {
	.expressive-grid {
		grid-template-columns: repeat(3, minmax(0, 1fr));
		grid-template-rows: repeat(4, minmax(0, 1fr));
	}

	.expressive-tile {
		grid-column: auto !important;
		grid-row: auto !important;
	}

	.expressive-tile:first-child {
		grid-column: span 2 !important;
		grid-row: span 2 !important;
	}
}

@media (max-width: 640px) {
	.expressive-tile--mobile-hide {
		display: none;
	}
}

@media (forced-colors: active) {
	.expressive-backdrop {
		display: none;
	}
}
</style>
