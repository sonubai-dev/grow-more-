import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { applyRestrictedCors } from '../../lib/server/security.js';

const supabaseUrl =
  process.env.VITE_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  'https://yrhyisgvjgvpogtawuze.supabase.co';
const supabaseAnonKey =
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlyaHlpc2d2amd2cG9ndGF3dXplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ1NDkzNjUsImV4cCI6MjExMDEyNTM2NX0.IzfqGOmDAkD6LjErqdaZCVrcCRBAg4ujOjGrcmt7S7g';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildAdminPayoutRequestEmailContent(params: {
  partnerName: string;
  partnerEmail: string;
  referralCode?: string;
  upiId: string;
  amount: number;
  payoutRequestId: string;
  createdAt?: string;
}): { subject: string; html: string } {
  const rawName = params.partnerName?.trim() || 'ZellonAI Partner';
  const rawUpi = params.upiId.trim();
  const safeName = escapeHtml(rawName);
  const safeEmail = escapeHtml(params.partnerEmail?.trim() || 'Not provided');
  const safeCode = escapeHtml(params.referralCode?.trim() || '—');
  const safeUpi = escapeHtml(rawUpi);
  const safeRequestId = escapeHtml(params.payoutRequestId);
  const amount = Number(params.amount || 0);
  const createdStr = params.createdAt
    ? new Date(params.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
    : new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  return {
    subject: `💸 Partner Payout Request: ₹${amount} — ${rawName} (${rawUpi})`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 24px auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #0f172a 0%, #312e81 100%); padding: 26px 24px; text-align: center; color: #ffffff;">
          <h1 style="margin: 0; font-size: 21px; font-weight: 800;">💸 New Partner Payout Request</h1>
          <p style="margin: 6px 0 0; font-size: 13px; color: #c7d2fe;">Manual UPI Settlement Required</p>
        </div>
        <div style="padding: 28px 24px; color: #1e293b;">
          <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #475569;">
            A Student / Freelancer Partner has requested a payout from their ZellonAI Partner balance. Pay via UPI and mark this request as <code>paid</code> in Supabase.
          </p>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 20px;">
            <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px;">
              <span style="color: #64748b;">Partner Name</span>
              <strong style="color: #0f172a;">${safeName}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px;">
              <span style="color: #64748b;">Partner Email</span>
              <strong style="color: #0f172a;">${safeEmail}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px;">
              <span style="color: #64748b;">Referral Code</span>
              <strong style="color: #4f46e5; font-family: monospace;">${safeCode}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px;">
              <span style="color: #64748b;">UPI ID</span>
              <strong style="color: #0f172a; font-family: monospace;">${safeUpi}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e2e8f0; font-size: 15px;">
              <span style="color: #64748b;">Requested Amount</span>
              <strong style="color: #059669;">₹${amount}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 8px 0 0; font-size: 12px;">
              <span style="color: #64748b;">Request ID / Time (IST)</span>
              <span style="color: #475569; font-family: monospace;">${safeRequestId} • ${createdStr}</span>
            </div>
          </div>
        </div>
        <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 14px; text-align: center; font-size: 12px; color: #94a3b8;">
          ZellonAI Partner Program Admin Alert
        </div>
      </div>
    `,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!applyRestrictedCors(req, res, 'POST,OPTIONS')) return;

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const resendApiKey = process.env.RESEND_API_KEY || '';
  if (!resendApiKey) {
    console.error('[Partner Payout Notify] RESEND_API_KEY is not configured.');
    return res.status(500).json({ error: 'RESEND_API_KEY is not configured.' });
  }

  const adminEmail =
    process.env.ADMIN_EMAIL?.trim() ||
    process.env.VITE_ADMIN_EMAILS?.split(',')[0]?.trim() ||
    'help.solita@gmail.com';
  if (!process.env.ADMIN_EMAIL) {
    console.warn(`[Partner Payout Notify] ADMIN_EMAIL is unset; falling back to ${adminEmail}`);
  }

  const authHeader = req.headers.authorization || '';
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!accessToken) {
    return res.status(401).json({ error: 'Unauthorized: Missing bearer token.' });
  }

  const { payoutRequestId } = req.body || {};
  if (!payoutRequestId || typeof payoutRequestId !== 'string') {
    return res.status(400).json({ error: 'Missing required payoutRequestId.' });
  }

  try {
    // Verify caller identity against Supabase Auth
    const authClient = createClient(supabaseUrl, supabaseAnonKey);
    const { data: userData, error: authErr } = await authClient.auth.getUser(accessToken);
    if (authErr || !userData?.user) {
      console.error('[Partner Payout Notify] Invalid auth token:', authErr?.message);
      return res.status(401).json({ error: 'Unauthorized: Invalid session token.' });
    }

    // Use service role if available, otherwise caller's scoped JWT (allowed by partner RLS)
    const dbClient = supabaseServiceKey
      ? createClient(supabaseUrl, supabaseServiceKey)
      : createClient(supabaseUrl, supabaseAnonKey, {
          global: {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        });

    const { data: payoutRow, error: payoutErr } = await dbClient
      .from('payout_requests')
      .select('*')
      .eq('id', payoutRequestId.trim())
      .maybeSingle();

    if (payoutErr || !payoutRow) {
      console.error('[Partner Payout Notify] Payout request lookup failed:', payoutErr?.message);
      return res.status(404).json({ error: 'Payout request not found.' });
    }

    const { data: partnerRow, error: partnerErr } = await dbClient
      .from('partners')
      .select('*')
      .eq('id', payoutRow.partner_id)
      .maybeSingle();

    if (partnerErr || !partnerRow) {
      console.error('[Partner Payout Notify] Partner lookup failed:', partnerErr?.message);
      return res.status(404).json({ error: 'Partner profile not found.' });
    }

    if (partnerRow.user_id !== userData.user.id) {
      return res.status(403).json({ error: 'Forbidden: Payout request does not belong to caller.' });
    }

    const emailContent = buildAdminPayoutRequestEmailContent({
      partnerName: partnerRow.full_name || userData.user.user_metadata?.full_name || 'Partner',
      partnerEmail: partnerRow.email || userData.user.email || '',
      referralCode: partnerRow.referral_code,
      upiId: payoutRow.upi_id,
      amount: Number(payoutRow.amount || 0),
      payoutRequestId: payoutRow.id,
      createdAt: payoutRow.created_at,
    });

    const fromEmail = process.env.RESEND_FROM_EMAIL || 'ZellonAI Alerts <onboarding@resend.dev>';
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [adminEmail],
        subject: emailContent.subject,
        html: emailContent.html,
      }),
    });

    const resendData = await resendRes.json().catch(() => ({}));
    if (!resendRes.ok) {
      console.error(`[Partner Payout Notify] Resend error (${resendRes.status}):`, resendData);
      return res.status(resendRes.status).json({
        error: resendData?.message || 'Failed to send admin payout email via Resend.',
      });
    }

    console.log(`[Partner Payout Notify] Admin notified at ${adminEmail} for request ${payoutRow.id}`);
    return res.status(200).json({ success: true, id: resendData?.id });
  } catch (err: any) {
    console.error('[Partner Payout Notify] Unexpected error:', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Internal Server Error' });
  }
}
