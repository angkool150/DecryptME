// server/lib/sessions.js
// Opaque, database-backed session tokens for authenticated users.
// The raw token is returned to the client once; only a SHA-256 hash is stored.

import crypto from 'crypto'
import pool from '../db.js'
import { hashIp } from './audit.js'

const SESSION_TTL_DAYS = Math.max(1, Number(process.env.SESSION_TTL_DAYS || 1))
const TOUCH_INTERVAL_MINUTES = 5

export function hashSessionToken(token) {
    return crypto.createHash('sha256').update(String(token)).digest('hex')
}

export function createSessionToken() {
    return crypto.randomBytes(32).toString('base64url')
}

function cleanUserAgent(value) {
    const ua = String(value || '').trim()
    return ua ? ua.slice(0, 255) : null
}

export async function createSession({ userId, req }) {
    const token = createSessionToken()
    const tokenHash = hashSessionToken(token)
    const ipHash = hashIp(req?.ip || req?.socket?.remoteAddress || '')
    const userAgent = cleanUserAgent(req?.get?.('user-agent'))

    const [rows] = await pool.query(
        `INSERT INTO user_sessions (user_id, token_hash, expires_at, ip_hash, user_agent)
         VALUES (?, ?, NOW() + (? * INTERVAL '1 day'), ?, ?)
         RETURNING id, expires_at`,
        [userId, tokenHash, SESSION_TTL_DAYS, ipHash, userAgent]
    )

    return {
        token,
        sessionId: rows[0]?.id ?? null,
        expiresAt: rows[0]?.expires_at ?? null,
    }
}

export async function getActiveSession(token) {
    const tokenHash = hashSessionToken(token)
    const [rows] = await pool.query(
        `SELECT
            s.id AS session_id,
            s.user_id,
            s.expires_at,
            s.last_used_at,
            u.id,
            u.username,
            u.email,
            u.role,
            u.is_active
         FROM user_sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?
           AND s.revoked_at IS NULL
           AND s.expires_at > NOW()
         LIMIT 1`,
        [tokenHash]
    )

    return rows[0] || null
}

export async function touchSession(sessionId) {
    if (!sessionId) return
    await pool.query(
        `UPDATE user_sessions
         SET last_used_at = NOW()
         WHERE id = ?
           AND revoked_at IS NULL
           AND last_used_at < NOW() - (? * INTERVAL '1 minute')`,
        [sessionId, TOUCH_INTERVAL_MINUTES]
    )
}

export async function revokeSessionByToken(token) {
    const tokenHash = hashSessionToken(token)
    const [result] = await pool.query(
        `UPDATE user_sessions
         SET revoked_at = NOW()
         WHERE token_hash = ?
           AND revoked_at IS NULL`,
        [tokenHash]
    )
    return result.affectedRows > 0
}

export async function revokeAllUserSessions(userId) {
    await pool.query(
        `UPDATE user_sessions
         SET revoked_at = NOW()
         WHERE user_id = ?
           AND revoked_at IS NULL`,
        [userId]
    )
}
