<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from "vue"
import { useI18n } from 'vue-i18n'
import ArtCard from "@/components/ArtCard.vue"
import AllCardsComponent from "@/components/AllCardsComponent.vue"
import MyCardsComponent from "@/components/MyCardsComponent.vue";
import ChangeAvatarComponent from "@/components/ChangeAvatarComponent.vue";
import UiButton from "@/components/ui/UiButton.vue";
import UiSwitch from "@/components/ui/UiSwitch.vue";
import UiTabs from "@/components/ui/UiTabs.vue";
import { useUiPreferences } from "@/composables/useUiPreferences.js";
import { usePlayerCardTheme } from "@/composables/usePlayerCardTheme.js";
import { M3_SEED_COLOR, getContrastingIndicatorHex, normalizeHexColor } from "@/utils/m3Theme.js";

const selectedIndex = ref<0 | 1>(0)
const { t } = useI18n()
const { homeCardThemeEnabled, isModernUi, setHomeCardThemeEnabled } = useUiPreferences()
const { playerCardTheme, refreshPlayerCardTheme, selectPlayerCardSwatch } = usePlayerCardTheme()
const activeCardHex = computed(() => {
	const current = playerCardTheme.value?.selectedHex || playerCardTheme.value?.swatches?.[0] || M3_SEED_COLOR
	return normalizeHexColor(current, M3_SEED_COLOR)
})

const selectModule = ref<0 | 1>(0)

const componentsList = [AllCardsComponent, MyCardsComponent]

const currentComponent = computed(() => componentsList[selectedIndex.value])

const moduleTabs = computed(() => [
	{ key: 0, label: t('cardsPage.card'), icon: 'badge' },
	{ key: 1, label: t('cardsPage.avatar'), icon: 'account_circle' },
])

const cardFilterTabs = computed(() => [
	{ key: 0, label: t('cardsPage.allCards') },
	{ key: 1, label: t('cardsPage.myCards') },
])

const viewportWidth = ref(typeof window === "undefined" ? 1200 : window.innerWidth)
const viewportHeight = ref(typeof window === "undefined" ? 900 : window.innerHeight)

const previewScale = computed(() => {
	if (viewportWidth.value <= 640) {
		return 0.2
	}

	if (viewportWidth.value <= 900) {
		return 0.28
	}

	const availableHeight = viewportHeight.value - (isModernUi.value && playerCardTheme.value?.swatches?.length ? 485 : 280)
	return Number(Math.min(0.66, Math.max(0.36, availableHeight / 1000)).toFixed(3))
})

const containerStyle = computed(() => ({
	"--card-scale": String(previewScale.value),
}))

function onPickCardSwatch(hex: string, event: MouseEvent) {
	const el = event?.currentTarget as HTMLElement | null
	const rect = el && typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null
	const origin = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null
	selectPlayerCardSwatch(hex, { animate: true, origin })
}

function updateViewportWidth() {
	viewportWidth.value = window.innerWidth
	viewportHeight.value = window.innerHeight
}

onMounted(() => {
	updateViewportWidth()
	window.addEventListener("resize", updateViewportWidth)
	refreshPlayerCardTheme()
})

onBeforeUnmount(() => {
	window.removeEventListener("resize", updateViewportWidth)
})
</script>

<template>
	<div class="container" :style="containerStyle">
		<section class="left">
			<div class="preview-panel">
				<div class="preview-copy">
					<h2 class="preview-title">{{ t('cardsPage.previewTitle') }}</h2>
					<p>{{ t('cardsPage.previewDescription') }}</p>
				</div>
				<div class="card-stage">
					<div class="card-viewport">
						<ArtCard :scale="previewScale" id="1" />
					</div>
				</div>
				<div
					v-if="isModernUi && playerCardTheme?.swatches?.length"
					class="card-home-theme-box"
					data-testid="account-card-theme-box"
				>
					<div class="card-home-theme-header">
						<span class="card-home-theme-title">{{ t('cardsPage.homeThemeTitle') }}</span>
						<UiSwitch
							:model-value="homeCardThemeEnabled"
							:aria-label="t('cardsPage.homeThemeTitle')"
							@update:model-value="setHomeCardThemeEnabled($event, { animate: true })"
						/>
					</div>
					<div
						class="card-home-theme-controls"
						role="radiogroup"
						:aria-label="t('cardsPage.homeThemeSwatches')"
					>
						<button
							v-for="(hex, index) in playerCardTheme.swatches"
							:key="hex"
							type="button"
							role="radio"
							class="card-home-swatch"
							:class="{ 'is-selected': homeCardThemeEnabled && activeCardHex === hex }"
							:aria-checked="String(homeCardThemeEnabled && activeCardHex === hex)"
							:aria-label="t('homePage.card_theme_swatch_option', { index: index + 1, hex })"
							:title="hex"
							:style="{
								'--swatch-color': hex,
								'--swatch-check': getContrastingIndicatorHex(hex),
							}"
							@click="onPickCardSwatch(hex, $event)"
						>
							<span
								v-if="homeCardThemeEnabled && activeCardHex === hex"
								class="material-symbols-rounded swatch-check"
								aria-hidden="true"
							>check</span>
						</button>
						<UiButton
							variant="tonal"
							size="sm"
							to="/"
							trailing-icon="arrow_forward"
							class="card-home-preview-btn"
						>
							{{ t('cardsPage.previewOnHome') }}
						</UiButton>
					</div>
				</div>
			</div>
		</section>

		<section class="right">
			<header class="workspace-header">
				<div>
					<h2 class="workspace-title">{{ t('cardsPage.personalization') }}</h2>
					<p class="workspace-sub">{{ t('cardsPage.personalizationDescription') }}</p>
				</div>
				<UiTabs
					v-model="selectModule"
					:items="moduleTabs"
					variant="segmented"
					:aria-label="t('cardsPage.personalization')"
					class="customizationSelectTabs"
				/>
			</header>

			<section v-show="selectModule === 0" class="workspace-section customizationFatherContainer">
				<div class="section-topbar">
					<div class="section-copy">
						<h3>{{ t('cardsPage.library') }}</h3>
						<p>{{ t('cardsPage.libraryDescription') }}</p>
					</div>
					<UiTabs
						v-model="selectedIndex"
						:items="cardFilterTabs"
						variant="chips"
						:aria-label="t('cardsPage.library')"
						class="cardFilterTabs"
					/>
				</div>
				<div class="section-body">
					<component :is="currentComponent"/>
				</div>
			</section>

			<section v-show="selectModule === 1" class="workspace-section avatar-panel">
				<div class="section-topbar">
					<div class="section-copy">
						<h3>{{ t('cardsPage.avatarLibrary') }}</h3>
						<p>{{ t('cardsPage.avatarDescription') }}</p>
					</div>
				</div>
				<div class="avatar-edit">
					<ChangeAvatarComponent />
				</div>
			</section>
		</section>
	</div>
</template>

<style scoped src="./PlayerCardsListComponent.css"></style>
