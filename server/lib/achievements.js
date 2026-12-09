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

const FORENSICS_MANIAC_SLUGS = [
    'dont-tell-kuromi',
    'silent-message',
    'hidden-plane',
    'the-leaked-key',
]

const ACHIEVEMENT_RULES = {
    FF: ({ totalSolves }) => totalSolves >= 1,
    CR: ({ cryptoSolves }) => cryptoSolves >= 5,
    FO: ({ forensicsSolves }) => forensicsSolves >= 3,
    T100: ({ rank }) => Number.isFinite(rank) && rank <= 100,
    CGOD: ({ cryptoGodSolved }) => cryptoGodSolved >= CRYPTO_GOD_SLUGS.length,
    H4G: ({ solvedSlugs }) => solvedSlugs.has('dont-tell-kuromi'),
    FM: ({ forensicsManiacSolved }) => forensicsManiacSolved >= FORENSICS_MANIAC_SLUGS.length,
    ORB1T: ({ solvedActiveCount, activeChallengeCount }) =>
        activeChallengeCount > 0 && solvedActiveCount >= activeChallengeCount,
}

async function getUserAchievementStats(userId) {
    const [[counts]] = await pool.query(
        `SELECT
            COUNT(*)::int AS total_solves,
            COUNT(*) FILTER (WHERE cat.name = 'Cryptography')::int AS crypto_solves,
            COUNT(*) FILTER (WHERE cat.name = 'Forensics')::int AS forensics_solves,
            COUNT(*) FILTER (WHERE c.slug = ANY(?))::int AS crypto_god_solved,
            COUNT(*) FILTER (WHERE c.slug = ANY(?))::int AS forensics_maniac_solved
         FROM solves s
         JOIN challenges c ON c.id = s.challenge_id
         JOIN categories cat ON cat.id = c.category_id
         WHERE s.user_id = ?`,
        [CRYPTO_GOD_SLUGS, FORENSICS_MANIAC_SLUGS, userId]
    )

    const [[allProgress]] = await pool.query(
        `SELECT
            (SELECT COUNT(*)::int FROM challenges WHERE is_active = TRUE) AS active_challenge_count,
            COUNT(DISTINCT s.challenge_id)::int AS solved_active_count
         FROM solves s
         JOIN challenges c ON c.id = s.challenge_id AND c.is_active = TRUE
         WHERE s.user_id = ?`,
        [userId]
    )

    const [solvedRows] = await pool.query(
        `SELECT c.slug
         FROM solves s
         JOIN challenges c ON c.id = s.challenge_id
         WHERE s.user_id = ?`,
        [userId]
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
        forensicsManiacSolved: Number(counts?.forensics_maniac_solved || 0),
        solvedSlugs: new Set(solvedRows.map((r) => r.slug)),
        activeChallengeCount: Number(allProgress?.active_challenge_count || 0),
        solvedActiveCount: Number(allProgress?.solved_active_count || 0),
        rank: rankRow?.rank_position == null ? null : Number(rankRow.rank_position),
    }
}

export async function syncUserAchievements(userId) {
    if (!userId) return { awarded: [] }

    const stats = await getUserAchievementStats(userId)
    const [achievements] = await pool.query(
        `SELECT id, code, name, points_bonus
         FROM achievements
         WHERE is_active = TRUE
           AND code = ANY(?)`,
        [Object.keys(ACHIEVEMENT_RULES)]
    )

    const earned = achievements.filter((a) => ACHIEVEMENT_RULES[a.code]?.(stats))
    if (earned.length === 0) return { awarded: [], stats }

    const awarded = []
    const conn = await pool.getConnection()
    try {
        await conn.beginTransaction()
        for (const achievement of earned) {
            const [result] = await conn.query(
                `INSERT INTO user_achievements (user_id, achievement_id, unlocked_at)
                 VALUES (?, ?, NOW())
                 ON CONFLICT (user_id, achievement_id) DO NOTHING`,
                [userId, achievement.id]
            )

            if (result.affectedRows > 0) {
                awarded.push(achievement.code)

                const bonus = Number(achievement.points_bonus || 0)
                if (bonus > 0) {
                    await conn.query(
                        `INSERT INTO point_transactions (user_id, amount, source_type, description)
                         VALUES (?, ?, 'achievement', ?)`,
                        [userId, bonus, `Achievement unlocked: ${achievement.name} (${achievement.code})`]
                    )
                    await conn.query(
                        'UPDATE users SET total_points = total_points + ? WHERE id = ?',
                        [bonus, userId]
                    )
                }
            }
        }
        await conn.commit()
    } catch (err) {
        await conn.rollback().catch(() => {})
        throw err
    } finally {
        conn.release()
    }

    return { awarded, stats }
}
