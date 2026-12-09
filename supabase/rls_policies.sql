-- ============================================================================
-- DecryptMe — Supabase Auth Link & Row Level Security (RLS) Policies
-- Safe & idempotent: adds users.auth_user_id, links existing auth.users rows
-- by email, defines SECURITY DEFINER helpers to avoid RLS recursion, and
-- enforces explicit SELECT / INSERT / UPDATE / DELETE policies on all 13 tables.
-- ============================================================================

-- 1. Link public.users to Supabase Auth (auth.users)
ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_auth_user_id
    ON public.users (auth_user_id)
    WHERE auth_user_id IS NOT NULL;

-- Backfill existing users whose email already exists in auth.users
DO $$
BEGIN
    UPDATE public.users u
    SET auth_user_id = au.id
    FROM auth.users au
    WHERE u.auth_user_id IS NULL
      AND lower(u.email) = lower(au.email);
EXCEPTION
    WHEN insufficient_privilege OR undefined_table THEN
        RAISE NOTICE 'Skipping auth.users backfill (insufficient privilege on auth.users).';
END $$;

-- Optional auth.users trigger: automatically links auth_user_id when a user
-- signs up or verifies email in Supabase Auth.
CREATE OR REPLACE FUNCTION public.link_auth_user_to_public_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.email IS NOT NULL THEN
        UPDATE public.users
        SET auth_user_id = NEW.id
        WHERE lower(email) = lower(NEW.email)
          AND (auth_user_id IS NULL OR auth_user_id = NEW.id);
    END IF;
    RETURN NEW;
END;
$$;

DO $$
BEGIN
    DROP TRIGGER IF EXISTS trg_on_auth_user_created ON auth.users;
    CREATE TRIGGER trg_on_auth_user_created
        AFTER INSERT OR UPDATE OF email ON auth.users
        FOR EACH ROW
        EXECUTE FUNCTION public.link_auth_user_to_public_user();
EXCEPTION
    WHEN insufficient_privilege OR undefined_table THEN
        RAISE NOTICE 'Skipping trigger on auth.users (managed by supabase_auth_admin).';
END $$;

-- 2. RLS Helper Functions (SECURITY DEFINER avoids recursive RLS on public.users)
CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT u.id
    FROM public.users u
    WHERE u.is_active = TRUE
      AND (
          (auth.uid() IS NOT NULL AND u.auth_user_id = auth.uid())
          OR ((auth.jwt() ->> 'email') IS NOT NULL AND lower(u.email) = lower(auth.jwt() ->> 'email'))
      )
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.users u
        WHERE u.id = public.current_app_user_id()
          AND u.role = 'admin'::public.user_role
          AND u.is_active = TRUE
    );
$$;

CREATE OR REPLACE FUNCTION public.is_challenge_active(p_challenge_id bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.challenges c
        WHERE c.id = p_challenge_id
          AND c.is_active = TRUE
    );
$$;

-- 3. Enable RLS on all 13 application tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.solves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flag_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.point_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_presence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 4. Explicit SELECT / INSERT / UPDATE / DELETE Policies per Table
-- ============================================================================

-- ── 4.1 public.users ─────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "users_select_own_or_admin" ON public.users;
CREATE POLICY "users_select_own_or_admin"
    ON public.users FOR SELECT
    USING (id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "users_insert_self_or_admin" ON public.users;
CREATE POLICY "users_insert_self_or_admin"
    ON public.users FOR INSERT
    WITH CHECK (
        (auth.uid() IS NOT NULL AND auth_user_id = auth.uid() AND role = 'user'::public.user_role)
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "users_update_own_or_admin" ON public.users;
CREATE POLICY "users_update_own_or_admin"
    ON public.users FOR UPDATE
    USING (id = public.current_app_user_id() OR public.is_admin())
    WITH CHECK (
        (id = public.current_app_user_id() AND role = 'user'::public.user_role)
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "users_delete_admin" ON public.users;
CREATE POLICY "users_delete_admin"
    ON public.users FOR DELETE
    USING (public.is_admin());

-- ── 4.2 public.categories ────────────────────────────────────────────────────
DROP POLICY IF EXISTS "categories_select_all" ON public.categories;
CREATE POLICY "categories_select_all"
    ON public.categories FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "categories_insert_admin" ON public.categories;
CREATE POLICY "categories_insert_admin"
    ON public.categories FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "categories_update_admin" ON public.categories;
CREATE POLICY "categories_update_admin"
    ON public.categories FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "categories_delete_admin" ON public.categories;
CREATE POLICY "categories_delete_admin"
    ON public.categories FOR DELETE
    USING (public.is_admin());

-- ── 4.3 public.challenges (admin-only raw access protects flag_hash) ─────────
DROP POLICY IF EXISTS "challenges_select_admin" ON public.challenges;
CREATE POLICY "challenges_select_admin"
    ON public.challenges FOR SELECT
    USING (public.is_admin());

DROP POLICY IF EXISTS "challenges_insert_admin" ON public.challenges;
CREATE POLICY "challenges_insert_admin"
    ON public.challenges FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "challenges_update_admin" ON public.challenges;
CREATE POLICY "challenges_update_admin"
    ON public.challenges FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "challenges_delete_admin" ON public.challenges;
CREATE POLICY "challenges_delete_admin"
    ON public.challenges FOR DELETE
    USING (public.is_admin());

-- ── 4.4 public.challenge_steps ───────────────────────────────────────────────
DROP POLICY IF EXISTS "challenge_steps_select_active_or_admin" ON public.challenge_steps;
CREATE POLICY "challenge_steps_select_active_or_admin"
    ON public.challenge_steps FOR SELECT
    USING (
        (auth.uid() IS NOT NULL AND public.is_challenge_active(challenge_id))
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "challenge_steps_insert_admin" ON public.challenge_steps;
CREATE POLICY "challenge_steps_insert_admin"
    ON public.challenge_steps FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "challenge_steps_update_admin" ON public.challenge_steps;
CREATE POLICY "challenge_steps_update_admin"
    ON public.challenge_steps FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "challenge_steps_delete_admin" ON public.challenge_steps;
CREATE POLICY "challenge_steps_delete_admin"
    ON public.challenge_steps FOR DELETE
    USING (public.is_admin());

-- ── 4.5 public.achievements ──────────────────────────────────────────────────
DROP POLICY IF EXISTS "achievements_select_active_or_admin" ON public.achievements;
CREATE POLICY "achievements_select_active_or_admin"
    ON public.achievements FOR SELECT
    USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "achievements_insert_admin" ON public.achievements;
CREATE POLICY "achievements_insert_admin"
    ON public.achievements FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "achievements_update_admin" ON public.achievements;
CREATE POLICY "achievements_update_admin"
    ON public.achievements FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "achievements_delete_admin" ON public.achievements;
CREATE POLICY "achievements_delete_admin"
    ON public.achievements FOR DELETE
    USING (public.is_admin());

-- ── 4.6 public.announcements ─────────────────────────────────────────────────
DROP POLICY IF EXISTS "announcements_select_published_or_admin" ON public.announcements;
CREATE POLICY "announcements_select_published_or_admin"
    ON public.announcements FOR SELECT
    USING (is_published = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "announcements_insert_admin" ON public.announcements;
CREATE POLICY "announcements_insert_admin"
    ON public.announcements FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "announcements_update_admin" ON public.announcements;
CREATE POLICY "announcements_update_admin"
    ON public.announcements FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "announcements_delete_admin" ON public.announcements;
CREATE POLICY "announcements_delete_admin"
    ON public.announcements FOR DELETE
    USING (public.is_admin());

-- ── 4.7 public.solves (M:N junction: users <-> challenges) ───────────────────
DROP POLICY IF EXISTS "solves_select_own_or_admin" ON public.solves;
CREATE POLICY "solves_select_own_or_admin"
    ON public.solves FOR SELECT
    USING (user_id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "solves_insert_admin" ON public.solves;
CREATE POLICY "solves_insert_admin"
    ON public.solves FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "solves_update_admin" ON public.solves;
CREATE POLICY "solves_update_admin"
    ON public.solves FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "solves_delete_admin" ON public.solves;
CREATE POLICY "solves_delete_admin"
    ON public.solves FOR DELETE
    USING (public.is_admin());

-- ── 4.8 public.user_achievements (M:N junction: users <-> achievements) ──────
DROP POLICY IF EXISTS "user_achievements_select_own_or_admin" ON public.user_achievements;
CREATE POLICY "user_achievements_select_own_or_admin"
    ON public.user_achievements FOR SELECT
    USING (user_id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "user_achievements_insert_admin" ON public.user_achievements;
CREATE POLICY "user_achievements_insert_admin"
    ON public.user_achievements FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "user_achievements_update_admin" ON public.user_achievements;
CREATE POLICY "user_achievements_update_admin"
    ON public.user_achievements FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "user_achievements_delete_admin" ON public.user_achievements;
CREATE POLICY "user_achievements_delete_admin"
    ON public.user_achievements FOR DELETE
    USING (public.is_admin());

-- ── 4.9 public.flag_attempts ─────────────────────────────────────────────────
DROP POLICY IF EXISTS "flag_attempts_select_own_or_admin" ON public.flag_attempts;
CREATE POLICY "flag_attempts_select_own_or_admin"
    ON public.flag_attempts FOR SELECT
    USING (user_id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "flag_attempts_insert_own_or_admin" ON public.flag_attempts;
CREATE POLICY "flag_attempts_insert_own_or_admin"
    ON public.flag_attempts FOR INSERT
    WITH CHECK (user_id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "flag_attempts_update_admin" ON public.flag_attempts;
CREATE POLICY "flag_attempts_update_admin"
    ON public.flag_attempts FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "flag_attempts_delete_admin" ON public.flag_attempts;
CREATE POLICY "flag_attempts_delete_admin"
    ON public.flag_attempts FOR DELETE
    USING (public.is_admin());

-- ── 4.10 public.point_transactions ───────────────────────────────────────────
DROP POLICY IF EXISTS "point_transactions_select_own_or_admin" ON public.point_transactions;
CREATE POLICY "point_transactions_select_own_or_admin"
    ON public.point_transactions FOR SELECT
    USING (user_id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "point_transactions_insert_admin" ON public.point_transactions;
CREATE POLICY "point_transactions_insert_admin"
    ON public.point_transactions FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "point_transactions_update_admin" ON public.point_transactions;
CREATE POLICY "point_transactions_update_admin"
    ON public.point_transactions FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "point_transactions_delete_admin" ON public.point_transactions;
CREATE POLICY "point_transactions_delete_admin"
    ON public.point_transactions FOR DELETE
    USING (public.is_admin());

-- ── 4.11 public.reports ──────────────────────────────────────────────────────
DROP POLICY IF EXISTS "reports_select_own_or_admin" ON public.reports;
CREATE POLICY "reports_select_own_or_admin"
    ON public.reports FOR SELECT
    USING (user_id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "reports_insert_own_or_admin" ON public.reports;
CREATE POLICY "reports_insert_own_or_admin"
    ON public.reports FOR INSERT
    WITH CHECK (user_id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "reports_update_admin" ON public.reports;
CREATE POLICY "reports_update_admin"
    ON public.reports FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "reports_delete_own_open_or_admin" ON public.reports;
CREATE POLICY "reports_delete_own_open_or_admin"
    ON public.reports FOR DELETE
    USING (
        (user_id = public.current_app_user_id() AND status = 'open')
        OR public.is_admin()
    );

-- ── 4.12 public.user_presence ────────────────────────────────────────────────
DROP POLICY IF EXISTS "user_presence_select_own_or_admin" ON public.user_presence;
CREATE POLICY "user_presence_select_own_or_admin"
    ON public.user_presence FOR SELECT
    USING (user_id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "user_presence_insert_own_or_admin" ON public.user_presence;
CREATE POLICY "user_presence_insert_own_or_admin"
    ON public.user_presence FOR INSERT
    WITH CHECK (user_id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "user_presence_update_own_or_admin" ON public.user_presence;
CREATE POLICY "user_presence_update_own_or_admin"
    ON public.user_presence FOR UPDATE
    USING (user_id = public.current_app_user_id() OR public.is_admin())
    WITH CHECK (user_id = public.current_app_user_id() OR public.is_admin());

DROP POLICY IF EXISTS "user_presence_delete_own_or_admin" ON public.user_presence;
CREATE POLICY "user_presence_delete_own_or_admin"
    ON public.user_presence FOR DELETE
    USING (user_id = public.current_app_user_id() OR public.is_admin());

-- ── 4.13 public.audit_logs ───────────────────────────────────────────────────
DROP POLICY IF EXISTS "audit_logs_select_admin" ON public.audit_logs;
CREATE POLICY "audit_logs_select_admin"
    ON public.audit_logs FOR SELECT
    USING (public.is_admin());

DROP POLICY IF EXISTS "audit_logs_insert_admin" ON public.audit_logs;
CREATE POLICY "audit_logs_insert_admin"
    ON public.audit_logs FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "audit_logs_update_admin" ON public.audit_logs;
CREATE POLICY "audit_logs_update_admin"
    ON public.audit_logs FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "audit_logs_delete_admin" ON public.audit_logs;
CREATE POLICY "audit_logs_delete_admin"
    ON public.audit_logs FOR DELETE
    USING (public.is_admin());
