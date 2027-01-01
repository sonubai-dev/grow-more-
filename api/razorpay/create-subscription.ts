import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyRestrictedCors,
  checkDistributedRateLimit,
  fetchWithTimeout,
  getClientIp,
  verifySupabaseBearerUser,
} from '../../lib/server/security.js';

const RAZORPAY_PLANS: Record<string, string> = {
  starter: process.env.RAZORPAY_PLAN_STARTER || 'plan_TZTMkUGhuBUCYl',
  growth: process.env.RAZORPAY_PLAN_GROWTH || 'plan_TZTNpjDON3uJXQ',
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!applyRestrictedCors(req, res, 'POST,OPTIONS')) return;

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const rl = await checkDistributedRateLimit(`rzp_sub:${getClientIp(req)}`, 10, 60_000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({ error: 'Too many subscription attempts. Please wait a moment.' });
  }

  const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';

  const caller = await verifySupabaseBearerUser(req);
  if (!caller) {
    return res.status(401).json({ error: 'Unauthorized: Valid session token required.' });
  }

  const { plan = 'starter', businessId } = req.body || {};
  const normalizedPlan = String(plan || 'starter').trim().toLowerCase();

  if (typeof businessId === 'string' && businessId.trim() && caller.serviceClient) {
    const { data: biz } = await caller.serviceClient
      .from('businesses')
      .select('owner_id')
      .eq('id', businessId.trim())
      .maybeSingle();
    if (!biz || biz.owner_id !== caller.userId) {
      return res.status(403).json({ error: 'Forbidden: Business does not belong to your account.' });
    }
  }

  if (!keyId || !keySecret) {
    return res.status(400).json({
      error:
        'Razorpay Key ID or Secret is not configured in environment variables (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET).',
    });
  }

  try {
    const planId = RAZORPAY_PLANS[normalizedPlan] || RAZORPAY_PLANS.starter;

    // 14 days free trial -> AutoPay starts after 14 days
    const trialDays = 14;
    const startAt = Math.floor(Date.now() / 1000) + trialDays * 24 * 60 * 60;
    const authString = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    const response = await fetchWithTimeout('https://api.razorpay.com/v1/subscriptions', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authString}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        plan_id: planId,
        total_count: 120,
        quantity: 1,
        start_at: startAt,
        customer_notify: 1,
        notes: {
          platform: 'ZellonAI',
          plan: normalizedPlan,
          businessId: typeof businessId === 'string' ? businessId.slice(0, 64) : '',
        },
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error('[Razorpay Subscription Error]:', data);
      return res.status(502).json({
        error: 'Unable to create subscription right now.',
      });
    }

    return res.json({
      ...data,
      keyId,
    });
  } catch (err: any) {
    console.error('Error creating Razorpay subscription:', err?.message || err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
