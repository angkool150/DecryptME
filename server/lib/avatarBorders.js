// server/lib/avatarBorders.js
// Single server-side source of truth for challenge-completion Avatar Borders.
// Counts ONLY unique, successfully solved active challenges (challenges.is_active = TRUE).

import pool from '../db.js'
import { computeBorderProgress } from '../../src/lib/avatarBorders.js'

export { computeBorderProgress }

export async function getTotalActiveChallenges() {
    const [[row]] = await pool.query(
        'SELECT COUNT(*)::int AS total FROM challenges WHERE is_active = TRUE'
    )
    return Number(row?.total || 0)
}

export async function getUserBorderProgress(userId) {
    if (!userId) return computeBorderProgress(0, 0)

    const [[row]] = await pool.query(
        `SELECT
            (SELECT COUNT(*)::int FROM challenges WHERE is_active = TRUE) AS total_challenges,
            COUNT(DISTINCT s.challenge_id)::int AS solved_active_count
         FROM solves s
         JOIN challenges c ON c.id = s.challenge_id AND c.is_active = TRUE
         WHERE s.user_id = ?`,
        [userId]
    )

    return computeBorderProgress(row?.solved_active_count || 0, row?.total_challenges || 0)
}

export async function syncUserBorderUnlocks(userId, existingProgress = null) {
    if (!userId) return { newlyUnlocked: [], progress: computeBorderProgress(0, 0) }

    const progress = existingProgress || (await getUserBorderProgress(userId))
    if (!progress.unlockedTiers.length) {
        return { newlyUnlocked: [], progress }
    }

    const newlyUnlocked = []
    for (const tier of progress.unlockedTiers) {
        const [result] = await pool.query(
            `INSERT INTO user_border_unlocks (user_id, border_tier, completion_pct, unlocked_at, notified_at)
             VALUES (?, ?, ?, NOW(), NULL)
             ON CONFLICT (user_id, border_tier) DO NOTHING`,
            [userId, tier, progress.completionPct]
        )
        if (result.affectedRows > 0) {
            newlyUnlocked.push({
                tier,
                completionPct: progress.completionPct,
                solvedCount: progress.solvedCount,
                totalChallenges: progress.totalChallenges,
            })
        }
    }

    return { newlyUnlocked, progress }
}

export async function attachAvatarBorders(rows) {
    if (!Array.isArray(rows) || !rows.length) return rows

    const ids = [
        ...new Set(
            rows
                .map((r) => Number(r?.user_id ?? r?.id))
                .filter((n) => Number.isFinite(n) && n > 0)
        ),
    ]
    if (!ids.length) return rows

    const totalChallenges = await getTotalActiveChallenges()
    const [solveRows] = await pool.query(
        `SELECT s.user_id, COUNT(DISTINCT s.challenge_id)::int AS solved_active_count
         FROM solves s
         JOIN challenges c ON c.id = s.challenge_id AND c.is_active = TRUE
         WHERE s.user_id = ANY(?)
         GROUP BY s.user_id`,
        [ids]
    )

    const solvedByUser = new Map()
    for (const row of solveRows) {
        solvedByUser.set(Number(row.user_id), Number(row.solved_active_count || 0))
    }

    for (const row of rows) {
        const uid = Number(row?.user_id ?? row?.id)
        const progress = computeBorderProgress(solvedByUser.get(uid) || 0, totalChallenges)
        row.avatar_border = progress.border
        row.completion_pct = progress.completionPct
        row.active_solved_count = progress.solvedCount
        row.total_challenges = progress.totalChallenges
    }

    return rows
}
