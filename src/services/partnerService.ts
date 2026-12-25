import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { toAppError } from '../lib/apiError';
import {
  PartnerCommissionLedgerEntry,
  PartnerDashboardData,
  PartnerPayoutRequest,
  PartnerProfile,
  PartnerReferral,
} from '../types';

export const PARTNER_COMMISSION_INR = 50;
export const GROWTH_COMMISSION_RATE = 0.5;
export const GROWTH_PLAN_COMMISSION_INR = 249.5;
export const MAX_RECURRING_MONTHS = 5;
export const MIN_PAYOUT_AMOUNT_INR = 200;

export function formatPartnerCurrency(amount: number): string {
  const num = Number(amount || 0);
  return Number.isInteger(num)
    ? num.toLocaleString('en-IN')
    : num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function calculateCommissionForPlan(plan?: string | null, amountPaidInr?: number | null): number {
  const cleanPaid =
    typeof amountPaidInr === 'number' && Number.isFinite(amountPaidInr) && amountPaidInr > 0
      ? Number(amountPaidInr.toFixed(2))
      : null;

  if (cleanPaid !== null && cleanPaid >= 400) {
    return Number((cleanPaid * GROWTH_COMMISSION_RATE).toFixed(2));
  }

  const normalized = String(plan || 'starter').toLowerCase();
  if (normalized.includes('growth') || normalized.includes('499') || normalized.includes('enterprise')) {
    const base = cleanPaid ?? (normalized.includes('enterprise') ? 1499 : 499);
    return Number((base * GROWTH_COMMISSION_RATE).toFixed(2));
  }

  return PARTNER_COMMISSION_INR;
}

export const PARTNER_SCHEMA_MISSING_MSG =
  'Partner database tables (public.partners) are not set up yet. Please apply migration 001_referral_partner_program.sql in your database SQL editor, then click Retry.';

export function isPartnerSchemaMissingError(err: unknown): boolean {
  if (!err) return false;
  const anyErr = err as { code?: string; message?: string };
  const code = String(anyErr.code || '');
  const msg = String(anyErr.message || err || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('schema cache') ||
    msg.includes('could not find the table') ||
    msg.includes('public.partners') ||
    msg.includes('relation "partners" does not exist')
  );
}

export function normalizeReferralCode(raw: string): string {
  return (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
}

export function generatePartnerReferralCode(nameOrEmail?: string): string {
  const baseSource = (nameOrEmail || 'PARTNER').split('@')[0];
  const prefix =
    baseSource
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'ZELLON';
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${randomDigits}`;
}

export function isValidUpiId(upiId: string): boolean {
  const trimmed = (upiId || '').trim();
  return /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(trimmed);
}

export function computeAvailableBalance(
  totalEarned: number,
  payoutRequests: Array<Pick<PartnerPayoutRequest, 'amount' | 'status'>>
): number {
  const committed = (payoutRequests || []).reduce((sum, req) => {
    if (req.status === 'pending' || req.status === 'paid') {
      return sum + Number(req.amount || 0);
    }
    return sum;
  }, 0);
  return Math.max(0, Number(totalEarned || 0) - committed);
}

export function buildPartnerReferralLink(referralCode: string): string {
  const code = normalizeReferralCode(referralCode);
  return `https://zellonai.online/?ref=${encodeURIComponent(code)}`;
}

export function buildPartnerWhatsAppShareUrl(referralCode: string, partnerName?: string): string {
  const link = buildPartnerReferralLink(referralCode);
  const intro = partnerName
    ? `Hi! ${partnerName} shared ZellonAI with you.`
    : 'Hi! Collect honest customer feedback for your shop with a single QR code.';
  const message =
    `${intro}\n\n` +
    `Apni shop/café/clinic ke liye Free QR Poster banwayein — har customer ko same do options milte hain: Google par review post karein ya seedha aapko private feedback bhejein.\n` +
    `14-Day Free Trial ke liye yahan signup karein:\n${link}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

function mapPartnerRow(
  row: any,
  payoutRequests: PartnerPayoutRequest[] = []
): PartnerProfile {
  const totalEarned = Number(row.total_earned || 0);
  const pendingPayout = Number(row.pending_payout || 0);
  const availableBalance =
    payoutRequests.length > 0
      ? computeAvailableBalance(totalEarned, payoutRequests)
      : Math.max(0, totalEarned - pendingPayout);

  return {
    id: row.id,
    userId: row.user_id,
    fullName: row.full_name || '',
    email: row.email || '',
    referralCode: row.referral_code,
    upiId: row.upi_id || null,
    totalEarned,
    pendingPayout,
    availableBalance,
    createdAt: row.created_at,
  };
}

function mapReferralRow(row: any): PartnerReferral {
  const status = row.status || 'signed_up';
  const commissionAmount = Number(row.commission_amount ?? PARTNER_COMMISSION_INR);
  const rewardedMonthsCount = Number(
    row.rewarded_months_count ?? (status === 'subscribed_paid' ? 1 : 0)
  );
  const totalCommissionEarned = Number(
    row.total_commission_earned ?? (status === 'subscribed_paid' ? commissionAmount : 0)
  );

  return {
    id: row.id,
    partnerId: row.partner_id,
    referredUserId: row.referred_user_id || null,
    referredBusinessId: row.referred_business_id || null,
    referredBusinessName: row.referred_business_name || 'New Business',
    status,
    commissionAmount,
    totalCommissionEarned,
    rewardedMonthsCount,
    lastPlan: row.last_plan || null,
    creditedAt: row.credited_at || null,
    createdAt: row.created_at,
  };
}

function mapLedgerRow(row: any): PartnerCommissionLedgerEntry {
  return {
    id: row.id,
    referralId: row.referral_id,
    partnerId: row.partner_id,
    businessId: row.business_id || null,
    monthNumber: Number(row.month_number || 1),
    plan: row.plan || 'starter',
    amountPaid: Number(row.amount_paid || 0),
    commissionAmount: Number(row.commission_amount || 0),
    createdAt: row.created_at,
  };
}

function mapPayoutRequestRow(row: any): PartnerPayoutRequest {
  return {
    id: row.id,
    partnerId: row.partner_id,
    amount: Number(row.amount || 0),
    upiId: row.upi_id || '',
    status: row.status || 'pending',
    createdAt: row.created_at,
    paidAt: row.paid_at || null,
  };
}

async function resolveAuthenticatedUserId(explicitUserId?: string): Promise<string | null> {
  if (explicitUserId) return explicitUserId;
  if (!isSupabaseConfigured) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session?.user?.id || null;
}

export async function getMyPartnerProfile(userId?: string): Promise<PartnerProfile | null> {
  if (!isSupabaseConfigured) return null;
  const uid = await resolveAuthenticatedUserId(userId);
  if (!uid) return null;

  const { data, error } = await supabase
    .from('partners')
    .select('*')
    .eq('user_id', uid)
    .maybeSingle();

  if (error) {
    console.warn('[PartnerService] Error loading partner profile:', error.message);
    if (isPartnerSchemaMissingError(error)) {
      throw new Error(PARTNER_SCHEMA_MISSING_MSG);
    }
    throw toAppError(error, 'Unable to update UPI ID right now. Please try again.');
  }
  if (!data) return null;

  const { data: payoutRows } = await supabase
    .from('payout_requests')
    .select('*')
    .eq('partner_id', data.id);

  const mappedPayouts = (payoutRows || []).map(mapPayoutRequestRow);
  return mapPartnerRow(data, mappedPayouts);
}

export async function createPartnerProfile(input: {
  userId: string;
  fullName?: string;
  email?: string;
  preferredCode?: string;
  upiId?: string;
}): Promise<PartnerProfile> {
  if (!isSupabaseConfigured) {
    throw new Error('Backend configuration is required for Partner accounts.');
  }

  const existing = await getMyPartnerProfile(input.userId);
  if (existing) return existing;

  const preferredNormalized = normalizeReferralCode(input.preferredCode || '');
  if (preferredNormalized && preferredNormalized.length < 3) {
    throw new Error('Referral code must be at least 3 alphanumeric characters.');
  }

  const cleanUpi = (input.upiId || '').trim();
  if (cleanUpi && !isValidUpiId(cleanUpi)) {
    throw new Error('Please enter a valid UPI ID (e.g. name@okicici) or leave it blank for now.');
  }

  let candidateCode = preferredNormalized || generatePartnerReferralCode(input.fullName || input.email);

  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await supabase
      .from('partners')
      .insert([
        {
          user_id: input.userId,
          full_name: (input.fullName || '').trim(),
          email: (input.email || '').trim(),
          referral_code: candidateCode,
          upi_id: cleanUpi || null,
        },
      ])
      .select()
      .single();

    if (!error && data) {
      return mapPartnerRow(data, []);
    }

    // Retry with a randomized code if referral_code collided (23505) and user didn't pick a custom one
    if (error?.code === '23505' && !preferredNormalized && attempt < 2) {
      candidateCode = generatePartnerReferralCode(input.fullName || input.email);
      continue;
    }

    if (error?.code === '23505') {
      throw new Error('That referral code is already taken. Please try another code.');
    }

    if (isPartnerSchemaMissingError(error)) {
      throw new Error(PARTNER_SCHEMA_MISSING_MSG);
    }

    throw new Error(error?.message || 'Unable to create partner profile.');
  }

  throw new Error('Unable to generate a unique referral code. Please try again.');
}

export async function getPartnerDashboardData(userId?: string): Promise<PartnerDashboardData | null> {
  if (!isSupabaseConfigured) return null;
  const uid = await resolveAuthenticatedUserId(userId);
  if (!uid) return null;

  const { data: partnerRow, error: partnerErr } = await supabase
    .from('partners')
    .select('*')
    .eq('user_id', uid)
    .maybeSingle();

  if (partnerErr) {
    if (isPartnerSchemaMissingError(partnerErr)) {
      throw new Error(PARTNER_SCHEMA_MISSING_MSG);
    }
    throw toAppError(partnerErr, 'Unable to load partner dashboard right now. Please try again.');
  }
  if (!partnerRow) return null;

  const [referralsRes, payoutsRes, ledgerRes] = await Promise.all([
    supabase
      .from('referrals')
      .select('*')
      .eq('partner_id', partnerRow.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('payout_requests')
      .select('*')
      .eq('partner_id', partnerRow.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('partner_commission_ledger')
      .select('*')
      .eq('partner_id', partnerRow.id)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  if (referralsRes.error) {
    throw toAppError(referralsRes.error, 'Unable to load referral history right now.');
  }
  if (payoutsRes.error) {
    throw toAppError(payoutsRes.error, 'Unable to load payout requests right now.');
  }

  const referrals = (referralsRes.data || []).map(mapReferralRow);
  const payoutRequests = (payoutsRes.data || []).map(mapPayoutRequestRow);
  const ledgerEntries = !ledgerRes.error ? (ledgerRes.data || []).map(mapLedgerRow) : [];
  const partner = mapPartnerRow(partnerRow, payoutRequests);

  const pendingPayout = payoutRequests
    .filter((p) => p.status === 'pending')
    .reduce((sum, p) => sum + p.amount, 0);

  return {
    partner: {
      ...partner,
      pendingPayout,
    },
    referrals,
    payoutRequests,
    ledgerEntries,
    stats: {
      totalSignups: referrals.length,
      activePaidBusinesses: referrals.filter((r) => r.status === 'subscribed_paid').length,
      totalEarned: partner.totalEarned,
      pendingPayout,
      availableBalance: partner.availableBalance,
    },
  };
}

export async function updatePartnerUpiId(partnerId: string, upiId: string): Promise<string> {
  if (!isSupabaseConfigured) {
    throw new Error('Backend database configuration is required.');
  }

  const trimmed = upiId.trim();
  if (!isValidUpiId(trimmed)) {
    throw new Error('Please enter a valid UPI ID (e.g. rahul@okicici or 9876543210@ybl).');
  }

  const { data, error } = await supabase
    .from('partners')
    .update({ upi_id: trimmed })
    .eq('id', partnerId)
    .select('upi_id')
    .single();

  if (error) {
    throw toAppError(error, 'Unable to update UPI ID right now. Please try again.');
  }

  return data?.upi_id || trimmed;
}

export async function requestPartnerPayout(upiId?: string): Promise<PartnerPayoutRequest> {
  if (!isSupabaseConfigured) {
    throw new Error('Backend database configuration is required.');
  }

  const trimmedUpi = (upiId || '').trim();
  if (trimmedUpi && !isValidUpiId(trimmedUpi)) {
    throw new Error('Please save a valid UPI ID before requesting a payout.');
  }

  const { data, error } = await supabase.rpc('request_partner_payout', {
    p_upi_id: trimmedUpi || null,
  });

  if (error) {
    throw toAppError(error, 'Unable to update UPI ID right now. Please try again.');
  }

  const payoutRequest = mapPayoutRequestRow(data);

  // Notify admin via Resend server endpoint (non-blocking if email delivery has an issue)
  try {
    const { data: sessionRes } = await supabase.auth.getSession();
    const accessToken = sessionRes?.session?.access_token;
    if (accessToken && payoutRequest.id) {
      const notifyRes = await fetch('/api/partner/payout-notify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ payoutRequestId: payoutRequest.id }),
      });

      if (!notifyRes.ok) {
        const errPayload = await notifyRes.json().catch(() => ({}));
        console.warn('[PartnerService] Admin payout email notification warning:', errPayload);
      }
    }
  } catch (notifyErr) {
    console.warn('[PartnerService] Admin payout notification failed:', notifyErr);
  }

  return payoutRequest;
}

/**
 * Records a free referral attribution (`status = 'signed_up'`) when a shopkeeper
 * signs up or creates a business using a partner's ?ref=PARTNER_CODE link.
 * Never throws so shopkeeper signup is never blocked if ref is a non-partner tag (e.g. qr_thankyou).
 */
export async function recordPartnerReferralOnSignup(params: {
  referralCode?: string;
  referredUserId?: string;
  businessId?: string;
  businessName?: string;
}): Promise<string | null> {
  if (!isSupabaseConfigured) return null;

  const cleanCode = normalizeReferralCode(params.referralCode || '');
  if (!cleanCode || !params.referredUserId) return null;

  try {
    const { data, error } = await supabase.rpc('register_referral_by_code', {
      p_referral_code: cleanCode,
      p_referred_user_id: params.referredUserId,
      p_business_id: params.businessId || null,
      p_business_name: params.businessName?.trim() || null,
    });

    if (error) {
      console.warn('[PartnerService] Referral registration notice:', error.message);
      return null;
    }

    return typeof data === 'string' ? data : null;
  } catch (err) {
    console.warn('[PartnerService] Could not register referral attribution:', err);
    return null;
  }
}
