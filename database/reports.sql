-- Problem reports feature (PostgreSQL / Supabase)
-- Run this in the Supabase SQL editor. It stores reports submitted by
-- authenticated operators and lets administrators triage them.

CREATE TABLE IF NOT EXISTS reports (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
    category     TEXT NOT NULL DEFAULT 'other'
                 CHECK (category IN ('bug', 'content', 'account', 'performance', 'other')),
    subject      TEXT NOT NULL,
    description  TEXT NOT NULL,
    page_url     TEXT,
    status       TEXT NOT NULL DEFAULT 'open'
                 CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
    priority     TEXT NOT NULL DEFAULT 'normal'
                 CHECK (priority IN ('low', 'normal', 'high')),
    admin_note   TEXT,
    resolved_by  BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
    resolved_at  TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS reports_status_created_idx
    ON reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS reports_user_created_idx
    ON reports (user_id, created_at DESC);

-- Security: the browser never talks to this table directly. All access goes
-- through the Next.js API, which connects as the `postgres` pooler role and
-- bypasses RLS. Enabling RLS with no policies denies direct anon/authenticated
-- REST access. REVOKE removes the broad grants Supabase adds by default.
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON reports FROM anon, authenticated;
