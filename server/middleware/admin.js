// server/middleware/admin.js
// Verifies the request has an active admin session.

import { serverError } from '../lib/errors.js'
import { getActiveSession, touchSession } from '../lib/sessions.js'

function readBearer(req) {
    const header = req.headers.authorization
    if (!header?.startsWith('Bearer ')) return null
    const token = header.slice(7).trim()
    return token || null
}

export async function requireAdmin(req, res, next) {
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
        if (session.role !== 'admin') {
            return res.status(403).json({ error: 'Administrator access required.' })
        }

        req.user = {
            account: 'admin',
            id: session.id,
            userId: session.id,
            username: session.username,
            role: 'admin',
        }
        req.admin = { id: session.id, username: session.username, role: 'admin', is_active: true }
        req.auth = { sessionId: session.session_id, token }

        touchSession(session.session_id).catch(() => {})

        return next()
    } catch (err) {
        return serverError(res, err, '[requireAdmin]')
    }
}
