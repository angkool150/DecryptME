// server/lib/achievements.js
// Awards supported achievements based on the user's current stats.
// Safe to call repeatedly (user_achievements has a PK on user_id+achievement_id).

import pool from '../db.js'

const CRYPTO_GOD_SLUGS = [
    'triple-broadcast',
    'same-modulus-two-doors',
    'fast-and-fragile',
    'the-onion',
]

const ACHIEVEMENT_RULES = {
    FF: ({ totalSolves }) => totalSolves >= 1,
    CR: ({ cryptoSolves }) => cryptoSolves >= 5,
    FO: ({ forensicsSolves }) => forensicsSolves >= 3,
    T100: ({ rank }) => Number.isFinite(rank) && rank <= 100,
    CGOD: ({ cryptoGodSolved }) => cryptoGodSolved >= CRYPTO_GOD_SLUGS.length,
}

async function getUserAchievementStats(userId) {
    const [[counts]] = await pool.query(
        `SELECT
            COUNT(*)::int AS total_solves,
            COUNT(*) FILTER (WHERE cat.name = 'Cryptography')::int AS crypto_solves,
            COUNT(*) FILTER (WHERE cat.name = 'Forensics')::int AS forensics_solves,
            COUNT(*) FILTER (WHERE c.slug = ANY(?))::int AS crypto_god_solved
         FROM solves s
         JOIN challenges c ON c.id = s.challenge_id
         JOIN categories cat ON cat.id = c.category_id
         WHERE s.user_id = ?`,
        [CRYPTO_GOD_SLUGS, userId]
    )

    // Rank across all active users (same ordering used elsewhere).
    const [[rankRow]] = await pool.query(
        `SELECT rank_position
         FROM (
            SELECT id,
                   RANK() OVER (ORDER BY total_points DESC, solved_count DESC, username ASC) AS rank_position
            FROM users
            WHERE is_active = TRUE
         ) ranked
         WHERE id = ?`,
        [userId]
    )

    return {
        totalSolves: Number(counts?.total_solves || 0),
        cryptoSolves: Number(counts?.crypto_solves || 0),
        forensicsSolves: Number(counts?.forensics_solves || 0),
        cryptoGodSolved: Number(counts?.crypto_god_solved || 0),
        rank: rankRow?.rank_position == null ? null : Number(rankRow.rank_position),
    }
}

export async function syncUserAchievements(userId) {
    if (!userId) return { awarded: [] }

    const stats = await getUserAchievementStats(userId)
    const [achievements] = await pool.query(
        `SELECT id, code
         FROM achievements
         WHERE is_active = TRUE
           AND code = ANY(?)`,
        [Object.keys(ACHIEVEMENT_RULES)]
    )

    const earned = achievements.filter((a) => ACHIEVEMENT_RULES[a.code]?.(stats))
    if (earned.length === 0) return { awarded: [], stats }

    const awarded = []
    for (const achievement of earned) {
        const [result] = await pool.query(
            `INSERT INTO user_achievements (user_id, achievement_id, unlocked_at)
             VALUES (?, ?, NOW())
             ON CONFLICT (user_id, achievement_id) DO NOTHING`,
            [userId, achievement.id]
        )
        if (result.affectedRows > 0) awarded.push(achievement.code)
    }

    return { awarded, stats }
}
