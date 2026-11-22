<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
	value: {
		type: [String, Number],
		required: true,
	},
})

const text = computed(() => String(props.value))
const trimmedText = computed(() => text.value.trim())
const isNumeric = computed(() => /^[+-]?[\d,]+(\.\d+)?%?$/.test(trimmedText.value))
const chars = computed(() =>
	Array.from(trimmedText.value).map((ch, i) => ({
		ch,
		digit: /\d/.test(ch) ? Number(ch) : null,
		key: `${trimmedText.value.length - i}`,
	}))
)

const prefersReducedMotion =
	typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
const mounted = ref(prefersReducedMotion)
let rafId = 0

onMounted(() => {
	if (mounted.value) return
	rafId = window.requestAnimationFrame(() => {
		mounted.value = true
		rafId = 0
	})
})

onBeforeUnmount(() => {
	if (rafId) {
		window.cancelAnimationFrame(rafId)
		rafId = 0
	}
})
</script>

<template>
	<span v-if="!isNumeric" class="ui-rolling">{{ text }}</span>
	<span v-else class="ui-rolling" :aria-label="trimmedText" role="text">
		<template v-for="(c, index) in chars" :key="c.key">
			<span
				v-if="c.digit !== null"
				class="ui-rolling__col"
				aria-hidden="true"
				:style="{ '--d': mounted ? c.digit : 0, '--i': index }"
			>
				<span class="ui-rolling__strip">
					<span v-for="n in 10" :key="n">{{ n - 1 }}</span>
				</span>
			</span>
			<span v-else class="ui-rolling__sym" aria-hidden="true">{{ c.ch }}</span>
		</template>
	</span>
</template>

<style scoped>
.ui-rolling {
	display: inline-flex;
	align-items: baseline;
	font-variant-numeric: tabular-nums;
	line-height: 1.1;
}

.ui-rolling__col {
	display: inline-block;
	height: 1.1em;
	overflow: hidden;
	vertical-align: top;
}

.ui-rolling__strip {
	display: flex;
	flex-direction: column;
	transform: translateY(calc(var(--d) * -1.1em));
	transition: transform 900ms var(--md-sys-motion-spring-default, cubic-bezier(0.3, 1.24, 0.5, 1)) calc(var(--i) * 40ms);
}

.ui-rolling__strip > span {
	display: block;
	height: 1.1em;
	line-height: 1.1;
}

.ui-rolling__sym {
	display: inline-block;
	line-height: 1.1;
}

@media (prefers-reduced-motion: reduce) {
	.ui-rolling__strip {
		transition: none;
	}
}
</style>
