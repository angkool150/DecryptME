'use client'

import { getSupabaseBrowser } from './supabase-browser.js'

export class ApiError extends Error {
    constructor(message, status, payload = null) {
        super(message)
        this.name = 'ApiError'
        this.status = status
        this.payload = payload
    }
}

let listenerBound = false

function isJwt(token) {
    return typeof token === 'string' && token.split('.').length === 3
}

function ensureSupabaseSync() {
    if (listenerBound || typeof window === 'undefined') return
    const supabase = getSupabaseBrowser()
    if (!supabase) return
    listenerBound = true

    supabase.auth.onAuthStateChange((event, session) => {
        if ((event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') && session?.access_token) {
            if (localStorage.getItem('auth_user')) {
                localStorage.setItem('auth_token', session.access_token)
            }
        } else if (event === 'SIGNED_OUT') {
            localStorage.removeItem('auth_token')
            localStorage.removeItem('auth_user')
        }
    })
}

export function getToken() {
    if (typeof window === 'undefined') return null
    ensureSupabaseSync()

    const token = localStorage.getItem('auth_token')
    if (!token) return null

    // Drop legacy pre-JWT opaque session tokens so the user cleanly re-authenticates once.
    if (!isJwt(token)) {
        localStorage.removeItem('auth_token')
        localStorage.removeItem('auth_user')
        return null
    }

    return token
}

export async function setSession(token, user, refreshToken = null) {
    if (typeof window === 'undefined') return
    ensureSupabaseSync()
    localStorage.setItem('auth_token', token)
    localStorage.setItem('auth_user', JSON.stringify(user))

    if (refreshToken && isJwt(token)) {
        const supabase = getSupabaseBrowser()
        if (supabase) {
            await supabase.auth
                .setSession({ access_token: token, refresh_token: refreshToken })
                .catch(() => {})
        }
    }
}

export function clearSession() {
    if (typeof window === 'undefined') return
    localStorage.removeItem('auth_token')
    localStorage.removeItem('auth_user')
    const supabase = getSupabaseBrowser()
    if (supabase) {
        supabase.auth.signOut().catch(() => {})
    }
}

export function getStoredUser() {
    if (typeof window === 'undefined') return null
    try {
        return JSON.parse(localStorage.getItem('auth_user') || 'null')
    } catch {
        return null
    }
}

export function setStoredUser(patch) {
    if (typeof window === 'undefined') return
    try {
        const current = JSON.parse(localStorage.getItem('auth_user') || 'null') || {}
        localStorage.setItem('auth_user', JSON.stringify({ ...current, ...patch }))
    } catch {}
}

function parseJsonText(text, fallback) {
    try {
        return JSON.parse(text)
    } catch {
        return fallback
    }
}

export async function readJson(response, { fallback = { error: 'Unexpected server response.' } } = {}) {
    const text = await response.text()
    if (!text) return {}
    return parseJsonText(text, fallback)
}

export async function apiRequest(path, { method = 'GET', body, signal, errorMessage, includeServerError = true } = {}) {
    let token = getToken()

    // If the cached JWT is within 30s of expiry, let Supabase refresh it before sending.
    if (token && typeof window !== 'undefined') {
        try {
            const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
            if (payload?.exp && payload.exp * 1000 - Date.now() < 30_000) {
                const supabase = getSupabaseBrowser()
                const { data } = (await supabase?.auth.getSession()) || {}
                if (data?.session?.access_token) {
                    token = data.session.access_token
                    localStorage.setItem('auth_token', token)
                }
            }
        } catch {}
    }

    const headers = { Accept: 'application/json' }

    if (token) headers.Authorization = `Bearer ${token}`
    if (body !== undefined) headers['Content-Type'] = 'application/json'

    const response = await fetch(path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal,
    })

    const text = await response.text()
    const payload = text ? parseJsonText(text, { error: text }) : null

    if (!response.ok) {
        if (response.status === 401 && token && typeof window !== 'undefined' && !path.startsWith('/api/auth/')) {
            clearSession()
            if (!window.location.pathname.startsWith('/login')) {
                window.location.href = '/login'
            }
        }
        const message = includeServerError
            ? payload?.error || errorMessage || `Request failed (${response.status}).`
            : errorMessage || `Request failed (${response.status}).`
        throw new ApiError(message, response.status, payload)
    }

    return payload
}
