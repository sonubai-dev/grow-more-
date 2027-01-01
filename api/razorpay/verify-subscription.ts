import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';
import {
  applyRestrictedCors,
  fetchWithTimeout,
  timingSafeHexEqual,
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

  const caller = await verifySupabaseBearerUser(req);
  if (!caller) {
    return res.status(401).json({ error: 'Unauthorized: Valid session token required.' });
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const { razorpay_subscription_id, razorpay_payment_id, razorpay_signature, businessId, plan } = req.body || {};

  if (
    typeof razorpay_subscription_id !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_signature !== 'string' ||
    !razorpay_subscription_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return res.status(400).json({ error: 'Missing or invalid subscription payment details.' });
  }

  if (!keySecret) {
    console.error('[verify-subscription] RAZORPAY_KEY_SECRET is not configured.');
    return res.status(500).json({ error: 'Payment verification service is unavailable.' });
  }

  try {
    // Razorpay Subscription verification formula: payment_id + "|" + subscription_id
    const payload = `${razorpay_payment_id}|${razorpay_subscription_id}`;
    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(payload)
      .digest('hex');

    if (!timingSafeHexEqual(expectedSignature, razorpay_signature)) {
      return res.status(400).json({ success: false, error: 'Invalid Razorpay signature.' });
    }

    // Server-side plan activation (never trust client DB updates for billing status)
    if (typeof businessId === 'string' && businessId.trim() && caller.serviceClient) {
      const { data: biz } = await caller.serviceClient
        .from('businesses')
        .select('owner_id')
        .eq('id', businessId.trim())
        .maybeSingle();

      if (!biz || biz.owner_id !== caller.userId) {
        return res.status(403).json({ error: 'Forbidden: Business does not belong to your account.' });
      }

      // Derive plan authoritatively from Razorpay Subscription (never trust client-supplied plan)
      let verifiedPlan: 'starter' | 'growth' | 'enterprise' = 'starter';
      const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '';
      const starterPlanId = process.env.RAZORPAY_PLAN_STARTER || 'plan_TZTMkUGhuBUCYl';
      const growthPlanId = process.env.RAZORPAY_PLAN_GROWTH || 'plan_TZTNpjDON3uJXQ';
      if (keyId) {
        const authStr = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const subRes = await fetchWithTimeout(`https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(razorpay_subscription_id)}`, {
          headers: { Authorization: `Basic ${authStr}` },
        });
        if (!subRes.ok) {
          return res.status(502).json({ error: 'Unable to confirm subscription details with payment gateway.' });
        }
        const subData = await subRes.json().catch(() => ({}));
        const rzpPlanId = String(subData?.plan_id || '');
        if (rzpPlanId === growthPlanId) {
          verifiedPlan = 'growth';
        } else if (rzpPlanId === starterPlanId) {
          verifiedPlan = 'starter';
        } else {
          return res.status(400).json({ error: 'Unrecognized Razorpay subscription plan.' });
        }
      } else {
        return res.status(500).json({ error: 'Payment verification configuration incomplete.' });
      }

      await caller.serviceClient
        .from('businesses')
        .update({
          plan: verifiedPlan,
          status: 'active',
          subscription_id: razorpay_subscription_id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', businessId.trim());
    }

    return res.json({ success: true, message: 'Subscription signature verified successfully.' });
  } catch (err: any) {
    console.error('Error verifying Razorpay subscription:', err?.message || err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
