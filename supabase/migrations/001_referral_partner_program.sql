-- ============================================================================
-- ZellonAI Student Freelancer & Referral Partner Program
-- Migration: 001_referral_partner_program.sql
--
-- Business Rules:
--   1. Partners sign up and receive a unique referral_code (?ref=PARTNER_CODE).
--   2. Referred shopkeepers store referred_by on businesses & create a row in
--      referrals with status = 'signed_up' (₹0 earned on free signup).
--   3. Partners earn ₹50 ONLY when the referred business activates a paid
--      subscription (status transitions to 'active' / 'subscribed').
--   4. Partners can save their UPI ID and request a payout when available
--      balance >= ₹200.
-- ============================================================================

-- 1. Enum Types (idempotent)
DO $$
BEGIN
  CREATE TYPE public.referral_status AS ENUM ('signed_up', 'subscribed_paid', 'rejected');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.payout_request_status AS ENUM ('pending', 'paid');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 2. Add referred_by attribution column to businesses (idempotent)
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS referred_by text;

CREATE INDEX IF NOT EXISTS idx_businesses_referred_by
  ON public.businesses (upper(referred_by))
  WHERE referred_by IS NOT NULL;

-- 3. Partners Table
CREATE TABLE IF NOT EXISTS public.partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  referral_code text NOT NULL,
  upi_id text,
  total_earned numeric(12, 2) NOT NULL DEFAULT 0 CHECK (total_earned >= 0),
  pending_payout numeric(12, 2) NOT NULL DEFAULT 0 CHECK (pending_payout >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT partners_referral_code_format CHECK (char_length(trim(referral_code)) >= 3)
);

-- Case-insensitive unique index on referral_code
CREATE UNIQUE INDEX IF NOT EXISTS idx_partners_referral_code_upper
  ON public.partners (upper(referral_code));

CREATE INDEX IF NOT EXISTS idx_partners_user_id
  ON public.partners (user_id);

-- 4. Referrals Table
CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  referred_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_business_id uuid UNIQUE REFERENCES public.businesses(id) ON DELETE SET NULL,
  referred_business_name text NOT NULL DEFAULT 'New Business',
  status public.referral_status NOT NULL DEFAULT 'signed_up',
  commission_amount numeric(12, 2) NOT NULL DEFAULT 50 CHECK (commission_amount >= 0),
  credited_at timestamptz,
  partner_notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referrals_partner_id
  ON public.referrals (partner_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_referrals_business_id
  ON public.referrals (referred_business_id);

-- 5. Payout Requests Table
CREATE TABLE IF NOT EXISTS public.payout_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  amount numeric(12, 2) NOT NULL CHECK (amount >= 200),
  upi_id text NOT NULL CHECK (char_length(trim(upi_id)) >= 5),
  status public.payout_request_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_payout_requests_partner_id
  ON public.payout_requests (partner_id, created_at DESC);

-- ============================================================================
-- 6. Row Level Security (RLS) Policies
-- ============================================================================
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payout_requests ENABLE ROW LEVEL SECURITY;

-- Partners: view and manage only their own partner row
DROP POLICY IF EXISTS "partners_select_own" ON public.partners;
CREATE POLICY "partners_select_own"
  ON public.partners
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "partners_insert_own" ON public.partners;
CREATE POLICY "partners_insert_own"
  ON public.partners
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND total_earned = 0
    AND pending_payout = 0
  );

DROP POLICY IF EXISTS "partners_update_own" ON public.partners;
CREATE POLICY "partners_update_own"
  ON public.partners
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Prevent authenticated/anon client roles from modifying protected balance/code columns on partners
CREATE OR REPLACE FUNCTION public.guard_partner_protected_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(current_setting('zellonai.internal_partner_update', true), '') <> 'on'
     AND current_user IN ('authenticated', 'anon') THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.referral_code IS DISTINCT FROM OLD.referral_code
       OR NEW.total_earned IS DISTINCT FROM OLD.total_earned
       OR NEW.pending_payout IS DISTINCT FROM OLD.pending_payout THEN
      RAISE EXCEPTION 'Protected partner balance or code fields cannot be modified directly.';
    END IF;
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_partner_protected_columns ON public.partners;
CREATE TRIGGER trg_guard_partner_protected_columns
  BEFORE UPDATE ON public.partners
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_partner_protected_columns();

-- Referrals: partners can ONLY view their own referrals (no direct client writes)
DROP POLICY IF EXISTS "referrals_select_own_partner" ON public.referrals;
CREATE POLICY "referrals_select_own_partner"
  ON public.referrals
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.partners p
      WHERE p.id = referrals.partner_id
        AND p.user_id = auth.uid()
    )
  );

-- Payout Requests: partners can ONLY view their own payout requests
DROP POLICY IF EXISTS "payout_requests_select_own_partner" ON public.payout_requests;
CREATE POLICY "payout_requests_select_own_partner"
  ON public.payout_requests
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.partners p
      WHERE p.id = payout_requests.partner_id
        AND p.user_id = auth.uid()
    )
  );

-- ============================================================================
-- 7. SECURITY DEFINER RPCs & Automatic Commission Triggers
-- ============================================================================

-- 7a. Record referral signup safely by referral_code (without exposing partners table publicly)
CREATE OR REPLACE FUNCTION public.register_referral_by_code(
  p_referral_code text,
  p_referred_user_id uuid DEFAULT auth.uid(),
  p_business_id uuid DEFAULT NULL,
  p_business_name text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_partner public.partners%ROWTYPE;
  v_referral_id uuid;
  v_clean_code text;
BEGIN
  v_clean_code := upper(trim(COALESCE(p_referral_code, '')));
  IF v_clean_code = '' OR p_referred_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Allow authenticated user for themselves, service_role, or newly-created unconfirmed signup within 15m
  IF auth.role() = 'authenticated' AND auth.uid() IS DISTINCT FROM p_referred_user_id THEN
    RAISE EXCEPTION 'Unauthorized referral attribution.';
  ELSIF COALESCE(auth.role(), 'anon') = 'anon' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM auth.users u
      WHERE u.id = p_referred_user_id
        AND u.created_at > now() - interval '15 minutes'
    ) THEN
      RAISE EXCEPTION 'Referral signup window expired or invalid user.';
    END IF;
  END IF;

  SELECT *
    INTO v_partner
    FROM public.partners
   WHERE upper(referral_code) = v_clean_code
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Block self-referrals
  IF v_partner.user_id = p_referred_user_id THEN
    RETURN NULL;
  END IF;

  -- Upsert / link referral safely (idempotent)
  INSERT INTO public.referrals (
    partner_id,
    referred_user_id,
    referred_business_id,
    referred_business_name,
    status,
    commission_amount
  )
  VALUES (
    v_partner.id,
    p_referred_user_id,
    p_business_id,
    COALESCE(NULLIF(trim(p_business_name), ''), 'New Business'),
    'signed_up',
    50
  )
  ON CONFLICT (referred_user_id) DO UPDATE
    SET referred_business_id = COALESCE(public.referrals.referred_business_id, EXCLUDED.referred_business_id),
        referred_business_name = CASE
          WHEN NULLIF(trim(EXCLUDED.referred_business_name), '') IS NOT NULL
               AND EXCLUDED.referred_business_name <> 'New Business'
          THEN EXCLUDED.referred_business_name
          ELSE public.referrals.referred_business_name
        END
  RETURNING id INTO v_referral_id;

  RETURN v_referral_id;
END;
$$;

REVOKE ALL ON FUNCTION public.register_referral_by_code(text, uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_referral_by_code(text, uuid, uuid, text) TO anon, authenticated, service_role;

-- 7b. Automatic Commission Credit Trigger:
--     Credits ₹50 ONLY when a referred business becomes paid active (status IN ('active', 'subscribed')).
--     Idempotent: only fires for rows currently in status = 'signed_up'.
CREATE OR REPLACE FUNCTION public.credit_partner_on_paid_subscription()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referral public.referrals%ROWTYPE;
  v_is_paid_now boolean;
  v_owner_uuid uuid;
BEGIN
  v_is_paid_now := lower(COALESCE(NEW.status, '')) IN ('active', 'subscribed');

  BEGIN
    v_owner_uuid := NULLIF(trim(NEW.owner_id::text), '')::uuid;
  EXCEPTION
    WHEN invalid_text_representation THEN
      v_owner_uuid := NULL;
  END;

  -- If business was inserted or updated with a referred_by code, ensure referral link exists first
  IF NEW.referred_by IS NOT NULL AND trim(NEW.referred_by) <> '' THEN
    INSERT INTO public.referrals (
      partner_id,
      referred_user_id,
      referred_business_id,
      referred_business_name,
      status,
      commission_amount
    )
    SELECT
      p.id,
      v_owner_uuid,
      NEW.id,
      COALESCE(NULLIF(trim(NEW.business_name), ''), 'New Business'),
      'signed_up',
      50
    FROM public.partners p
    WHERE upper(p.referral_code) = upper(trim(NEW.referred_by))
      AND (v_owner_uuid IS NULL OR p.user_id <> v_owner_uuid)
    ON CONFLICT (referred_user_id) DO UPDATE
      SET referred_business_id = COALESCE(public.referrals.referred_business_id, EXCLUDED.referred_business_id),
          referred_business_name = COALESCE(NULLIF(trim(NEW.business_name), ''), public.referrals.referred_business_name);
  END IF;

  IF NOT v_is_paid_now THEN
    RETURN NEW;
  END IF;

  -- Lock & transition any 'signed_up' referral matching this business or owner
  SELECT *
    INTO v_referral
    FROM public.referrals
   WHERE (
       referred_business_id = NEW.id
       OR (v_owner_uuid IS NOT NULL AND referred_user_id = v_owner_uuid)
     )
     AND status = 'signed_up'
   FOR UPDATE
   LIMIT 1;

  IF FOUND THEN
    PERFORM set_config('zellonai.internal_partner_update', 'on', true);

    UPDATE public.referrals
       SET status = 'subscribed_paid',
           referred_business_id = COALESCE(referred_business_id, NEW.id),
           referred_business_name = COALESCE(NULLIF(trim(NEW.business_name), ''), referred_business_name),
           credited_at = now()
     WHERE id = v_referral.id;

    UPDATE public.partners
       SET total_earned = total_earned + v_referral.commission_amount,
           pending_payout = pending_payout + v_referral.commission_amount,
           updated_at = now()
     WHERE id = v_referral.partner_id;
  END IF;

  RETURN NEW;
END;
$$;

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS subscription_id text;

DROP TRIGGER IF EXISTS trg_credit_partner_on_paid_subscription ON public.businesses;
CREATE TRIGGER trg_credit_partner_on_paid_subscription
  AFTER INSERT OR UPDATE OF status, plan, subscription_id ON public.businesses
  FOR EACH ROW
  EXECUTE FUNCTION public.credit_partner_on_paid_subscription();

-- 7c. Atomic Payout Request RPC (Enforces Minimum ₹200 Available Balance & Valid UPI ID)
CREATE OR REPLACE FUNCTION public.request_partner_payout(p_upi_id text DEFAULT NULL)
RETURNS public.payout_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_partner public.partners%ROWTYPE;
  v_resolved_upi text;
  v_committed_payouts numeric(12, 2);
  v_available_balance numeric(12, 2);
  v_request public.payout_requests%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to request a payout.';
  END IF;

  SELECT *
    INTO v_partner
    FROM public.partners
   WHERE user_id = auth.uid()
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Partner profile not found.';
  END IF;

  v_resolved_upi := COALESCE(NULLIF(trim(p_upi_id), ''), NULLIF(trim(v_partner.upi_id), ''));
  IF v_resolved_upi IS NULL OR char_length(v_resolved_upi) < 5 OR position('@' IN v_resolved_upi) = 0 THEN
    RAISE EXCEPTION 'Please save a valid UPI ID (e.g. name@upi) before requesting a payout.';
  END IF;

  SELECT COALESCE(SUM(amount), 0)
    INTO v_committed_payouts
    FROM public.payout_requests
   WHERE partner_id = v_partner.id
     AND status IN ('pending', 'paid');

  v_available_balance := GREATEST(0, v_partner.total_earned - v_committed_payouts);

  IF v_available_balance < 200 THEN
    RAISE EXCEPTION 'Minimum available balance of ₹200 is required to request a payout. Current balance: ₹%', v_available_balance;
  END IF;

  INSERT INTO public.payout_requests (
    partner_id,
    amount,
    upi_id,
    status
  )
  VALUES (
    v_partner.id,
    v_available_balance,
    v_resolved_upi,
    'pending'
  )
  RETURNING * INTO v_request;

  PERFORM set_config('zellonai.internal_partner_update', 'on', true);

  UPDATE public.partners
     SET upi_id = v_resolved_upi,
         pending_payout = GREATEST(0, pending_payout - v_available_balance),
         updated_at = now()
   WHERE id = v_partner.id;

  RETURN v_request;
END;
$$;

REVOKE ALL ON FUNCTION public.request_partner_payout(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_partner_payout(text) TO authenticated;

-- 7d. Idempotent Razorpay Webhook Commission & Notification Claim RPC
CREATE OR REPLACE FUNCTION public.claim_referral_commission_for_webhook(
  p_business_id uuid DEFAULT NULL,
  p_owner_email text DEFAULT NULL
)
RETURNS TABLE (
  credited boolean,
  should_notify boolean,
  partner_id uuid,
  partner_email text,
  partner_name text,
  referral_code text,
  business_name text,
  commission_amount numeric,
  total_earned numeric,
  pending_payout numeric,
  available_balance numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_biz public.businesses%ROWTYPE;
  v_owner_uuid uuid;
  v_referral public.referrals%ROWTYPE;
  v_partner public.partners%ROWTYPE;
  v_committed_payouts numeric(12, 2);
  v_did_credit boolean := false;
  v_should_notify boolean := false;
  v_resolved_biz_name text := 'A referred business';
BEGIN
  IF p_business_id IS NOT NULL THEN
    SELECT * INTO v_biz FROM public.businesses WHERE id = p_business_id LIMIT 1;
  END IF;

  IF NOT FOUND AND NULLIF(trim(COALESCE(p_owner_email, '')), '') IS NOT NULL THEN
    SELECT *
      INTO v_biz
      FROM public.businesses
     WHERE lower(email) = lower(trim(p_owner_email))
     ORDER BY created_at DESC
     LIMIT 1;
  END IF;

  IF FOUND THEN
    v_resolved_biz_name := COALESCE(NULLIF(trim(v_biz.business_name), ''), v_resolved_biz_name);
    BEGIN
      v_owner_uuid := NULLIF(trim(v_biz.owner_id::text), '')::uuid;
    EXCEPTION
      WHEN invalid_text_representation THEN
        v_owner_uuid := NULL;
    END;

    -- Ensure referred_by attribution on business is linked if present
    IF v_biz.referred_by IS NOT NULL AND trim(v_biz.referred_by) <> '' THEN
      INSERT INTO public.referrals (
        partner_id,
        referred_user_id,
        referred_business_id,
        referred_business_name,
        status,
        commission_amount
      )
      SELECT
        p.id,
        v_owner_uuid,
        v_biz.id,
        v_resolved_biz_name,
        'signed_up',
        50
      FROM public.partners p
      WHERE upper(p.referral_code) = upper(trim(v_biz.referred_by))
        AND (v_owner_uuid IS NULL OR p.user_id <> v_owner_uuid)
      ON CONFLICT (referred_user_id) DO UPDATE
        SET referred_business_id = COALESCE(public.referrals.referred_business_id, EXCLUDED.referred_business_id),
            referred_business_name = COALESCE(NULLIF(trim(v_biz.business_name), ''), public.referrals.referred_business_name);
    END IF;

    SELECT *
      INTO v_referral
      FROM public.referrals
     WHERE (
         referred_business_id = v_biz.id
         OR (v_owner_uuid IS NOT NULL AND referred_user_id = v_owner_uuid)
       )
       AND status IN ('signed_up', 'subscribed_paid')
     ORDER BY created_at DESC
     FOR UPDATE
     LIMIT 1;
  END IF;

  IF v_referral.id IS NULL THEN
    RETURN;
  END IF;

  PERFORM set_config('zellonai.internal_partner_update', 'on', true);

  IF v_referral.status = 'signed_up' THEN
    UPDATE public.referrals
       SET status = 'subscribed_paid',
           referred_business_id = COALESCE(referred_business_id, v_biz.id),
           referred_business_name = COALESCE(NULLIF(trim(v_biz.business_name), ''), referred_business_name),
           credited_at = now(),
           partner_notified_at = now()
     WHERE id = v_referral.id;

    UPDATE public.partners
       SET total_earned = total_earned + v_referral.commission_amount,
           pending_payout = pending_payout + v_referral.commission_amount,
           updated_at = now()
     WHERE id = v_referral.partner_id
     RETURNING * INTO v_partner;

    v_did_credit := true;
    v_should_notify := true;
  ELSIF v_referral.status = 'subscribed_paid' AND v_referral.partner_notified_at IS NULL THEN
    UPDATE public.referrals
       SET partner_notified_at = now(),
           referred_business_id = COALESCE(referred_business_id, v_biz.id),
           referred_business_name = COALESCE(NULLIF(trim(v_biz.business_name), ''), referred_business_name)
     WHERE id = v_referral.id;

    SELECT * INTO v_partner FROM public.partners WHERE id = v_referral.partner_id;
    v_did_credit := false;
    v_should_notify := true;
  ELSE
    -- Already credited and notified: idempotent no-op
    SELECT * INTO v_partner FROM public.partners WHERE id = v_referral.partner_id;
    v_did_credit := false;
    v_should_notify := false;
  END IF;

  SELECT COALESCE(SUM(amount), 0)
    INTO v_committed_payouts
    FROM public.payout_requests
   WHERE public.payout_requests.partner_id = v_partner.id
     AND public.payout_requests.status IN ('pending', 'paid');

  RETURN QUERY SELECT
    v_did_credit,
    v_should_notify,
    v_partner.id,
    v_partner.email,
    v_partner.full_name,
    v_partner.referral_code,
    COALESCE(NULLIF(trim(v_referral.referred_business_name), ''), v_resolved_biz_name),
    v_referral.commission_amount,
    v_partner.total_earned,
    v_partner.pending_payout,
    GREATEST(0, v_partner.total_earned - v_committed_payouts);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_referral_commission_for_webhook(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_referral_commission_for_webhook(uuid, text) TO service_role;

-- 7e. Keep paid_at updated when admin marks a payout_request as 'paid'
CREATE OR REPLACE FUNCTION public.sync_partner_payout_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status = 'pending' AND NEW.status = 'paid' THEN
    NEW.paid_at = COALESCE(NEW.paid_at, now());
  END IF;
  RETURN NEW;
END;
$$;

-- Refresh Supabase PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';

DROP TRIGGER IF EXISTS trg_sync_partner_payout_status ON public.payout_requests;
CREATE TRIGGER trg_sync_partner_payout_status
  BEFORE UPDATE OF status ON public.payout_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_partner_payout_status();
