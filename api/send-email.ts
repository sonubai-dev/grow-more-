import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyRestrictedCors,
  checkSlidingWindowRateLimit,
  getClientIp,
  isValidEmailAddress,
} from '../lib/server/security.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!applyRestrictedCors(req, res, 'POST,OPTIONS')) return;

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const rl = checkSlidingWindowRateLimit(`send_email:${getClientIp(req)}`, 12, 60_000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({ error: 'Rate limit exceeded for email notifications.' });
  }

  const resendApiKey = process.env.RESEND_API_KEY || '';
  const defaultFromEmail =
    process.env.RESEND_FROM_EMAIL || 'ZellonAI Alerts <onboarding@resend.dev>';

  if (!resendApiKey) {
    return res.status(500).json({ error: 'RESEND_API_KEY is not configured in environment variables' });
  }

  try {
    const { to, subject, html, text } = req.body || {};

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

    const recipients = (Array.isArray(to) ? to : [to]).map((r) => String(r || '').trim());
    if (recipients.length === 0 || recipients.length > 2 || !recipients.every(isValidEmailAddress)) {
      return res.status(400).json({ error: 'Valid recipient email(s) required (max 2).' });
    }

    let response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: defaultFromEmail,
        to: recipients,
        subject: cleanSubject,
        html,
        text: typeof text === 'string' ? text.slice(0, 16_384) : undefined,
      }),
    });

    let data = await response.json().catch(() => ({}));

    // If Resend sandbox restriction blocks sending to unverified recipients, fallback to verified owner
    if (
      !response.ok &&
      typeof data?.message === 'string' &&
      data.message.includes('You can only send testing emails to your own email address')
    ) {
      const ownerFallback =
        process.env.ADMIN_EMAIL?.trim() || 'ssdd747346@gmail.com';
      console.warn(`[Resend Sandbox] Falling back to verified account owner: ${ownerFallback}`);
      response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: defaultFromEmail,
          to: [ownerFallback],
          subject: cleanSubject,
          html,
          text: typeof text === 'string' ? text.slice(0, 16_384) : undefined,
        }),
      });
      data = await response.json().catch(() => ({}));
    }

    return res.status(response.status).json(data);
  } catch (error: any) {
    console.error('Error sending email with Resend:', error);
    return res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
}
