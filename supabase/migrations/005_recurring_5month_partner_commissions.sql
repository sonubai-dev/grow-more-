-- ============================================================================
-- ZellonAI Migration 005: Recurring 5-Month Partner Commission Model
-- NON-DESTRUCTIVE / ADDITIVE ONLY (Zero data loss on live production DB).
--
-- New Commission Rules:
--   - ₹99 Starter Plan: ₹50/month for up to 5 paid cycles (max ₹250)
--   - ₹499 Growth Plan: 50% revenue share/month for up to 5 paid cycles (₹249.50/mo, max ₹1,247.50)
--   - Month 6+: Automatically capped at rewarded_months_count = 5
--   - Anti-duplicate payout ledger: unique lock per razorpay_event_id & (referral_id, month_number)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Additive columns on public.referrals (all safe defaults; zero table drops)
ALTER TABLE public.referrals
  ADD COLUMN IF NOT EXISTS rewarded_months_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_commission_earned numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_plan text;

DO $$
BEGIN
  ALTER TABLE public.referrals
    ADD CONSTRAINT referrals_rewarded_months_range
    CHECK (rewarded_months_count >= 0 AND rewarded_months_count <= 5);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 2. New Partner Commission Ledger table (per-month audit log & payment_id idempotency)
CREATE TABLE IF NOT EXISTS public.partner_commission_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id uuid NOT NULL REFERENCES public.referrals(id) ON DELETE CASCADE,
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  month_number integer NOT NULL CHECK (month_number >= 1 AND month_number <= 5),
  plan text NOT NULL DEFAULT 'starter',
  amount_paid numeric(12, 2) NOT NULL DEFAULT 0,
  commission_amount numeric(12, 2) NOT NULL CHECK (commission_amount >= 0),
  razorpay_event_id text,
  event_type text NOT NULL DEFAULT 'razorpay_webhook',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_partner_ledger_rzp_event
  ON public.partner_commission_ledger (razorpay_event_id)
  WHERE razorpay_event_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_partner_ledger_ref_month
  ON public.partner_commission_ledger (referral_id, month_number);

CREATE INDEX IF NOT EXISTS idx_partner_ledger_partner_id
  ON public.partner_commission_ledger (partner_id, created_at DESC);

ALTER TABLE public.partner_commission_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "partner_ledger_select_own" ON public.partner_commission_ledger;
CREATE POLICY "partner_ledger_select_own"
  ON public.partner_commission_ledger
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
        FROM public.partners p
       WHERE p.id = partner_commission_ledger.partner_id
         AND p.user_id = auth.uid()
    )
  );

REVOKE INSERT, UPDATE, DELETE ON public.partner_commission_ledger FROM anon, authenticated;
GRANT SELECT ON public.partner_commission_ledger TO authenticated;

-- 3. Non-destructive backfill for historical already-paid referrals:
--    Marks previously rewarded one-time payouts as Month 1 (rewarded_months_count = 1)
--    without modifying existing partners.total_earned or pending_payout balances.
DO $$
DECLARE
  v_rec RECORD;
  v_biz_plan text;
  v_hist_amt numeric(12, 2);
BEGIN
  PERFORM set_config('zellonai.internal_partner_update', 'on', true);

  FOR v_rec IN
    SELECT r.*
      FROM public.referrals r
     WHERE r.status = 'subscribed_paid'
       AND r.rewarded_months_count = 0
  LOOP
    v_biz_plan := NULL;
    IF v_rec.referred_business_id IS NOT NULL THEN
      SELECT lower(NULLIF(trim(b.plan), ''))
        INTO v_biz_plan
        FROM public.businesses b
       WHERE b.id = v_rec.referred_business_id
       LIMIT 1;
    END IF;

    v_hist_amt := COALESCE(NULLIF(v_rec.commission_amount, 0), 50);

    UPDATE public.referrals
       SET rewarded_months_count = 1,
           total_commission_earned = GREATEST(total_commission_earned, v_hist_amt),
           last_plan = COALESCE(last_plan, v_biz_plan, 'starter'),
           partner_notified_at = COALESCE(partner_notified_at, credited_at, now())
     WHERE id = v_rec.id;

    INSERT INTO public.partner_commission_ledger (
      referral_id,
      partner_id,
      business_id,
      month_number,
      plan,
      amount_paid,
      commission_amount,
      razorpay_event_id,
      event_type,
      created_at
    )
    VALUES (
      v_rec.id,
      v_rec.partner_id,
      v_rec.referred_business_id,
      1,
      COALESCE(v_biz_plan, 'starter'),
      CASE WHEN COALESCE(v_biz_plan, 'starter') LIKE '%growth%' THEN 499 ELSE 99 END,
      v_hist_amt,
      'legacy_month_1_' || v_rec.id::text,
      'historical_migration',
      COALESCE(v_rec.credited_at, v_rec.created_at, now())
    )
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;

-- 4. Canonical SQL commission calculator:
--    ₹99 / starter -> ₹50.00 flat
--    ₹499 / growth (or any amountPaid >= ₹400) -> 50% exact decimal (e.g., ₹249.50)
CREATE OR REPLACE FUNCTION public.compute_partner_recurring_commission(
  p_plan text DEFAULT 'starter',
  p_amount_paid numeric DEFAULT NULL
)
RETURNS numeric(12, 2)
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_plan text := lower(trim(COALESCE(p_plan, 'starter')));
  v_effective_paid numeric(12, 2);
BEGIN
  IF p_amount_paid IS NOT NULL AND p_amount_paid >= 400 THEN
    RETURN ROUND(p_amount_paid * 0.50, 2);
  END IF;

  IF v_plan LIKE '%growth%' OR v_plan LIKE '%499%' OR v_plan LIKE '%enterprise%' THEN
    v_effective_paid := COALESCE(NULLIF(p_amount_paid, 0), 499);
    RETURN ROUND(v_effective_paid * 0.50, 2);
  END IF;

  RETURN 50.00;
END;
$$;

-- 5. Update Month 1 business status trigger so initial client/manual activation uses dynamic commission & ledger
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
  v_plan text;
  v_commission numeric(12, 2);
BEGIN
  v_is_paid_now := lower(COALESCE(NEW.status, '')) IN ('active', 'subscribed');
  v_plan := COALESCE(NULLIF(lower(trim(NEW.plan)), ''), 'starter');

  BEGIN
    v_owner_uuid := NULLIF(trim(NEW.owner_id::text), '')::uuid;
  EXCEPTION
    WHEN invalid_text_representation THEN
      v_owner_uuid := NULL;
  END;

  IF NEW.referred_by IS NOT NULL AND trim(NEW.referred_by) <> '' THEN
    INSERT INTO public.referrals (
      partner_id,
      referred_user_id,
      referred_business_id,
      referred_business_name,
      status,
      commission_amount,
      last_plan
    )
    SELECT
      p.id,
      v_owner_uuid,
      NEW.id,
      COALESCE(NULLIF(trim(NEW.business_name), ''), 'New Business'),
      'signed_up',
      50,
      v_plan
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

  -- Lock only if referral has never been rewarded yet (Month 1 transition)
  SELECT *
    INTO v_referral
    FROM public.referrals
   WHERE (
       referred_business_id = NEW.id
       OR (v_owner_uuid IS NOT NULL AND referred_user_id = v_owner_uuid)
     )
     AND status = 'signed_up'
     AND rewarded_months_count = 0
   FOR UPDATE
   LIMIT 1;

  IF FOUND THEN
    v_commission := public.compute_partner_recurring_commission(v_plan, NULL);
    PERFORM set_config('zellonai.internal_partner_update', 'on', true);

    INSERT INTO public.partner_commission_ledger (
      referral_id,
      partner_id,
      business_id,
      month_number,
      plan,
      amount_paid,
      commission_amount,
      razorpay_event_id,
      event_type
    )
    VALUES (
      v_referral.id,
      v_referral.partner_id,
      COALESCE(v_referral.referred_business_id, NEW.id),
      1,
      v_plan,
      CASE WHEN v_commission > 50 THEN 499 ELSE 99 END,
      v_commission,
      NULL,
      'business_activation_trigger'
    )
    ON CONFLICT (referral_id, month_number) DO NOTHING;

    IF FOUND THEN
      UPDATE public.referrals
         SET status = 'subscribed_paid',
             referred_business_id = COALESCE(referred_business_id, NEW.id),
             referred_business_name = COALESCE(NULLIF(trim(NEW.business_name), ''), referred_business_name),
             commission_amount = v_commission,
             total_commission_earned = v_commission,
             rewarded_months_count = 1,
             last_plan = v_plan,
             credited_at = now()
       WHERE id = v_referral.id;

      UPDATE public.partners
         SET total_earned = total_earned + v_commission,
             pending_payout = pending_payout + v_commission,
             updated_at = now()
       WHERE id = v_referral.partner_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 6. Idempotent 5-Month Recurring Webhook Commission RPC
DROP FUNCTION IF EXISTS public.claim_referral_commission_for_webhook(uuid, text);
DROP FUNCTION IF EXISTS public.claim_referral_commission_for_webhook(uuid, text, text, numeric, text, text);

CREATE OR REPLACE FUNCTION public.claim_referral_commission_for_webhook(
  p_business_id uuid DEFAULT NULL,
  p_owner_email text DEFAULT NULL,
  p_plan text DEFAULT 'starter',
  p_amount_paid numeric DEFAULT NULL,
  p_payment_id text DEFAULT NULL,
  p_event_type text DEFAULT 'razorpay_webhook'
)
RETURNS TABLE (
  credited boolean,
  should_notify boolean,
  cap_reached boolean,
  month_number integer,
  plan text,
  partner_id uuid,
  partner_email text,
  partner_name text,
  referral_code text,
  business_name text,
  commission_amount numeric,
  total_commission_earned numeric,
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
  v_cap_reached boolean := false;
  v_resolved_biz_name text := 'A referred business';
  v_clean_payment_id text := NULLIF(trim(COALESCE(p_payment_id, '')), '');
  v_resolved_plan text;
  v_commission numeric(12, 2) := 0;
  v_next_month integer := 0;
  v_amount_paid numeric(12, 2);
  v_existing_ledger_id uuid;
BEGIN
  -- 1. Duplicate Razorpay payment/invoice idempotency check
  IF v_clean_payment_id IS NOT NULL THEN
    SELECT id
      INTO v_existing_ledger_id
      FROM public.partner_commission_ledger
     WHERE razorpay_event_id = v_clean_payment_id
     LIMIT 1;

    IF FOUND THEN
      RETURN;
    END IF;
  END IF;

  -- 2. Locate business record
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

  IF NOT FOUND THEN
    RETURN;
  END IF;

  v_resolved_biz_name := COALESCE(NULLIF(trim(v_biz.business_name), ''), v_resolved_biz_name);
  v_resolved_plan := COALESCE(
    NULLIF(lower(trim(p_plan)), ''),
    NULLIF(lower(trim(v_biz.plan)), ''),
    'starter'
  );
  IF p_amount_paid IS NOT NULL AND p_amount_paid >= 400 AND v_resolved_plan NOT LIKE '%enterprise%' THEN
    v_resolved_plan := 'growth';
  END IF;

  BEGIN
    v_owner_uuid := NULLIF(trim(v_biz.owner_id::text), '')::uuid;
  EXCEPTION
    WHEN invalid_text_representation THEN
      v_owner_uuid := NULL;
  END;

  -- Ensure referral attribution row exists if referred_by was saved on businesses
  IF v_biz.referred_by IS NOT NULL AND trim(v_biz.referred_by) <> '' THEN
    INSERT INTO public.referrals (
      partner_id,
      referred_user_id,
      referred_business_id,
      referred_business_name,
      status,
      commission_amount,
      last_plan
    )
    SELECT
      p.id,
      v_owner_uuid,
      v_biz.id,
      v_resolved_biz_name,
      'signed_up',
      50,
      v_resolved_plan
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

  IF v_referral.id IS NULL THEN
    RETURN;
  END IF;

  PERFORM set_config('zellonai.internal_partner_update', 'on', true);

  -- 3. Case A: Trigger already credited Month 1 milliseconds earlier with razorpay_event_id IS NULL
  IF v_referral.status = 'subscribed_paid'
     AND v_referral.rewarded_months_count = 1
     AND v_referral.partner_notified_at IS NULL
     AND COALESCE(v_referral.credited_at, v_referral.created_at) >= now() - interval '10 minutes'
  THEN
    IF v_clean_payment_id IS NOT NULL THEN
      UPDATE public.partner_commission_ledger
         SET razorpay_event_id = v_clean_payment_id,
             plan = v_resolved_plan,
             event_type = COALESCE(NULLIF(trim(p_event_type), ''), 'razorpay_webhook')
       WHERE referral_id = v_referral.id
         AND month_number = 1
         AND razorpay_event_id IS NULL;
    END IF;

    UPDATE public.referrals
       SET partner_notified_at = now(),
           referred_business_id = COALESCE(referred_business_id, v_biz.id),
           referred_business_name = COALESCE(NULLIF(trim(v_biz.business_name), ''), referred_business_name)
     WHERE id = v_referral.id
     RETURNING * INTO v_referral;

    SELECT * INTO v_partner FROM public.partners WHERE id = v_referral.partner_id;
    v_did_credit := false;
    v_should_notify := true;
    v_next_month := v_referral.rewarded_months_count;
    v_commission := v_referral.commission_amount;

  -- 4. Case B: Cap reached (Month 6+)
  ELSIF v_referral.rewarded_months_count >= 5 THEN
    SELECT * INTO v_partner FROM public.partners WHERE id = v_referral.partner_id;
    v_did_credit := false;
    v_should_notify := false;
    v_cap_reached := true;
    v_next_month := v_referral.rewarded_months_count;
    v_commission := 0;

  -- 5. Case C: Credit Month 1 (from signed_up) OR Month 2..5 renewal!
  ELSE
    v_next_month := GREATEST(0, COALESCE(v_referral.rewarded_months_count, 0)) + 1;
    v_commission := public.compute_partner_recurring_commission(v_resolved_plan, p_amount_paid);
    v_amount_paid := COALESCE(
      NULLIF(p_amount_paid, 0),
      CASE WHEN v_commission > 50 THEN 499 ELSE 99 END
    );

    INSERT INTO public.partner_commission_ledger (
      referral_id,
      partner_id,
      business_id,
      month_number,
      plan,
      amount_paid,
      commission_amount,
      razorpay_event_id,
      event_type
    )
    VALUES (
      v_referral.id,
      v_referral.partner_id,
      COALESCE(v_referral.referred_business_id, v_biz.id),
      v_next_month,
      v_resolved_plan,
      v_amount_paid,
      v_commission,
      v_clean_payment_id,
      COALESCE(NULLIF(trim(p_event_type), ''), 'razorpay_webhook')
    );

    UPDATE public.referrals
       SET status = 'subscribed_paid',
           referred_business_id = COALESCE(referred_business_id, v_biz.id),
           referred_business_name = COALESCE(NULLIF(trim(v_biz.business_name), ''), referred_business_name),
           commission_amount = v_commission,
           total_commission_earned = COALESCE(total_commission_earned, 0) + v_commission,
           rewarded_months_count = v_next_month,
           last_plan = v_resolved_plan,
           credited_at = COALESCE(credited_at, now()),
           partner_notified_at = now()
     WHERE id = v_referral.id
     RETURNING * INTO v_referral;

    UPDATE public.partners
       SET total_earned = total_earned + v_commission,
           pending_payout = pending_payout + v_commission,
           updated_at = now()
     WHERE id = v_referral.partner_id
     RETURNING * INTO v_partner;

    v_did_credit := true;
    v_should_notify := true;
  END IF;

  SELECT COALESCE(SUM(amount), 0)
    INTO v_committed_payouts
    FROM public.payout_requests
   WHERE public.payout_requests.partner_id = v_partner.id
     AND public.payout_requests.status IN ('pending', 'paid');

  RETURN QUERY SELECT
    v_did_credit,
    v_should_notify,
    v_cap_reached,
    v_next_month,
    COALESCE(v_referral.last_plan, v_resolved_plan),
    v_partner.id,
    v_partner.email,
    v_partner.full_name,
    v_partner.referral_code,
    COALESCE(NULLIF(trim(v_referral.referred_business_name), ''), v_resolved_biz_name),
    v_commission,
    COALESCE(v_referral.total_commission_earned, v_referral.commission_amount),
    v_partner.total_earned,
    v_partner.pending_payout,
    GREATEST(0, v_partner.total_earned - v_committed_payouts);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_referral_commission_for_webhook(uuid, text, text, numeric, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_referral_commission_for_webhook(uuid, text, text, numeric, text, text) TO service_role;

-- 7. Update manual Admin Approval RPC to support recurring ledger & dynamic ₹50 / 50% pricing
CREATE OR REPLACE FUNCTION public.admin_verify_and_credit_referral(
  p_referral_id uuid,
  p_action text
)
RETURNS public.referrals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ref public.referrals%ROWTYPE;
  v_clean_action text;
  v_plan text := 'starter';
  v_commission numeric(12, 2);
  v_next_month integer;
BEGIN
  v_clean_action := lower(trim(COALESCE(p_action, '')));
  IF v_clean_action NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'Invalid referral action: %. Must be approve or reject.', p_action;
  END IF;

  SELECT *
    INTO v_ref
    FROM public.referrals
   WHERE id = p_referral_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referral record not found.';
  END IF;

  PERFORM set_config('zellonai.internal_partner_update', 'on', true);

  IF v_clean_action = 'approve' THEN
    IF v_ref.rewarded_months_count >= 5 THEN
      RAISE EXCEPTION 'Referral has already completed all 5 recurring reward months (5/5).';
    END IF;

    IF v_ref.referred_business_id IS NOT NULL THEN
      SELECT COALESCE(NULLIF(lower(trim(plan)), ''), 'starter')
        INTO v_plan
        FROM public.businesses
       WHERE id = v_ref.referred_business_id
       LIMIT 1;
    ELSIF v_ref.last_plan IS NOT NULL THEN
      v_plan := lower(trim(v_ref.last_plan));
    END IF;

    v_next_month := GREATEST(0, COALESCE(v_ref.rewarded_months_count, 0)) + 1;
    v_commission := public.compute_partner_recurring_commission(v_plan, NULL);

    INSERT INTO public.partner_commission_ledger (
      referral_id,
      partner_id,
      business_id,
      month_number,
      plan,
      amount_paid,
      commission_amount,
      razorpay_event_id,
      event_type
    )
    VALUES (
      v_ref.id,
      v_ref.partner_id,
      v_ref.referred_business_id,
      v_next_month,
      v_plan,
      CASE WHEN v_commission > 50 THEN 499 ELSE 99 END,
      v_commission,
      'admin_manual_' || v_ref.id::text || '_m' || v_next_month::text,
      'admin_manual_approval'
    );

    UPDATE public.referrals
       SET status = 'subscribed_paid',
           commission_amount = v_commission,
           total_commission_earned = COALESCE(total_commission_earned, 0) + v_commission,
           rewarded_months_count = v_next_month,
           last_plan = v_plan,
           credited_at = COALESCE(credited_at, now()),
           partner_notified_at = COALESCE(partner_notified_at, now())
     WHERE id = v_ref.id
     RETURNING * INTO v_ref;

    UPDATE public.partners
       SET total_earned = total_earned + v_commission,
           pending_payout = pending_payout + v_commission,
           updated_at = now()
     WHERE id = v_ref.partner_id;
  ELSE
    IF v_ref.status = 'rejected' THEN
      RAISE EXCEPTION 'Referral is already rejected.';
    END IF;

    IF v_ref.status = 'subscribed_paid' THEN
      UPDATE public.partners
         SET total_earned = GREATEST(0, total_earned - GREATEST(COALESCE(v_ref.total_commission_earned, 0), v_ref.commission_amount)),
             pending_payout = GREATEST(0, pending_payout - GREATEST(COALESCE(v_ref.total_commission_earned, 0), v_ref.commission_amount)),
             updated_at = now()
       WHERE id = v_ref.partner_id;
    END IF;

    UPDATE public.referrals
       SET status = 'rejected'
     WHERE id = v_ref.id
     RETURNING * INTO v_ref;
  END IF;

  RETURN v_ref;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_verify_and_credit_referral(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_verify_and_credit_referral(uuid, text) TO service_role;

NOTIFY pgrst, 'reload schema';
