-- Auth session tokens (PostgreSQL / Supabase)
-- Run this in the Supabase SQL editor. The app issues an opaque session token on
-- login/sync and stores only a SHA-256 hash here. The raw token is returned to
-- the client once and is never stored.

CREATE TABLE IF NOT EXISTS user_sessions (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    token_hash   TEXT NOT NULL UNIQUE,
    expires_at   TIMESTAMPTZ NOT NULL,
    last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at   TIMESTAMPTZ,
    ip_hash      TEXT,
    user_agent   TEXT
);

CREATE INDEX IF NOT EXISTS user_sessions_user_id_idx
    ON user_sessions (user_id);

CREATE INDEX IF NOT EXISTS user_sessions_active_lookup_idx
    ON user_sessions (token_hash, expires_at)
    WHERE revoked_at IS NULL;

-- Security: the browser never talks to this table directly. All access goes
-- through the Next.js/Express API, which connects as the `postgres` pooler role
-- and bypasses RLS. Enabling RLS with no policies denies direct
-- anon/authenticated REST access. REVOKE removes broad grants Supabase adds by
-- default.
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON user_sessions FROM anon, authenticated;
