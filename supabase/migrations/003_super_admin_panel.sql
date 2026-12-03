-- ============================================================================
-- ZellonAI Super Admin Panel Migration
-- Migration: 003_super_admin_panel.sql
--
-- Adds:
--   1. profiles.is_admin flag for DB-backed admin verification
--   2. payout_requests.utr_number column for UPI transaction tracking
--   3. webhook_logs table for Razorpay event auditing
--   4. admin_audit_logs table for manual plan overrides & admin actions
--   5. Atomic SECURITY DEFINER RPCs:
--      - admin_verify_and_credit_referral(p_referral_id, p_action)
--      - admin_mark_payout_paid(p_payout_id, p_utr_number)
--   6. Reconciles request_partner_payout so pending_payout reflects unpaid owed
--      balance until admin marks payout_requests.status = 'paid'
-- ============================================================================

-- 1. Admin flag on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;

-- 2. UTR Number on payout_requests
ALTER TABLE public.payout_requests
  ADD COLUMN IF NOT EXISTS utr_number text;

-- 3. Razorpay Webhook Logs Table
CREATE TABLE IF NOT EXISTS public.webhook_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL CHECK (status IN ('success', 'failed')),
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_created_at
  ON public.webhook_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_status
  ON public.webhook_logs (status, created_at DESC);

ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;
-- No public/authenticated select policies: strictly readable/writable via service_role

-- 4. Admin Audit Logs Table (manual plan overrides, referral reviews, payouts)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid,
  admin_email text NOT NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
  ON public.admin_audit_logs (created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- 5. Keep pending_payout intact on payout_requests insert; deduct when admin marks paid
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
         updated_at = now()
   WHERE id = v_partner.id;

  RETURN v_request;
END;
$$;

-- 6. Atomic Admin RPC: Manually Approve & Credit ₹50 OR Reject a Referral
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
    IF v_ref.status = 'subscribed_paid' THEN
      RAISE EXCEPTION 'Referral is already marked subscribed_paid and credited.';
    END IF;

    UPDATE public.referrals
       SET status = 'subscribed_paid',
           credited_at = COALESCE(credited_at, now()),
           partner_notified_at = COALESCE(partner_notified_at, now())
     WHERE id = v_ref.id
     RETURNING * INTO v_ref;

    UPDATE public.partners
       SET total_earned = total_earned + v_ref.commission_amount,
           pending_payout = pending_payout + v_ref.commission_amount,
           updated_at = now()
     WHERE id = v_ref.partner_id;
  ELSE
    -- Reject referral; if it was previously credited, safely reverse unpaid balance
    IF v_ref.status = 'rejected' THEN
      RAISE EXCEPTION 'Referral is already rejected.';
    END IF;

    IF v_ref.status = 'subscribed_paid' THEN
      UPDATE public.partners
         SET total_earned = GREATEST(0, total_earned - v_ref.commission_amount),
             pending_payout = GREATEST(0, pending_payout - v_ref.commission_amount),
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

-- 7. Atomic Admin RPC: Mark Payout Request as Paid with UTR & Deduct Partner Pending Payout
CREATE OR REPLACE FUNCTION public.admin_mark_payout_paid(
  p_payout_id uuid,
  p_utr_number text
)
RETURNS TABLE (
  payout_id uuid,
  partner_id uuid,
  partner_name text,
  partner_email text,
  upi_id text,
  amount numeric,
  utr_number text,
  paid_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payout public.payout_requests%ROWTYPE;
  v_partner public.partners%ROWTYPE;
  v_clean_utr text;
BEGIN
  v_clean_utr := trim(COALESCE(p_utr_number, ''));
  IF char_length(v_clean_utr) < 4 THEN
    RAISE EXCEPTION 'A valid UPI Transaction ID / UTR number is required.';
  END IF;

  SELECT *
    INTO v_payout
    FROM public.payout_requests
   WHERE id = p_payout_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payout request not found.';
  END IF;

  IF v_payout.status = 'paid' THEN
    RAISE EXCEPTION 'Payout request is already marked as paid.';
  END IF;

  PERFORM set_config('zellonai.internal_partner_update', 'on', true);

  UPDATE public.payout_requests
     SET status = 'paid',
         utr_number = v_clean_utr,
         paid_at = now()
   WHERE id = v_payout.id
   RETURNING * INTO v_payout;

  UPDATE public.partners
     SET pending_payout = GREATEST(0, pending_payout - v_payout.amount),
         updated_at = now()
   WHERE id = v_payout.partner_id
   RETURNING * INTO v_partner;

  RETURN QUERY SELECT
    v_payout.id,
    v_partner.id,
    v_partner.full_name,
    v_partner.email,
    v_payout.upi_id,
    v_payout.amount,
    v_payout.utr_number,
    v_payout.paid_at;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_mark_payout_paid(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_mark_payout_paid(uuid, text) TO service_role;

NOTIFY pgrst, 'reload schema';
