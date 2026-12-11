// Shared completion-based Avatar Border progression metadata & calculation.
// Independent of leaderboard ranking: borders are earned solely through unique
// active challenge completion percentage (45% Recruit, 75% Operative, 100% Elite).

export const AVATAR_BORDERS = {
    recruit: {
        tier: 'recruit',
        src: '/avatar-borders/recruit.webp',
        label: 'Recruit',
        title: 'Recruit Avatar Border',
        milestonePct: 45,
        hole: { left: 16.4, top: 17.2, size: 67 },
        accent: '#22d3ee',
        glow: 'rgba(34, 211, 238, 0.45)',
    },
    operative: {
        tier: 'operative',
        src: '/avatar-borders/operative.webp',
        label: 'Operative',
        title: 'Operative Avatar Border',
        milestonePct: 75,
        hole: { left: 17.4, top: 19, size: 65.2 },
        accent: '#a855f7',
        glow: 'rgba(168, 85, 247, 0.5)',
    },
    elite: {
        tier: 'elite',
        src: '/avatar-borders/elite.webp',
        label: 'Elite',
        title: 'Elite Avatar Border',
        milestonePct: 100,
        hole: { left: 22, top: 21.4, size: 55.8 },
        accent: '#67e8f9',
        glow: 'rgba(103, 232, 249, 0.55)',
    },
}

export const BORDER_TIER_ORDER = ['recruit', 'operative', 'elite']

export function normalizeBorderTier(tier) {
    if (!tier || typeof tier !== 'string') return null
    const key = tier.toLowerCase().trim()
    return AVATAR_BORDERS[key] ? key : null
}

export function borderMeta(tier) {
    const key = normalizeBorderTier(tier)
    return key ? AVATAR_BORDERS[key] : null
}

export function computeBorderProgress(solvedCount, totalChallenges) {
    const total = Math.max(0, Number(totalChallenges) || 0)
    const rawSolved = Math.max(0, Number(solvedCount) || 0)

    if (total <= 0) {
        return {
            solvedCount: 0,
            totalChallenges: 0,
            completionPct: 0,
            border: null,
            unlockedTiers: [],
            thresholds: { recruit: 0, operative: 0, elite: 0 },
        }
    }

    const solved = Math.min(rawSolved, total)
    const recruitThreshold = Math.ceil(total * 0.45)
    const operativeThreshold = Math.ceil(total * 0.75)
    const eliteThreshold = total
    const completionPct = Number(((solved / total) * 100).toFixed(2))

    const unlockedTiers = []
    if (solved >= recruitThreshold) unlockedTiers.push('recruit')
    if (solved >= operativeThreshold) unlockedTiers.push('operative')
    if (solved >= eliteThreshold) unlockedTiers.push('elite')

    const border = unlockedTiers[unlockedTiers.length - 1] || null

    return {
        solvedCount: solved,
        totalChallenges: total,
        completionPct,
        border,
        unlockedTiers,
        thresholds: {
            recruit: recruitThreshold,
            operative: operativeThreshold,
            elite: eliteThreshold,
        },
    }
}
