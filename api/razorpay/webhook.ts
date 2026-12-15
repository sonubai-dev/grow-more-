import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import {
  calculateRecurringPartnerCommission,
  extractRazorpayPaymentAmountInr,
  extractRazorpayUniquePaymentId,
  formatInrAmount,
  isMandateVerificationCharge,
  MAX_RECURRING_COMMISSION_MONTHS,
  normalizePlanName,
} from '../../lib/server/partnerCommission.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

const supabaseUrl =
  process.env.VITE_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  'https://yrhyisgvjgvpogtawuze.supabase.co';
const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

const PLAN_MAP: Record<string, string> = {
  plan_TZTMkUGhuBUCYl: 'starter',
  plan_TZTNpjDON3uJXQ: 'growth',
};

const PAID_WEBHOOK_EVENTS = new Set([
  'order.paid',
  'payment.captured',
  'subscription.charged',
  'subscription.activated',
  'subscription.authenticated',
  'subscription.resumed',
]);

export function verifyRazorpayWebhookSignature(
  rawPayload: string,
  signature: string | undefined,
  secret: string
): boolean {
  if (!secret || !signature || !rawPayload) return false;
  try {
    const expectedHex = crypto.createHmac('sha256', secret).update(rawPayload).digest('hex');
    const expectedBuf = Buffer.from(expectedHex, 'utf8');
    const receivedBuf = Buffer.from(signature.trim(), 'utf8');
    if (expectedBuf.length !== receivedBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(expectedBuf, receivedBuf);
  } catch {
    return false;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPartnerEarnedEmailContent(params: {
  partnerName?: string;
  shopName: string;
  commissionAmount?: number;
  monthNumber?: number;
  plan?: string;
  availableBalance: number;
  totalEarned: number;
  partnerDashboardUrl?: string;
}): { subject: string; html: string } {
  const commission = Number(params.commissionAmount ?? 50);
  const commissionDisplay = formatInrAmount(commission);
  const availableDisplay = formatInrAmount(params.availableBalance);
  const totalEarnedDisplay = formatInrAmount(params.totalEarned);
  const monthNumber = Number(params.monthNumber || 1);
  const normalizedPlan = normalizePlanName(params.plan, commission > 50 ? 499 : 99);
  const planDisplay =
    normalizedPlan === 'growth'
      ? 'Growth Plan (₹499/mo • 50% share)'
      : normalizedPlan === 'enterprise'
        ? 'Enterprise Plan (50% share)'
        : 'Starter Plan (₹99/mo • ₹50 share)';
  const monthSuffix = monthNumber > 1 ? ` (Month ${monthNumber}/${MAX_RECURRING_COMMISSION_MONTHS})` : '';
  const dashboardUrl = params.partnerDashboardUrl || 'https://zellonai.online/partner';
  const greetingName = escapeHtml(params.partnerName?.trim() || 'Partner');
  const shopName = escapeHtml(params.shopName?.trim() || 'A referred shop');

  return {
    subject: `🎉 You just earned ₹${commissionDisplay} on ZellonAI!${monthSuffix}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 24px auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #059669 0%, #10b981 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
          <h1 style="margin: 0; font-size: 22px; font-weight: 800;">🎉 You just earned ₹${commissionDisplay}!</h1>
          <p style="margin: 6px 0 0; font-size: 13px; color: #d1fae5;">Recurring Commission • Month ${monthNumber} of ${MAX_RECURRING_COMMISSION_MONTHS}</p>
        </div>
        <div style="padding: 28px 24px; color: #1e293b;">
          <p style="margin: 0 0 12px; font-size: 16px; font-weight: 700;">Hi ${greetingName},</p>
          <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #475569;">
            Great news! <strong>${shopName}</strong> completed billing cycle <strong>Month ${monthNumber} of ${MAX_RECURRING_COMMISSION_MONTHS}</strong> using your referral link, and <strong>₹${commissionDisplay}</strong> has been credited to your Partner account.
          </p>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 24px;">
            <div style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px;">
              <span style="color: #64748b;">Subscribed Shop</span>
              <strong style="color: #0f172a;">${shopName}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px;">
              <span style="color: #64748b;">Plan &amp; Cycle</span>
              <strong style="color: #0f172a;">${escapeHtml(planDisplay)} (Month ${monthNumber}/${MAX_RECURRING_COMMISSION_MONTHS})</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px;">
              <span style="color: #64748b;">Commission Credited</span>
              <strong style="color: #059669;">+₹${commissionDisplay}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px;">
              <span style="color: #64748b;">Available Balance</span>
              <strong style="color: #4f46e5;">₹${availableDisplay}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 6px 0; font-size: 14px;">
              <span style="color: #64748b;">Lifetime Earnings</span>
              <strong style="color: #0f172a;">₹${totalEarnedDisplay}</strong>
            </div>
          </div>
          <div style="text-align: center; margin: 24px 0 8px;">
            <a href="${dashboardUrl}" style="display: inline-block; background: #4f46e5; color: #ffffff; padding: 13px 28px; border-radius: 10px; font-weight: 700; font-size: 14px; text-decoration: none;">
              Open Partner Dashboard →
            </a>
          </div>
        </div>
        <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px; text-align: center; font-size: 12px; color: #94a3b8;">
          ZellonAI 5-Month Partner Program • Request UPI payout once your available balance reaches ₹200.
        </div>
      </div>
    `,
  };
}

async function readRawBody(req: VercelRequest): Promise<string> {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer | string) => {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
  contextLabel: string;
}): Promise<void> {
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey || !params.to) {
    if (!resendApiKey) {
      console.warn(`[${params.contextLabel}] RESEND_API_KEY not configured; skipping email.`);
    }
    return;
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL || 'ZellonAI <onboarding@resend.dev>';
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: params.to,
        subject: params.subject,
        html: params.html,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error(`[${params.contextLabel}] Resend API error (${response.status}):`, data);
    } else {
      console.log(`[${params.contextLabel}] Email sent via Resend to ${params.to} (id=${data?.id || 'ok'})`);
    }
  } catch (err: any) {
    console.error(`[${params.contextLabel}] Network error sending Resend email:`, err?.message || err);
  }
}

async function processReferralCommission(params: {
  supabase: any;
  businessId?: string;
  ownerId?: string;
  ownerEmail?: string;
  businessName?: string;
  plan?: string;
  amountPaidInr?: number;
  externalPaymentId?: string | null;
  eventType?: string;
}): Promise<{
  credited: boolean;
  shouldNotify: boolean;
  monthNumber: number;
  plan: string;
  partnerEmail?: string;
  partnerName?: string;
  shopName: string;
  commissionAmount: number;
  totalEarned: number;
  availableBalance: number;
} | null> {
  const {
    supabase,
    businessId,
    ownerId,
    ownerEmail,
    businessName,
    plan,
    amountPaidInr,
    externalPaymentId,
    eventType,
  } = params;

  const normalizedPlan = normalizePlanName(plan, amountPaidInr);
  const expectedCommission = calculateRecurringPartnerCommission(normalizedPlan, amountPaidInr);

  // 1. Primary atomic path: SECURITY DEFINER RPC (handles concurrency, 5-month cap & ledger deduplication)
  const { data: rpcRows, error: rpcErr } = await supabase.rpc('claim_referral_commission_for_webhook', {
    p_business_id: businessId || null,
    p_owner_email: ownerEmail || null,
    p_plan: normalizedPlan,
    p_amount_paid: amountPaidInr || null,
    p_payment_id: externalPaymentId || null,
    p_event_type: eventType || 'razorpay_webhook',
  });

  if (!rpcErr && Array.isArray(rpcRows) && rpcRows.length > 0) {
    const row = rpcRows[0];
    return {
      credited: Boolean(row.credited),
      shouldNotify: Boolean(row.should_notify),
      monthNumber: Number(row.month_number || 1),
      plan: String(row.plan || normalizedPlan),
      partnerEmail: row.partner_email || '',
      partnerName: row.partner_name || 'Partner',
      shopName: row.business_name || businessName || 'A referred shop',
      commissionAmount: Number(row.commission_amount ?? expectedCommission),
      totalEarned: Number(row.total_earned ?? 0),
      availableBalance: Number(row.available_balance ?? 0),
    };
  }

  if (rpcErr && rpcErr.code !== '42883' && rpcErr.code !== 'PGRST202') {
    console.error('[Razorpay Webhook] RPC claim_referral_commission_for_webhook error:', rpcErr);
    return null;
  }

  // 2. Safe conditional fallback if Migration 005 RPC hasn't been deployed yet
  if (externalPaymentId) {
    const { data: existingLedger } = await supabase
      .from('partner_commission_ledger')
      .select('id')
      .eq('razorpay_event_id', externalPaymentId)
      .maybeSingle();

    if (existingLedger) {
      return null;
    }
  }

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const validBizUuid = businessId && uuidRegex.test(businessId) ? businessId : '';
  const validOwnerUuid = ownerId && uuidRegex.test(ownerId) ? ownerId : '';

  let referralQuery = supabase
    .from('referrals')
    .select('*')
    .in('status', ['signed_up', 'subscribed_paid']);

  if (validBizUuid && validOwnerUuid) {
    referralQuery = referralQuery.or(`referred_business_id.eq.${validBizUuid},referred_user_id.eq.${validOwnerUuid}`);
  } else if (validBizUuid) {
    referralQuery = referralQuery.eq('referred_business_id', validBizUuid);
  } else if (validOwnerUuid) {
    referralQuery = referralQuery.eq('referred_user_id', validOwnerUuid);
  } else {
    return null;
  }

  const { data: targetRef, error: findErr } = await referralQuery
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (findErr || !targetRef) {
    if (findErr) {
      console.warn('[Razorpay Webhook] Fallback referral lookup error:', findErr.message);
    }
    return null;
  }

  const currentMonths = Number(targetRef.rewarded_months_count || (targetRef.status === 'subscribed_paid' ? 1 : 0));
  if (currentMonths >= MAX_RECURRING_COMMISSION_MONTHS) {
    return null;
  }

  const nextMonth = currentMonths + 1;
  const nowIso = new Date().toISOString();
  const nextTotalForRef = Number(targetRef.total_commission_earned || 0) + expectedCommission;

  const { data: updatedRef, error: updateRefErr } = await supabase
    .from('referrals')
    .update({
      status: 'subscribed_paid',
      referred_business_id: targetRef.referred_business_id || businessId || null,
      referred_business_name: businessName || targetRef.referred_business_name || 'A referred shop',
      commission_amount: expectedCommission,
      total_commission_earned: nextTotalForRef,
      rewarded_months_count: nextMonth,
      last_plan: normalizedPlan,
      credited_at: targetRef.credited_at || nowIso,
      partner_notified_at: nowIso,
    })
    .eq('id', targetRef.id)
    .lt('rewarded_months_count', MAX_RECURRING_COMMISSION_MONTHS)
    .select()
    .maybeSingle();

  if (updateRefErr || !updatedRef) {
    if (updateRefErr) {
      console.error('[Razorpay Webhook] Failed updating referral cycle:', updateRefErr.message);
    }
    return null;
  }

  const { data: partnerRow, error: partnerFindErr } = await supabase
    .from('partners')
    .select('*')
    .eq('id', updatedRef.partner_id)
    .maybeSingle();

  if (partnerFindErr || !partnerRow) {
    console.error('[Razorpay Webhook] Could not load partner row for commission increment:', partnerFindErr);
    return null;
  }

  const nextTotalEarned = Number((Number(partnerRow.total_earned || 0) + expectedCommission).toFixed(2));
  const nextPendingPayout = Number((Number(partnerRow.pending_payout || 0) + expectedCommission).toFixed(2));

  const { error: partnerUpdateErr } = await supabase
    .from('partners')
    .update({
      total_earned: nextTotalEarned,
      pending_payout: nextPendingPayout,
    })
    .eq('id', partnerRow.id);

  if (partnerUpdateErr) {
    console.error('[Razorpay Webhook] Failed to increment partner balance:', partnerUpdateErr);
    return null;
  }

  return {
    credited: true,
    shouldNotify: true,
    monthNumber: nextMonth,
    plan: normalizedPlan,
    partnerEmail: partnerRow.email || '',
    partnerName: partnerRow.full_name || 'Partner',
    shopName: updatedRef.referred_business_name || businessName || 'A referred shop',
    commissionAmount: expectedCommission,
    totalEarned: nextTotalEarned,
    availableBalance: nextPendingPayout,
  };
}

async function persistWebhookLog(params: {
  supabase: any;
  eventType: string;
  payload: unknown;
  status: 'success' | 'failed';
  errorMessage?: string | null;
}): Promise<void> {
  try {
    await params.supabase.from('webhook_logs').insert([
      {
        event_type: params.eventType || 'unknown',
        payload:
          params.payload && typeof params.payload === 'object'
            ? params.payload
            : { raw: String(params.payload || '') },
        status: params.status,
        error_message: params.errorMessage || null,
      },
    ]);
  } catch (logErr: any) {
    console.warn('[Razorpay Webhook] Could not insert into webhook_logs:', logErr?.message);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET || '';
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    console.warn('[Razorpay Webhook] RAZORPAY_WEBHOOK_SECRET is unset; falling back to RAZORPAY_KEY_SECRET.');
  }

  if (!webhookSecret) {
    console.error('[Razorpay Webhook] Missing RAZORPAY_WEBHOOK_SECRET environment variable.');
    return res.status(500).json({ error: 'Webhook secret is not configured.' });
  }

  const razorpaySignature = req.headers['x-razorpay-signature'] as string | undefined;
  let rawPayload = '';

  try {
    rawPayload = await readRawBody(req);
  } catch (readErr: any) {
    console.error('[Razorpay Webhook] Failed to read raw request body:', readErr?.message || readErr);
    return res.status(400).json({ error: 'Unable to read request payload.' });
  }

  const supabase = supabaseServiceKey ? createClient(supabaseUrl, supabaseServiceKey) : null;

  // 1. Verify Razorpay cryptographic webhook signature strictly
  if (!verifyRazorpayWebhookSignature(rawPayload, razorpaySignature, webhookSecret)) {
    console.error('[Razorpay Webhook] Invalid or missing x-razorpay-signature header.');
    if (supabase) {
      let parsedPreview: any = { raw_preview: rawPayload.slice(0, 500) };
      try {
        parsedPreview = JSON.parse(rawPayload || '{}');
      } catch {}
      await persistWebhookLog({
        supabase,
        eventType: parsedPreview?.event || 'signature_failed',
        payload: parsedPreview,
        status: 'failed',
        errorMessage: 'Invalid or missing x-razorpay-signature header.',
      });
    }
    return res.status(400).json({ error: 'Invalid webhook signature.' });
  }

  let parsedEvent: any = {};
  try {
    parsedEvent = JSON.parse(rawPayload || '{}');
    const event = parsedEvent;
    const eventType: string = event.event || 'unknown';
    console.log(`[Razorpay Webhook] Verified and processing event: ${eventType}`);

    const payload = event.payload || {};
    const payment = payload?.payment?.entity;
    const order = payload?.order?.entity;
    const subscription = payload?.subscription?.entity;

    const notes = payment?.notes || order?.notes || subscription?.notes || {};
    const rawBusinessId = typeof notes.businessId === 'string' ? notes.businessId.trim() : '';
    const validBusinessId =
      rawBusinessId && rawBusinessId !== 'default_biz' && rawBusinessId !== 'test-business'
        ? rawBusinessId
        : '';
    let customerEmail: string =
      payment?.email || subscription?.customer_email || notes.customerEmail || '';

    const rawPlanId = subscription?.plan_id || notes.plan_id;
    const plan = PLAN_MAP[rawPlanId] || notes.plan || 'starter';

    if (!supabase) {
      console.error('[Razorpay Webhook] SUPABASE_SERVICE_ROLE_KEY is missing; skipping database updates.');
      return res.status(200).json({ status: 'ok', event: eventType, warning: 'Database service key missing' });
    }

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      console.warn('[Razorpay Webhook] SUPABASE_SERVICE_ROLE_KEY is unset; RLS may block webhook updates.');
    }

    const updateBusinessStatus = async (status: string, isActive: boolean, newPlan?: string) => {
      const updateData: Record<string, any> = {
        status,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      };
      if (newPlan) updateData.plan = newPlan;
      if (subscription?.id) updateData.subscription_id = subscription.id;

      if (validBusinessId) {
        const { data, error } = await supabase
          .from('businesses')
          .update(updateData)
          .eq('id', validBusinessId)
          .select('id, business_name, owner_id, email')
          .maybeSingle();

        if (error) {
          console.error(`[Razorpay Webhook] Failed updating business ${validBusinessId}:`, error.message);
        } else {
          console.log(`[Razorpay Webhook] Business ${validBusinessId} updated: status=${status}, plan=${newPlan || 'unchanged'}`);
        }
        return data || null;
      }

      if (customerEmail) {
        const { data, error } = await supabase
          .from('businesses')
          .update(updateData)
          .ilike('email', customerEmail.trim())
          .select('id, business_name, owner_id, email')
          .limit(1)
          .maybeSingle();

        if (error) {
          console.error(`[Razorpay Webhook] Failed updating business by email ${customerEmail}:`, error.message);
        } else {
          console.log(`[Razorpay Webhook] Business with email ${customerEmail} updated: status=${status}`);
        }
        return data || null;
      }

      return null;
    };

    if (PAID_WEBHOOK_EVENTS.has(eventType) || eventType === 'subscription.updated') {
      const updatedBiz = await updateBusinessStatus('active', true, plan);
      const resolvedBusinessId = updatedBiz?.id || validBusinessId;
      const resolvedShopName = updatedBiz?.business_name || notes.businessName || 'Your Business';
      if (!customerEmail && updatedBiz?.email) {
        customerEmail = updatedBiz.email;
      }

      // Trigger idempotent 5-month recurring Partner Commission (₹50 on ₹99, 50% on ₹499)
      if (PAID_WEBHOOK_EVENTS.has(eventType) && !isMandateVerificationCharge(eventType, payload)) {
        try {
          const amountPaidInr = extractRazorpayPaymentAmountInr(payload, plan);
          const externalPaymentId = extractRazorpayUniquePaymentId(eventType, payload);
          const commissionResult = await processReferralCommission({
            supabase,
            businessId: resolvedBusinessId || undefined,
            ownerId: updatedBiz?.owner_id || undefined,
            ownerEmail: customerEmail || undefined,
            businessName: resolvedShopName,
            plan,
            amountPaidInr,
            externalPaymentId,
            eventType,
          });

          if (commissionResult?.shouldNotify && commissionResult.partnerEmail) {
            const appOrigin = (process.env.APP_URL || 'https://zellonai.online').replace(/\/+$/, '');
            const emailContent = buildPartnerEarnedEmailContent({
              partnerName: commissionResult.partnerName,
              shopName: commissionResult.shopName,
              commissionAmount: commissionResult.commissionAmount,
              monthNumber: commissionResult.monthNumber,
              plan: commissionResult.plan,
              availableBalance: commissionResult.availableBalance,
              totalEarned: commissionResult.totalEarned,
              partnerDashboardUrl: `${appOrigin}/partner`,
            });

            await sendResendEmail({
              to: commissionResult.partnerEmail,
              subject: emailContent.subject,
              html: emailContent.html,
              contextLabel: 'Partner Commission Email',
            });
          }
        } catch (commissionErr: any) {
          console.error('[Razorpay Webhook] Error processing partner referral commission:', commissionErr?.message || commissionErr);
        }
      }

      // Send subscription confirmation email to shopkeeper
      if (customerEmail) {
        const planDisplay =
          plan === 'starter'
            ? 'Starter (₹99)'
            : plan === 'enterprise'
              ? 'Enterprise Plan'
              : 'Growth (₹499)';
        const amountDisplay =
          plan === 'starter'
            ? '₹99 / month'
            : plan === 'enterprise'
              ? 'Custom'
              : '₹499 / month';
        const appOrigin = (process.env.APP_URL || 'https://zellonai.online').replace(/\/+$/, '');

        await sendResendEmail({
          to: customerEmail,
          subject: `🎉 Subscription Activated: ${planDisplay} is now Live!`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
              <h2 style="color: #4f46e5;">🎉 Subscription Activated!</h2>
              <p>Your subscription to <strong>${planDisplay}</strong> (${amountDisplay}) for <strong>${resolvedShopName}</strong> has been verified and is now live.</p>
              <p>Your Google 5-Star Review Funnel, QR stand gateway, and private negative review shielding are running 24/7 without interruption.</p>
              <div style="margin: 24px 0;">
                <a href="${appOrigin}/dashboard" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold;">Open Dashboard &rarr;</a>
              </div>
              <p style="font-size: 12px; color: #64748b;">Need help? Contact support at help.solita@gmail.com</p>
            </div>
          `,
          contextLabel: 'Razorpay Webhook Customer Email',
        });
      }
    } else if (eventType === 'subscription.paused') {
      await updateBusinessStatus('paused', true);
    } else if (eventType === 'subscription.cancelled') {
      await updateBusinessStatus('cancelled', false);
    } else if (eventType === 'payment.failed') {
      console.warn(`[Razorpay Webhook] Payment failed for ${customerEmail || validBusinessId || 'unknown'}`);
    } else if (eventType === 'subscription.pending') {
      console.log(`[Razorpay Webhook] Subscription pending for ${customerEmail || validBusinessId || 'unknown'}`);
    } else {
      console.log(`[Razorpay Webhook] Unhandled event type: ${eventType}`);
    }

    await persistWebhookLog({
      supabase,
      eventType,
      payload: event,
      status: 'success',
    });

    return res.status(200).json({ status: 'ok', event: eventType, received: true });
  } catch (err: any) {
    console.error('[Razorpay Webhook] Handler error:', err?.message || err);
    if (supabase) {
      await persistWebhookLog({
        supabase,
        eventType: parsedEvent?.event || 'handler_error',
        payload: parsedEvent && Object.keys(parsedEvent).length > 0 ? parsedEvent : { raw: rawPayload.slice(0, 500) },
        status: 'failed',
        errorMessage: err?.message || 'Internal Server Error',
      });
    }
    return res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
}
