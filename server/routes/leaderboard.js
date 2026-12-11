// server/routes/leaderboard.js
// GET /api/leaderboard — top N players + logged-in user's rank
// Uses SQL RANK() on (total_points DESC, solved_count DESC) so tied operators
// receive identical rankings; username is only used for outer display ordering.

import { Router } from 'express'
import { serverError } from '../lib/errors.js'
import { withSignedUrls } from '../lib/storage.js'
import { getActiveSession } from '../lib/sessions.js'
import { attachAvatarBorders } from '../lib/avatarBorders.js'
import pool from '../db.js'

const router = Router()

const PUBLIC_SELECT = `SELECT rank_position, user_id, username, avatar_url,
            points, solved_challenges
     FROM v_leaderboard`

const ADMIN_SELECT = `SELECT
            rank_position::int AS rank_position,
            id AS user_id, username, avatar_url,
            total_points AS points, solved_count AS solved_challenges,
            role
     FROM (
            SELECT id, username, avatar_url, total_points, solved_count, role,
                   RANK() OVER (ORDER BY total_points DESC, solved_count DESC) AS rank_position
            FROM users
            WHERE is_active = TRUE
     ) ranked`

async function getRequestAuth(req) {
    const header = req.headers.authorization
    if (!header?.startsWith('Bearer ')) return { isAdmin: false, userId: null }

    const token = header.slice(7).trim()
    if (!token) return { isAdmin: false, userId: null }

    const session = await getActiveSession(token)
    if (!session || !session.is_active) return { isAdmin: false, userId: null }

    return {
        isAdmin: session.role === 'admin',
        userId: session.id ?? session.user_id ?? null,
    }
}

async function attachBadges(rows) {
    const ids = [...new Set((rows || []).map((r) => Number(r?.user_id)).filter((n) => Number.isFinite(n) && n > 0))]
    if (!ids.length) return rows

    const [badgeRows] = await pool.query(
        `SELECT ua.user_id, a.code, a.name
         FROM user_achievements ua
         JOIN achievements a ON a.id = ua.achievement_id
         WHERE ua.user_id = ANY(?) AND a.is_active = TRUE
         ORDER BY a.id ASC`,
        [ids]
    )

    const byUser = new Map()
    for (const row of badgeRows) {
        const key = Number(row.user_id)
        if (!byUser.has(key)) byUser.set(key, [])
        byUser.get(key).push({ code: row.code, name: row.name })
    }

    for (const row of rows) {
        row.badges = byUser.get(Number(row.user_id)) || []
    }
    return rows
}

router.get('/', async (req, res) => {
    try {
        const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100)
        const { isAdmin, userId } = await getRequestAuth(req)
        const select = isAdmin ? ADMIN_SELECT : PUBLIC_SELECT

        const [rows] = await pool.query(
            `SELECT * FROM (${select}) lb ORDER BY rank_position ASC, username ASC LIMIT ?`,
            [limit]
        )

        await withSignedUrls(rows, 'avatar_url')
        await attachBadges(rows)
        await attachAvatarBorders(rows)

        let myRank = null
        if (userId) {
            const [meRow] = await pool.query(
                `SELECT * FROM (${select}) me WHERE user_id = ?`,
                [userId]
            )
            if (meRow.length) {
                await withSignedUrls(meRow, 'avatar_url')
                await attachBadges(meRow)
                await attachAvatarBorders(meRow)
                myRank = meRow[0]
            }
        }

        return res.json({ leaderboard: rows, me: myRank, my_rank: myRank })
    } catch (err) {
        return serverError(res, err, '[leaderboard]', 'Server error')
    }
})

export default router
