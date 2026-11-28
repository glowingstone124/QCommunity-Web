<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useUiPreferences } from '@/composables/useUiPreferences.js'
import { usePlayerCardTheme } from '@/composables/usePlayerCardTheme.js'
import { M3_SEED_COLOR, getContrastingIndicatorHex, normalizeHexColor } from '@/utils/m3Theme.js'

const { t } = useI18n()
const {
	homeCardThemeEnabled,
	isModernUi,
	setHomeCardThemeEnabled,
} = useUiPreferences()
const {
	playerCardTheme,
	selectPlayerCardSwatch,
} = usePlayerCardTheme()

const activeHex = computed(() => {
	const current = playerCardTheme.value?.selectedHex || playerCardTheme.value?.swatches?.[0] || M3_SEED_COLOR
	return normalizeHexColor(current, M3_SEED_COLOR)
})

function extractClickOrigin(event) {
	const el = event?.currentTarget
	if (!el || typeof el.getBoundingClientRect !== 'function') return null
	const rect = el.getBoundingClientRect()
	return {
		x: rect.left + rect.width / 2,
		y: rect.top + rect.height / 2,
	}
}

function onPickSwatch(hex, event) {
	selectPlayerCardSwatch(hex, {
		animate: true,
		origin: extractClickOrigin(event),
	})
}

function onToggleCardTheme(event) {
	setHomeCardThemeEnabled(!homeCardThemeEnabled.value, {
		animate: true,
		origin: extractClickOrigin(event),
	})
}
</script>

<template>
	<div
		v-if="isModernUi && playerCardTheme?.fileUrl"
		class="card-theme-bar"
		data-testid="home-card-theme-bar"
	>
		<router-link
			to="/account?tab=cards"
			class="card-theme-source"
			:title="t('homePage.card_theme_manage')"
		>
			<md-ripple />
			<img
				:src="playerCardTheme.fileUrl"
				:alt="playerCardTheme.cardName"
				class="card-theme-thumb"
				loading="eager"
				decoding="async"
			/>
			<span class="card-theme-name">{{ playerCardTheme.cardName }}</span>
			<span class="material-symbols-rounded card-theme-link-icon" aria-hidden="true">tune</span>
		</router-link>

		<div
			v-if="playerCardTheme.swatches?.length"
			class="card-theme-swatches"
			role="radiogroup"
			:aria-label="t('homePage.card_theme_swatches')"
		>
			<button
				v-for="(hex, index) in playerCardTheme.swatches"
				:key="hex"
				type="button"
				role="radio"
				class="card-theme-swatch"
				:class="{ 'is-selected': homeCardThemeEnabled && activeHex === hex }"
				:aria-checked="String(homeCardThemeEnabled && activeHex === hex)"
				:aria-label="t('homePage.card_theme_swatch_option', { index: index + 1, hex })"
				:title="hex"
				:style="{
					'--swatch-color': hex,
					'--swatch-check': getContrastingIndicatorHex(hex),
				}"
				@click="onPickSwatch(hex, $event)"
			>
				<span
					v-if="homeCardThemeEnabled && activeHex === hex"
					class="material-symbols-rounded swatch-check"
					aria-hidden="true"
				>check</span>
			</button>
		</div>

		<button
			type="button"
			class="card-theme-toggle"
			:aria-pressed="String(homeCardThemeEnabled)"
			@click="onToggleCardTheme"
		>
			<md-ripple />
			<span class="material-symbols-rounded" aria-hidden="true">
				{{ homeCardThemeEnabled ? 'restart_alt' : 'palette' }}
			</span>
			<span>{{ homeCardThemeEnabled ? t('homePage.card_theme_active') : t('homePage.card_theme_use_card') }}</span>
		</button>
	</div>
</template>

<style scoped>
.card-theme-bar {
	display: inline-flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.6rem;
	width: fit-content;
	max-width: min(100%, 760px);
	padding: 0.45rem 0.65rem;
	border-radius: var(--md-sys-shape-corner-extra-large);
	background: var(--md-sys-color-surface-container-high);
	border: 1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 55%, transparent);
	box-shadow: var(--md-sys-elevation-level2);
}

.card-theme-source {
	position: relative;
	overflow: hidden;
	display: inline-flex;
	align-items: center;
	gap: 0.55rem;
	padding: 0.28rem 0.72rem 0.28rem 0.34rem;
	border-radius: var(--md-sys-shape-corner-full);
	background: var(--md-sys-color-surface-container-lowest);
	color: var(--md-sys-color-on-surface);
	text-decoration: none;
	font-size: 0.88rem;
	font-weight: 600;
	min-height: 38px;
}

.card-theme-thumb {
	width: 24px;
	height: 34px;
	border-radius: var(--md-sys-shape-corner-extra-small);
	object-fit: cover;
	flex: 0 0 auto;
	border: 1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 65%, transparent);
}

.card-theme-name {
	max-width: 14ch;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.card-theme-link-icon {
	font-size: 1rem;
	color: var(--md-sys-color-on-surface-variant);
}

.card-theme-swatches {
	display: inline-flex;
	align-items: center;
	gap: 0.4rem;
	padding-inline: 0.15rem;
}

.card-theme-swatch {
	forced-color-adjust: none;
	position: relative;
	display: inline-grid;
	place-items: center;
	width: 30px;
	height: 30px;
	padding: 0;
	border-radius: var(--md-sys-shape-corner-full);
	background: var(--swatch-color);
	color: var(--swatch-check);
	border: 2px solid color-mix(in srgb, var(--md-sys-color-outline) 55%, transparent);
	cursor: pointer;
	transition:
		transform var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-emphasized),
		border-color var(--md-sys-motion-duration-short2) var(--md-sys-motion-easing-standard);
}

.card-theme-swatch:hover {
	transform: scale(1.08);
}

.card-theme-swatch.is-selected {
	border-color: var(--md-sys-color-on-surface);
	transform: scale(1.06);
}

.swatch-check {
	font-size: 1rem;
	font-weight: 700;
	line-height: 1;
}

.card-theme-toggle {
	position: relative;
	overflow: hidden;
	display: inline-flex;
	align-items: center;
	gap: 0.42rem;
	min-height: 38px;
	padding: 0.42rem 0.9rem;
	border: 1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 55%, transparent);
	border-radius: var(--md-sys-shape-corner-full);
	background: var(--md-sys-color-secondary-container);
	color: var(--md-sys-color-on-secondary-container);
	font-size: 0.85rem;
	font-weight: 600;
	cursor: pointer;
	white-space: nowrap;
}

.card-theme-toggle .material-symbols-rounded {
	font-size: 1.05rem;
}

@media (forced-colors: active) {
	.card-theme-swatch.is-selected {
		outline: 2px solid Highlight;
		outline-offset: 2px;
	}
}

@media (max-width: 640px) {
	.card-theme-bar {
		width: 100%;
		justify-content: space-between;
	}
}

@media (prefers-reduced-motion: reduce) {
	.card-theme-swatch {
		transition: none;
	}
}
</style>
