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
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, businessId, plan } = req.body || {};

  if (
    typeof razorpay_order_id !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_signature !== 'string' ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return res.status(400).json({ error: 'Missing or invalid order payment details.' });
  }

  if (!keySecret) {
    console.error('[verify-payment] RAZORPAY_KEY_SECRET is not configured.');
    return res.status(500).json({ error: 'Payment verification service is unavailable.' });
  }

  try {
    const payload = `${razorpay_order_id}|${razorpay_payment_id}`;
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

      // Derive plan authoritatively from Razorpay Order (never trust client-supplied plan)
      let verifiedPlan: 'starter' | 'growth' | 'enterprise' = 'starter';
      const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '';
      if (keyId) {
        const authStr = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const orderRes = await fetchWithTimeout(`https://api.razorpay.com/v1/orders/${encodeURIComponent(razorpay_order_id)}`, {
          headers: { Authorization: `Basic ${authStr}` },
        });
        if (!orderRes.ok) {
          return res.status(502).json({ error: 'Unable to confirm order details with payment gateway.' });
        }
        const orderData = await orderRes.json().catch(() => ({}));
        const amountPaise = Number(orderData?.amount || 0);
        if (amountPaise >= 149900) {
          verifiedPlan = 'enterprise';
        } else if (amountPaise >= 49900) {
          verifiedPlan = 'growth';
        } else if (amountPaise >= 9900) {
          verifiedPlan = 'starter';
        } else {
          return res.status(400).json({ error: 'Verified payment amount does not match any active plan.' });
        }
      } else {
        return res.status(500).json({ error: 'Payment verification configuration incomplete.' });
      }

      await caller.serviceClient
        .from('businesses')
        .update({
          plan: verifiedPlan,
          status: 'active',
          subscription_id: razorpay_order_id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', businessId.trim());
    }

    return res.json({ success: true, message: 'Payment verified successfully.' });
  } catch (err: any) {
    console.error('Error verifying Razorpay payment:', err?.message || err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
