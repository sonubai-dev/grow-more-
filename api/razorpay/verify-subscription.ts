import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';
import { applyRestrictedCors, timingSafeHexEqual } from '../../lib/server/security.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!applyRestrictedCors(req, res, 'POST,OPTIONS')) return;

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const { razorpay_subscription_id, razorpay_payment_id, razorpay_signature } = req.body || {};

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
    return res.status(500).json({ error: 'RAZORPAY_KEY_SECRET is not configured in environment variables.' });
  }

  try {
    // Razorpay Subscription verification formula: payment_id + "|" + subscription_id
    const payload = `${razorpay_payment_id}|${razorpay_subscription_id}`;
    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(payload)
      .digest('hex');

    if (timingSafeHexEqual(expectedSignature, razorpay_signature)) {
      return res.json({ success: true, message: 'Subscription signature verified successfully.' });
    }
    return res.status(400).json({ success: false, error: 'Invalid Razorpay signature.' });
  } catch (err: any) {
    console.error('Error verifying Razorpay subscription:', err);
    return res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
}
