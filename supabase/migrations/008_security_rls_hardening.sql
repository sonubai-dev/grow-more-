-- ============================================================================
-- ZellonAI Security & RLS Hardening
-- Migration: 008_security_rls_hardening.sql
--
-- Non-destructive, additive hardening migration:
--   1. Prevents authenticated/anon users from self-escalating profiles.is_admin
--      or profiles.role.
--   2. Prevents authenticated/anon users from tampering with businesses.plan,
--      businesses.status, businesses.subscription_id, businesses.trial_ends_at,
--      or businesses.owner_id directly from the browser.
--   3. Tightens social_link_clicks INSERT policy to require an active business.
-- ============================================================================

-- 1. Protect profiles.is_admin and profiles.role from client self-escalation
CREATE OR REPLACE FUNCTION public.guard_profile_protected_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(current_setting('zellonai.internal_admin_update', true), '') <> 'on'
     AND current_user IN ('authenticated', 'anon') THEN
    IF (to_jsonb(NEW) -> 'is_admin') IS DISTINCT FROM (to_jsonb(OLD) -> 'is_admin')
       OR (to_jsonb(NEW) -> 'role') IS DISTINCT FROM (to_jsonb(OLD) -> 'role') THEN
      RAISE EXCEPTION 'Protected profile role/admin fields cannot be modified by clients.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'profiles'
  ) THEN
    DROP TRIGGER IF EXISTS trg_guard_profile_protected_columns ON public.profiles;
    CREATE TRIGGER trg_guard_profile_protected_columns
      BEFORE UPDATE ON public.profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_profile_protected_columns();
  END IF;
END $$;

-- 2. Protect businesses billing/ownership columns from client tampering
CREATE OR REPLACE FUNCTION public.guard_business_protected_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(current_setting('zellonai.internal_billing_update', true), '') <> 'on'
     AND current_user IN ('authenticated', 'anon') THEN
    IF (to_jsonb(NEW) -> 'owner_id') IS DISTINCT FROM (to_jsonb(OLD) -> 'owner_id')
       OR (to_jsonb(NEW) -> 'plan') IS DISTINCT FROM (to_jsonb(OLD) -> 'plan')
       OR (to_jsonb(NEW) -> 'status') IS DISTINCT FROM (to_jsonb(OLD) -> 'status')
       OR (to_jsonb(NEW) -> 'subscription_id') IS DISTINCT FROM (to_jsonb(OLD) -> 'subscription_id')
       OR (to_jsonb(NEW) -> 'trial_ends_at') IS DISTINCT FROM (to_jsonb(OLD) -> 'trial_ends_at') THEN
      RAISE EXCEPTION 'Protected billing/ownership fields can only be updated by the server.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'businesses'
  ) THEN
    DROP TRIGGER IF EXISTS trg_guard_business_protected_columns ON public.businesses;
    CREATE TRIGGER trg_guard_business_protected_columns
      BEFORE UPDATE ON public.businesses
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_business_protected_columns();
  END IF;
END $$;

-- 3. Tighten social_link_clicks INSERT policy to active businesses only
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'social_link_clicks'
  ) THEN
    DROP POLICY IF EXISTS "Public can insert social link clicks" ON public.social_link_clicks;
    CREATE POLICY "Public can insert social link clicks"
      ON public.social_link_clicks
      FOR INSERT
      TO anon, authenticated
      WITH CHECK (
        platform IN ('whatsapp', 'instagram', 'facebook', 'website', 'youtube', 'x')
        AND EXISTS (
          SELECT 1 FROM public.businesses b
          WHERE b.id = social_link_clicks.business_id
            AND b.is_active IS DISTINCT FROM false
        )
      );
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
