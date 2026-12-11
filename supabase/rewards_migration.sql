-- ============================================================================
-- DecryptMe — Reward Notification & Avatar Border Progression Migration
-- Additive & idempotent (safe on live Supabase PostgreSQL):
--   1. Adds notified_at to public.user_achievements (backfills existing rows)
--   2. Creates public.user_border_unlocks with PK(user_id, border_tier) + RLS
--   3. Backfills existing users' earned border tiers as already notified
-- ============================================================================

-- 1. Track notification delivery on user_achievements
ALTER TABLE public.user_achievements
    ADD COLUMN IF NOT EXISTS notified_at TIMESTAMPTZ DEFAULT NULL;

-- Backfill already-unlocked achievements so existing users are not spammed on reload
UPDATE public.user_achievements
SET notified_at = COALESCE(unlocked_at, NOW())
WHERE notified_at IS NULL;

-- 2. Track completion-based Avatar Border unlocks & notification delivery
CREATE TABLE IF NOT EXISTS public.user_border_unlocks (
    user_id        BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    border_tier    VARCHAR(16) NOT NULL
                   CONSTRAINT user_border_unlocks_tier_check
                   CHECK (border_tier IN ('recruit', 'operative', 'elite')),
    completion_pct NUMERIC(5, 2) NOT NULL DEFAULT 0
                   CONSTRAINT user_border_unlocks_pct_check
                   CHECK (completion_pct >= 0 AND completion_pct <= 100),
    unlocked_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    notified_at    TIMESTAMPTZ DEFAULT NULL,
    PRIMARY KEY (user_id, border_tier)
);

CREATE INDEX IF NOT EXISTS idx_user_border_unlocks_unnotified
    ON public.user_border_unlocks (user_id)
    WHERE notified_at IS NULL;

-- Enable RLS & explicit policies
ALTER TABLE public.user_border_unlocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_border_unlocks_select_own_or_admin" ON public.user_border_unlocks;
CREATE POLICY "user_border_unlocks_select_own_or_admin"
    ON public.user_border_unlocks FOR SELECT
    USING (user_id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "user_border_unlocks_insert_admin" ON public.user_border_unlocks;
CREATE POLICY "user_border_unlocks_insert_admin"
    ON public.user_border_unlocks FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "user_border_unlocks_update_own_or_admin" ON public.user_border_unlocks;
CREATE POLICY "user_border_unlocks_update_own_or_admin"
    ON public.user_border_unlocks FOR UPDATE
    USING (user_id = public.current_app_user_id() OR public.is_admin())
    WITH CHECK (user_id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "user_border_unlocks_delete_admin" ON public.user_border_unlocks;
CREATE POLICY "user_border_unlocks_delete_admin"
    ON public.user_border_unlocks FOR DELETE
    USING (public.is_admin());

-- Backfill any existing users who already meet 45% / 75% / 100% active challenge completion
WITH total_active AS (
    SELECT COUNT(*)::int AS cnt FROM public.challenges WHERE is_active = TRUE
),
user_progress AS (
    SELECT
        s.user_id,
        COUNT(DISTINCT s.challenge_id)::int AS solved_cnt,
        ta.cnt AS total_cnt
    FROM public.solves s
    JOIN public.challenges c ON c.id = s.challenge_id AND c.is_active = TRUE
    CROSS JOIN total_active ta
    WHERE ta.cnt > 0
    GROUP BY s.user_id, ta.cnt
),
earned AS (
    SELECT user_id, 'recruit'::varchar(16) AS border_tier, ROUND((solved_cnt::numeric / total_cnt) * 100, 2) AS pct
    FROM user_progress WHERE solved_cnt >= CEIL(total_cnt * 0.45)
    UNION ALL
    SELECT user_id, 'operative'::varchar(16) AS border_tier, ROUND((solved_cnt::numeric / total_cnt) * 100, 2) AS pct
    FROM user_progress WHERE solved_cnt >= CEIL(total_cnt * 0.75)
    UNION ALL
    SELECT user_id, 'elite'::varchar(16) AS border_tier, ROUND((solved_cnt::numeric / total_cnt) * 100, 2) AS pct
    FROM user_progress WHERE solved_cnt >= total_cnt
)
INSERT INTO public.user_border_unlocks (user_id, border_tier, completion_pct, unlocked_at, notified_at)
SELECT user_id, border_tier, pct, NOW(), NOW()
FROM earned
ON CONFLICT (user_id, border_tier) DO NOTHING;
