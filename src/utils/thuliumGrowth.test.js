import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
    formatSeasonCountdown,
    GROWTH_TRACK_IDS,
    normalizeGrowthProfile,
    trackProgressPercent,
} from '../services/thuliumGrowth.ts'

describe('thuliumGrowth helpers', () => {
    it('computes bounded track progress percentages', () => {
        assert.equal(trackProgressPercent({ seasonXp: 4700, levelStartXp: 4700, nextLevelXp: 5555 }), 0)
        assert.equal(trackProgressPercent({ seasonXp: 5128, levelStartXp: 4700, nextLevelXp: 5555 }), 50)
        assert.equal(trackProgressPercent({ seasonXp: 35100, levelStartXp: 35100, nextLevelXp: 35100 }), 100)
        assert.equal(trackProgressPercent(null), 0)
    })

    it('formats 4-month season countdown buckets accurately', () => {
        const now = 1_700_000_000_000
        assert.deepEqual(formatSeasonCountdown(now + 5 * 86_400_000, now), { unit: 'days', value: 5 })
        assert.deepEqual(formatSeasonCountdown(now + 6 * 3_600_000, now), { unit: 'hours', value: 6 })
        assert.deepEqual(formatSeasonCountdown(now + 60_000, now), { unit: 'soon', value: 0 })
    })

    it('normalizes missing or partial profile payloads safely', () => {
        const normalized = normalizeGrowthProfile({
            exists: true,
            username: 'Alice',
            seasonId: '2026-S3',
            tracks: {
                mining: { seasonXp: 4920, level: 10, levelStartXp: 4700, nextLevelXp: 5555, inheritedXp: 920, legacyPoints: 3400, legacyLevel: 1 },
            },
        })
        assert.equal(normalized.exists, true)
        assert.equal(normalized.username, 'Alice')
        assert.equal(normalized.seasonId, '2026-S3')
        for (const id of GROWTH_TRACK_IDS) {
            assert.ok(normalized.tracks[id])
        }
        assert.equal(normalized.tracks.mining.level, 10)
        assert.equal(normalized.tracks.combat.level, 0)
    })
})
