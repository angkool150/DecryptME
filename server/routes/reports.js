// server/routes/reports.js
// Authenticated problem reports: submit a report and view your own reports.

import { Router } from 'express'
import { serverError } from '../lib/errors.js'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
const CATEGORIES = new Set(['bug', 'content', 'account', 'performance', 'other'])

function cleanText(value, max = 5000) {
    return String(value ?? '').trim().slice(0, max)
}

// POST /api/reports — submit a new problem report.
router.post('/', requireAuth, async (req, res) => {
    const category = cleanText(req.body?.category, 40).toLowerCase() || 'other'
    const subject = cleanText(req.body?.subject, 160)
    const description = cleanText(req.body?.description, 5000)
    const pageUrl = cleanText(req.body?.page_url, 2048) || null

    if (!CATEGORIES.has(category)) {
        return res.status(400).json({ error: 'Invalid report category.' })
    }
    if (!subject || !description) {
        return res.status(400).json({ error: 'Subject and description are required.' })
    }

    try {
        const [result] = await pool.query(
            `INSERT INTO reports (user_id, category, subject, description, page_url)
             VALUES (?, ?, ?, ?, ?)
             RETURNING id`,
            [req.user.userId ?? req.user.id, category, subject, description, pageUrl]
        )
        return res.status(201).json({ id: result.insertId })
    } catch (err) {
        return serverError(res, err, '[reports/create]', 'Could not submit your report.')
    }
})

// GET /api/reports/mine — recent reports submitted by the signed-in user.
router.get('/mine', requireAuth, async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT id, category, subject, description, page_url, status, priority,
                    admin_note, created_at, updated_at, resolved_at
             FROM reports
             WHERE user_id = ?
             ORDER BY created_at DESC
             LIMIT 50`,
            [req.user.userId ?? req.user.id]
        )
        return res.json({ reports: rows })
    } catch (err) {
        return serverError(res, err, '[reports/mine]')
    }
})

export default router
