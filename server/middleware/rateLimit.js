// server/middleware/rateLimit.js
// In-memory rate limiters keyed by IP (+ optional identifier).
// For a single Node process this is sufficient. If the platform is
// deployed behind multiple processes, replace the store with Redis.

const WINDOW_MS = Number(process.env.AUTH_RATE_WINDOW_MS) || 15 * 60 * 1000
const MAX_ATTEMPTS = Number(process.env.AUTH_RATE_MAX) || 10

// Flag submissions: 5 attempts, then a 60 second cooldown. Applies to every
// authenticated account (admins included) because the limiter runs after
// requireAuth and keys on the user id.
const FLAG_WINDOW_MS = Number(process.env.FLAG_RATE_WINDOW_MS) || 60 * 1000
const FLAG_MAX_ATTEMPTS = Number(process.env.FLAG_RATE_MAX) || 5

const attempts = new Map()
const flagAttempts = new Map()

function limiterKey(req, identifier = '') {
    const value = String(identifier || req.body?.username || req.body?.email || '').trim().toLowerCase().slice(0, 254)
    return `${req.ip || 'unknown'}|${value}`
}

function consume(req, res, identifier) {
    const now = Date.now()
    const key = limiterKey(req, identifier)
    const current = attempts.get(key)

    if (!current || current.resetAt <= now) {
        attempts.set(key, { count: 1, resetAt: now + WINDOW_MS })
        return true
    }

    if (current.count >= MAX_ATTEMPTS) {
        const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000))
        res.set('Retry-After', String(retryAfter))
        res.status(429).json({
            error: `Too many attempts. Try again in ${retryAfter} seconds.`,
            retryAfter,
        })
        return false
    }

    current.count += 1
    return true
}

export function loginRateLimiter(req, res, next) {
    if (!consume(req, res, req.body?.username || req.body?.email)) return
    return next()
}

export function authActionRateLimiter(req, res, next) {
    if (!consume(req, res, req.body?.email || req.body?.username)) return
    return next()
}

export function resetLoginRateLimit(req) {
    attempts.delete(limiterKey(req, req.body?.username || req.body?.email))
}

// Sliding cooldown for flag submissions.
// Returns { allowed, remaining, retryAfter }.
function consumeFlag(userId) {
    const now = Date.now()
    const key = String(userId)
    const current = flagAttempts.get(key)

    if (!current || current.resetAt <= now) {
        flagAttempts.set(key, { count: 1, resetAt: now + FLAG_WINDOW_MS })
        return { allowed: true, remaining: FLAG_MAX_ATTEMPTS - 1, retryAfter: 0 }
    }

    if (current.count >= FLAG_MAX_ATTEMPTS) {
        return {
            allowed: false,
            remaining: 0,
            retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
        }
    }

    current.count += 1

    // Start the cooldown from the final allowed attempt so the user really
    // waits the full window after their 5th submission.
    if (current.count >= FLAG_MAX_ATTEMPTS) {
        current.resetAt = now + FLAG_WINDOW_MS
    }

    return {
        allowed: true,
        remaining: Math.max(0, FLAG_MAX_ATTEMPTS - current.count),
        retryAfter: 0,
    }
}

export function flagRateLimiter(req, res, next) {
    const userId = req.user?.id ?? req.user?.userId
    if (!userId) return next()

    const result = consumeFlag(userId)

    res.set('X-RateLimit-Limit', String(FLAG_MAX_ATTEMPTS))
    res.set('X-RateLimit-Remaining', String(result.remaining))

    if (!result.allowed) {
        res.set('Retry-After', String(result.retryAfter))
        return res.status(429).json({
            error: `Too many flag submissions. Try again in ${result.retryAfter} seconds.`,
            retryAfter: result.retryAfter,
            rateLimited: true,
        })
    }

    return next()
}

// Periodically remove expired entries so the map does not grow forever.
const cleanup = setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of attempts) {
        if (entry.resetAt <= now) attempts.delete(key)
    }
    for (const [key, entry] of flagAttempts) {
        if (entry.resetAt <= now) flagAttempts.delete(key)
    }
}, 5 * 60 * 1000)

if (typeof cleanup.unref === 'function') cleanup.unref()
