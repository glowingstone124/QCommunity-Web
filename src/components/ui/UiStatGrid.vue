<script setup>
defineProps({
	columns: {
		type: [String, Number],
		default: 'auto',
	},
})
</script>

<template>
	<section
		class="ui-stat-grid"
		:class="`ui-stat-grid--cols-${columns}`"
	>
		<slot />
	</section>
</template>

<style scoped>
.ui-stat-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
	gap: 0.9rem;
}

.ui-stat-grid--cols-2 {
	grid-template-columns: repeat(2, minmax(0, 1fr));
}

.ui-stat-grid--cols-3 {
	grid-template-columns: repeat(3, minmax(0, 1fr));
}

.ui-stat-grid--cols-4 {
	grid-template-columns: repeat(4, minmax(0, 1fr));
}

@media (max-width: 780px) {
	.ui-stat-grid--cols-3,
	.ui-stat-grid--cols-4 {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
}

@media (max-width: 520px) {
	.ui-stat-grid--cols-2,
	.ui-stat-grid--cols-3,
	.ui-stat-grid--cols-4 {
		grid-template-columns: 1fr;
	}
}

:global(:root[data-ui="modern"] .ui-stat-grid > *) {
	animation: app-section-in-m3 420ms var(--md-sys-motion-easing-emphasized-decelerate) both;
}

:global(:root[data-ui="modern"] .ui-stat-grid > *:nth-child(1)) { animation-delay: 0ms; }
:global(:root[data-ui="modern"] .ui-stat-grid > *:nth-child(2)) { animation-delay: 45ms; }
:global(:root[data-ui="modern"] .ui-stat-grid > *:nth-child(3)) { animation-delay: 90ms; }
:global(:root[data-ui="modern"] .ui-stat-grid > *:nth-child(4)) { animation-delay: 135ms; }
:global(:root[data-ui="modern"] .ui-stat-grid > *:nth-child(5)) { animation-delay: 180ms; }
:global(:root[data-ui="modern"] .ui-stat-grid > *:nth-child(6)) { animation-delay: 225ms; }
:global(:root[data-ui="modern"] .ui-stat-grid > *:nth-child(7)) { animation-delay: 270ms; }
:global(:root[data-ui="modern"] .ui-stat-grid > *:nth-child(8)) { animation-delay: 315ms; }

@media (prefers-reduced-motion: reduce) {
	:global(:root[data-ui="modern"] .ui-stat-grid > *) {
		animation: none;
	}
}
</style>
