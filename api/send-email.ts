import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyRestrictedCors,
  checkDistributedRateLimit,
  fetchWithTimeout,
  getClientIp,
  getServerSupabaseConfig,
  isValidEmailAddress,
  verifySupabaseBearerUser,
} from '../lib/server/security.js';
import { createClient } from '@supabase/supabase-js';
import { escapeHtml, getAllowedAdminEmailsFromEnv } from '../lib/server/adminAuth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!applyRestrictedCors(req, res, 'POST,OPTIONS')) return;

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const rl = await checkDistributedRateLimit(`send_email:${getClientIp(req)}`, 10, 60_000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({ error: 'Rate limit exceeded for email notifications.' });
  }

  const resendApiKey = process.env.RESEND_API_KEY || '';
  const defaultFromEmail =
    process.env.RESEND_FROM_EMAIL || 'ZellonAI Alerts <onboarding@resend.dev>';

  if (!resendApiKey) {
    console.error('[send-email] RESEND_API_KEY is missing.');
    return res.status(500).json({ error: 'Email service is temporarily unavailable.' });
  }

  try {
    const body = req.body || {};

    // Public verified mode strictly for real 1-3★ feedback alerts (no client-controlled to/html)
    if (body.mode === 'negative_review_alert') {
      const businessId = typeof body.businessId === 'string' ? body.businessId.trim() : '';
      const feedbackId = typeof body.feedbackId === 'string' ? body.feedbackId.trim() : '';
      if (!businessId || !feedbackId) {
        return res.status(400).json({ error: 'Missing businessId or feedbackId.' });
      }
      const { url, serviceKey } = getServerSupabaseConfig();
      if (!url || !serviceKey) {
        return res.status(500).json({ error: 'Email alert service is temporarily unavailable.' });
      }
      const serviceClient = createClient(url, serviceKey);
      const { data: fb } = await serviceClient
        .from('feedback')
        .select('id, business_id, rating, comment, customer_name, customer_email, customer_phone')
        .eq('id', feedbackId)
        .eq('business_id', businessId)
        .maybeSingle();

      if (!fb || Number(fb.rating) > 3) {
        return res.status(404).json({ error: 'Eligible feedback record not found.' });
      }

      const { data: biz } = await serviceClient
        .from('businesses')
        .select('business_name, email, plan, status')
        .eq('id', businessId)
        .maybeSingle();

      const planLower = String(biz?.plan || '').toLowerCase();
      const statusLower = String(biz?.status || '').toLowerCase();
      const isEligiblePlan =
        (planLower.includes('growth') || planLower.includes('enterprise') || planLower.includes('499')) &&
        !['trial', 'suspended', 'cancelled', 'paused'].includes(statusLower);

      if (!biz?.email || !isEligiblePlan) {
        return res.status(403).json({ error: 'Low-rating alerts require an active Growth or Enterprise plan.' });
      }

      const safeBizName = escapeHtml(biz.business_name || 'Your Business');
      const safeComment = escapeHtml(fb.comment || 'No written message provided.');
      const safeName = escapeHtml(fb.customer_name || 'Anonymous Customer');
      const safeEmail = escapeHtml(fb.customer_email || 'Not provided');
      const safePhone = escapeHtml(fb.customer_phone || 'Not provided');
      const stars = '⭐'.repeat(Math.max(1, Math.min(3, Number(fb.rating) || 1)));
      const alertHtml = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 24px auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #fecaca;">
          <div style="background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%); padding: 24px; text-align: center; color: #fff;">
            <h1 style="margin: 0; font-size: 20px;">New Private Feedback (${Number(fb.rating)}★)</h1>
          </div>
          <div style="padding: 24px; color: #1e293b; font-size: 14px; line-height: 1.6;">
            <p><strong>${safeBizName}</strong> received private feedback (${stars}):</p>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; font-style: italic;">"${safeComment}"</div>
            <p style="margin-top: 16px;"><strong>Name:</strong> ${safeName}<br/><strong>Email:</strong> ${safeEmail}<br/><strong>Phone:</strong> ${safePhone}</p>
            <p style="margin-top: 20px;"><a href="https://zellonai.online/dashboard/feedback" style="display:inline-block;background:#dc2626;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:700;">View in Dashboard</a></p>
          </div>
        </div>`;

      const alertRes = await fetchWithTimeout('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: defaultFromEmail,
          to: [biz.email],
          subject: `New ${Number(fb.rating)}-Star Private Feedback for ${biz.business_name || 'Your Business'}`,
          html: alertHtml,
        }),
      });
      const alertData = await alertRes.json().catch(() => ({}));
      if (!alertRes.ok) {
        console.error('[send-email] Negative alert Resend error:', alertData);
        return res.status(502).json({ error: 'Unable to send alert email right now.' });
      }
      return res.status(200).json({ id: alertData?.id || 'sent', success: true });
    }

    // Require authenticated Supabase user session — closes open email relay
    const caller = await verifySupabaseBearerUser(req);
    if (!caller) {
      return res.status(401).json({ error: 'Unauthorized: Valid session token required.' });
    }

    const { to, subject, html, text } = body;

    if (!to || typeof subject !== 'string' || typeof html !== 'string') {
      return res.status(400).json({ error: 'Missing or invalid fields: to, subject, html' });
    }

    const cleanSubject = subject.trim();
    if (!cleanSubject || cleanSubject.length > 200) {
      return res.status(400).json({ error: 'Subject must be between 1 and 200 characters.' });
    }

    if (!html.trim() || html.length > 65_536) {
      return res.status(400).json({ error: 'Email HTML body exceeds size limits.' });
    }

    const recipients = (Array.isArray(to) ? to : [to])
      .map((r) => String(r || '').trim().toLowerCase());
    if (recipients.length === 0 || recipients.length > 2 || !recipients.every(isValidEmailAddress)) {
      return res.status(400).json({ error: 'Valid recipient email(s) required (max 2).' });
    }

    // Prevent authenticated users from using our relay to spam arbitrary third-party recipients
    const adminEmails = new Set(getAllowedAdminEmailsFromEnv());
    const callerIsAdmin = adminEmails.has(caller.email);
    if (!callerIsAdmin) {
      const allowedRecipients = new Set<string>([caller.email, ...adminEmails]);
      if (caller.serviceClient) {
        const { data: bizRows } = await caller.serviceClient
          .from('businesses')
          .select('email')
          .eq('owner_id', caller.userId);
        (bizRows || []).forEach((b: any) => {
          if (b?.email) allowedRecipients.add(String(b.email).trim().toLowerCase());
        });
      }
      const unauthorizedRecipient = recipients.find((r) => !allowedRecipients.has(r));
      if (unauthorizedRecipient) {
        return res.status(403).json({
          error: 'Forbidden: You can only send notifications to your own verified business email.',
        });
      }
    }

    const safeText = typeof text === 'string' ? text.slice(0, 16_384) : undefined;
    const sendPayload = {
      from: defaultFromEmail,
      to: recipients,
      subject: cleanSubject,
      html,
      text: safeText,
    };

    let response = await fetchWithTimeout('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(sendPayload),
    });

    let data = await response.json().catch(() => ({}));

    // Optional Resend sandbox fallback only when ADMIN_EMAIL is explicitly configured
    if (
      !response.ok &&
      typeof data?.message === 'string' &&
      data.message.includes('You can only send testing emails to your own email address') &&
      process.env.ADMIN_EMAIL?.trim()
    ) {
      const ownerFallback = process.env.ADMIN_EMAIL.trim();
      console.warn(`[Resend Sandbox] Falling back to configured ADMIN_EMAIL: ${escapeHtml(ownerFallback)}`);
      response = await fetchWithTimeout('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ...sendPayload, to: [ownerFallback] }),
      });
      data = await response.json().catch(() => ({}));
    }

    if (!response.ok) {
      console.error(`[send-email] Resend rejected request (${response.status}):`, data);
      return res.status(502).json({ error: 'Unable to send email notification right now.' });
    }

    return res.status(200).json({ id: data?.id || 'sent', success: true });
  } catch (error: any) {
    console.error('Error sending email with Resend:', error?.message || error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
