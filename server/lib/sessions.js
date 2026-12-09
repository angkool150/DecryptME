// server/lib/sessions.js
// Verifies Supabase Auth JWT access tokens and resolves the linked public.users
// row for RBAC (role, is_active). No custom user_sessions table is required.

import crypto from 'crypto'
import pool from '../db.js'
import { getSupabaseUserFromAccessToken, signOutSupabaseAccessToken } from './supabase-admin.js'

const JWT_VERIFY_CACHE_TTL_MS = 15_000
const TOUCH_INTERVAL_MINUTES = 5

// Short-lived cache of verified JWT -> Supabase Auth identity so parallel page
// requests don't repeat HTTPS auth.getUser() calls within the same few seconds.
// Evicted immediately on logout/revocation, while public.users (role, is_active)
// is still queried on every request for instant RBAC enforcement.
const verifiedJwtCache = new Map()

function hashToken(token) {
    return crypto.createHash('sha256').update(String(token)).digest('hex')
}

function isJwtFormat(token) {
    return typeof token === 'string' && token.split('.').length === 3
}

function getJwtExpMs(token) {
    try {
        const payloadJson = Buffer.from(token.split('.')[1], 'base64url').toString('utf8')
        const payload = JSON.parse(payloadJson)
        return typeof payload?.exp === 'number' ? payload.exp * 1000 : null
    } catch {
        return null
    }
}

async function verifySupabaseJwt(token) {
    if (!isJwtFormat(token)) return null

    const now = Date.now()
    const expMs = getJwtExpMs(token)
    if (expMs !== null && expMs <= now) return null

    const key = hashToken(token)
    const cached = verifiedJwtCache.get(key)
    if (cached && cached.expiresAt > now) {
        return cached.sbUser
    }

    const { user: sbUser, error } = await getSupabaseUserFromAccessToken(token)
    if (error || !sbUser?.id) {
        verifiedJwtCache.delete(key)
        return null
    }

    const cacheUntil = expMs ? Math.min(expMs, now + JWT_VERIFY_CACHE_TTL_MS) : now + JWT_VERIFY_CACHE_TTL_MS
    if (verifiedJwtCache.size > 500) {
        for (const [k, v] of verifiedJwtCache) {
            if (v.expiresAt <= now) verifiedJwtCache.delete(k)
        }
    }
    verifiedJwtCache.set(key, { sbUser, expiresAt: cacheUntil })
    return sbUser
}

export async function getActiveSession(token) {
    const sbUser = await verifySupabaseJwt(token)
    if (!sbUser) return null

    const email = sbUser.email ? String(sbUser.email).toLowerCase() : null
    const [rows] = await pool.query(
        `SELECT id, auth_user_id, username, email, role, is_active
         FROM users
         WHERE auth_user_id = ?
            OR (?::text IS NOT NULL AND lower(email) = lower(?))
         ORDER BY (auth_user_id = ?) DESC
         LIMIT 1`,
        [sbUser.id, email, email, sbUser.id]
    )

    const user = rows[0]
    if (!user) return null

    if (!user.auth_user_id && sbUser.id) {
        pool.query('UPDATE users SET auth_user_id = COALESCE(auth_user_id, ?) WHERE id = ?', [
            sbUser.id,
            user.id,
        ]).catch(() => {})
    }

    return {
        session_id: sbUser.id,
        user_id: user.id,
        auth_user_id: sbUser.id,
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        is_active: user.is_active,
    }
}

export async function touchSession(userId) {
    if (!userId) return
    await pool.query(
        `UPDATE users
         SET last_seen_at = NOW()
         WHERE id = ?
           AND (last_seen_at IS NULL OR last_seen_at < NOW() - (? * INTERVAL '1 minute'))`,
        [userId, TOUCH_INTERVAL_MINUTES]
    )
}

export async function revokeSessionByToken(token) {
    if (!token) return false
    verifiedJwtCache.delete(hashToken(token))
    return signOutSupabaseAccessToken(token, 'local')
}

export async function revokeAllUserSessions(_userId, accessToken = null) {
    verifiedJwtCache.clear()
    if (accessToken) {
        await signOutSupabaseAccessToken(accessToken, 'global')
    }
}
