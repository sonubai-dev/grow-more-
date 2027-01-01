import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyRestrictedCors,
  checkDistributedRateLimit,
  fetchWithTimeout,
  getClientIp,
  resolveCanonicalPlanAmountInr,
  verifySupabaseBearerUser,
} from '../../lib/server/security.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!applyRestrictedCors(req, res, 'POST,OPTIONS')) return;

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const rl = await checkDistributedRateLimit(`rzp_order:${getClientIp(req)}`, 10, 60_000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({ error: 'Too many checkout attempts. Please wait a moment.' });
  }

  const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';

  if (!keyId || !keySecret) {
    return res.status(400).json({
      error:
        'Razorpay Key ID or Secret is not configured in environment variables (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET).',
    });
  }

  const caller = await verifySupabaseBearerUser(req);
  if (!caller) {
    return res.status(401).json({ error: 'Unauthorized: Valid session token required.' });
  }

  const { currency = 'INR', plan = 'starter', businessId } = req.body || {};
  const normalizedCurrency = String(currency).trim().toUpperCase();
  if (normalizedCurrency !== 'INR') {
    return res.status(400).json({ error: 'Only INR currency is supported.' });
  }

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

  // Enforce server-side canonical pricing regardless of client-submitted amount
  const canonicalAmountInr = resolveCanonicalPlanAmountInr(plan);

  try {
    const authString = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const amountInPaise = canonicalAmountInr * 100;

    const response = await fetchWithTimeout('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authString}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: normalizedCurrency,
        receipt: `rcpt_${Date.now()}`,
        notes: {
          platform: 'ZellonAI',
          plan: String(plan || 'starter').toLowerCase(),
          businessId: typeof businessId === 'string' ? businessId.slice(0, 64) : '',
        },
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error('[Razorpay Order Error]:', data);
      return res.status(502).json({
        error: 'Unable to create payment order right now.',
      });
    }

    return res.json({
      ...data,
      keyId,
    });
  } catch (err: any) {
    console.error('Error creating Razorpay order:', err?.message || err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
