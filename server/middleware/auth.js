// server/middleware/auth.js
// Protects routes — attach to any endpoint that requires login.
// Authentication uses an opaque, database-backed session token sent as a Bearer token.

import { serverError } from '../lib/errors.js'
import { getActiveSession, touchSession } from '../lib/sessions.js'

function readBearer(req) {
    const header = req.headers.authorization
    if (!header?.startsWith('Bearer ')) return null
    const token = header.slice(7).trim()
    return token || null
}

export async function requireAuth(req, res, next) {
    const token = readBearer(req)
    if (!token) {
        return res.status(401).json({ error: 'Not authenticated.' })
    }

    try {
        const session = await getActiveSession(token)
        if (!session) {
            return res.status(401).json({ error: 'Session invalid or expired.' })
        }

        if (!session.is_active) {
            return res.status(401).json({ error: 'Account is not active.' })
        }

        const account = session.role === 'admin' ? 'admin' : 'user'
        req.user = {
            account,
            id: session.id,
            userId: session.id,
            username: session.username,
            role: session.role || 'user',
        }
        req.auth = { sessionId: session.session_id, token }

        if (account === 'admin') {
            req.admin = { id: session.id, username: session.username, role: 'admin', is_active: true }
        }

        // Best-effort activity touch; throttled in SQL to avoid a write on every request.
        touchSession(session.session_id).catch(() => {})

        return next()
    } catch (err) {
        return serverError(res, err, '[requireAuth]')
    }
}
