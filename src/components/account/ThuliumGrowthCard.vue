<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useUiPreferences } from '@/composables/useUiPreferences.js'
import UiStatePanel from '@/components/ui/UiStatePanel.vue'
import {
    formatSeasonCountdown,
    GROWTH_TRACK_IDS,
    trackProgressPercent,
} from '@/services/thuliumGrowth.js'

const props = defineProps({
    profile: {
        type: Object,
        default: null,
    },
    loading: {
        type: Boolean,
        default: false,
    },
    error: {
        type: String,
        default: '',
    },
})

const { t } = useI18n()
const { isModernUi } = useUiPreferences()

const trackMeta = {
    mining: { icon: 'construction', labelKey: 'thuliumGrowth.tracks.mining' },
    combat: { icon: 'swords', labelKey: 'thuliumGrowth.tracks.combat' },
    diet: { icon: 'restaurant', labelKey: 'thuliumGrowth.tracks.diet' },
    travel: { icon: 'explore', labelKey: 'thuliumGrowth.tracks.travel' },
}

const countdownText = computed(() => {
    const info = formatSeasonCountdown(props.profile?.seasonEndMs)
    if (info.unit === 'days') return t('thuliumGrowth.countdownDays', { count: info.value })
    if (info.unit === 'hours') return t('thuliumGrowth.countdownHours', { count: info.value })
    return t('thuliumGrowth.countdownSoon')
})

const trackCards = computed(() =>
    GROWTH_TRACK_IDS.map((id) => {
        const data = props.profile?.tracks?.[id] || {
            seasonXp: 0,
            level: 0,
            levelStartXp: 0,
            nextLevelXp: 155,
            inheritedXp: 0,
            legacyPoints: 0,
            legacyLevel: 0,
        }
        return {
            id,
            icon: trackMeta[id].icon,
            label: t(trackMeta[id].labelKey),
            data,
            percent: trackProgressPercent(data),
            isMax: data.nextLevelXp <= data.levelStartXp,
        }
    })
)
</script>

<template>
	<section class="panel thulium-growth-card" aria-labelledby="thulium-growth-heading">
		<header class="panel-header">
			<div>
				<h2 id="thulium-growth-heading" class="panel-title">{{ t('thuliumGrowth.title') }}</h2>
				<p class="panel-sub">{{ t('thuliumGrowth.inheritRule') }}</p>
			</div>
			<div v-if="profile?.seasonId" class="growth-season-pills">
				<span class="pill">{{ t('thuliumGrowth.seasonLabel', { season: profile.seasonId }) }}</span>
				<span class="pill pill-tonal">{{ countdownText }}</span>
			</div>
		</header>

		<UiStatePanel v-if="loading" state="loading" compact :message="t('thuliumGrowth.loading')" />
		<UiStatePanel v-else-if="error" state="error" compact :message="error" />
		<UiStatePanel v-else-if="!profile" state="empty" compact :message="t('thuliumGrowth.empty')" />

		<template v-else>
			<div class="growth-tracks-grid">
				<article v-for="track in trackCards" :key="track.id" class="growth-track-item">
					<div class="growth-track-head">
						<span class="growth-track-name">
							<span v-if="isModernUi" class="material-symbols-rounded growth-track-icon" aria-hidden="true">{{ track.icon }}</span>
							<span>{{ track.label }}</span>
						</span>
						<div class="growth-track-badges">
							<span class="growth-level-chip">{{ t('thuliumGrowth.levelShort', { level: track.data.level }) }}</span>
							<span v-if="track.data.legacyLevel > 0" class="growth-legacy-chip">
								{{ t('thuliumGrowth.legacyShort', { level: track.data.legacyLevel }) }}
							</span>
						</div>
					</div>

					<md-linear-progress
						v-if="isModernUi"
						:value.prop="track.percent / 100"
						:aria-label="track.label"
					/>
					<div v-else class="growth-progress-track" role="progressbar" :aria-valuenow="track.percent" aria-valuemin="0" aria-valuemax="100">
						<div class="growth-progress-fill" :style="{ width: `${track.percent}%` }" />
					</div>

					<div class="growth-track-meta">
						<span class="growth-xp-text">
							{{ track.isMax ? t('thuliumGrowth.xpMax', { xp: track.data.seasonXp }) : `${track.data.seasonXp} / ${track.data.nextLevelXp} XP` }}
						</span>
						<span v-if="track.data.inheritedXp > 0" class="growth-inherited-text">
							{{ t('thuliumGrowth.inheritedXp', { xp: track.data.inheritedXp }) }}
						</span>
					</div>
				</article>
			</div>

			<footer class="growth-summary-bar">
				<span>{{ t('thuliumGrowth.foodsCount', { season: profile.uniqueFoodsSeason, total: profile.totalUniqueFoods }) }}</span>
				<span>{{ t('thuliumGrowth.biomesCount', { season: profile.uniqueBiomesSeason, total: profile.totalUniqueBiomes }) }}</span>
				<span>{{ t('thuliumGrowth.seasonsCount', { count: profile.seasonsParticipated }) }}</span>
			</footer>
		</template>
	</section>
</template>

<style scoped>
.growth-season-pills {
	display: flex;
	flex-wrap: wrap;
	gap: 0.45rem;
}

.pill-tonal {
	background: color-mix(in srgb, var(--primary-color, #0b57d0) 14%, transparent);
	color: var(--primary-color, #0b57d0);
}

.growth-tracks-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.85rem;
}

.growth-track-item {
	display: grid;
	gap: 0.55rem;
	padding: 0.9rem 1rem;
	border: 1px solid color-mix(in srgb, var(--text-main) 14%, transparent);
	background: var(--background);
}

.growth-track-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
}

.growth-track-name {
	display: inline-flex;
	align-items: center;
	gap: 0.45rem;
	font-weight: 700;
	color: var(--title-color);
}

.growth-track-icon {
	font-size: 1.1rem;
	color: var(--primary-color, #0b57d0);
}

.growth-track-badges {
	display: flex;
	align-items: center;
	gap: 0.35rem;
}

.growth-level-chip,
.growth-legacy-chip {
	padding: 0.14rem 0.5rem;
	font: 700 0.76rem var(--font-mono, monospace);
	font-variant-numeric: tabular-nums;
}

.growth-level-chip {
	background: color-mix(in srgb, var(--primary-color, #0b57d0) 14%, transparent);
	color: var(--primary-color, #0b57d0);
}

.growth-legacy-chip {
	background: color-mix(in srgb, var(--text-main) 10%, transparent);
	color: var(--text-secondary);
}

.growth-progress-track {
	height: 6px;
	background: color-mix(in srgb, var(--text-main) 14%, transparent);
	overflow: hidden;
}

.growth-progress-fill {
	height: 100%;
	background: var(--primary-color, #0b57d0);
}

.growth-track-meta {
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	gap: 0.35rem 0.75rem;
	font-size: 0.8rem;
	color: var(--text-secondary);
	font-variant-numeric: tabular-nums;
}

.growth-inherited-text {
	color: var(--primary-color, #0b57d0);
}

.growth-summary-bar {
	display: flex;
	flex-wrap: wrap;
	gap: 0.5rem 1.25rem;
	padding-top: 0.35rem;
	font-size: 0.82rem;
	color: var(--text-secondary);
	font-variant-numeric: tabular-nums;
}

@media (max-width: 720px) {
	.growth-tracks-grid {
		grid-template-columns: 1fr;
	}
}

:global(:root[data-ui="modern"] .thulium-growth-card .growth-track-item) {
	border: 1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent);
	border-radius: var(--md-sys-shape-corner-large);
	background: var(--md-sys-color-surface-container-high);
}

:global(:root[data-ui="modern"] .thulium-growth-card .growth-level-chip) {
	border-radius: var(--md-sys-shape-corner-full);
	background: var(--md-sys-color-primary-container);
	color: var(--md-sys-color-on-primary-container);
}

:global(:root[data-ui="modern"] .thulium-growth-card .growth-legacy-chip) {
	border-radius: var(--md-sys-shape-corner-full);
	background: var(--md-sys-color-secondary-container);
	color: var(--md-sys-color-on-secondary-container);
}
</style>
