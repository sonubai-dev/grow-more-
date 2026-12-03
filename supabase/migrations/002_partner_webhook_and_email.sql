-- ============================================================================
-- ZellonAI Partner Program — Incremental Migration 002
-- Safe to run if 001_referral_partner_program.sql was already applied.
-- Adds idempotent webhook notification tracking & reconciles pending_payout
-- to track unpaid available earnings (+50 on earn, -amount on payout request).
-- ============================================================================

ALTER TABLE public.referrals
  ADD COLUMN IF NOT EXISTS partner_notified_at timestamptz;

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
