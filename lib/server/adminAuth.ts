import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { applyRestrictedCors } from './security.js';

export const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  'https://yrhyisgvjgvpogtawuze.supabase.co';

export const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlyaHlpc2d2amd2cG9ndGF3dXplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ1NDkzNjUsImV4cCI6MjExMDEyNTM2NX0.IzfqGOmDAkD6LjErqdaZCVrcCRBAg4ujOjGrcmt7S7g';

export interface VerifiedAdminContext {
  userId: string;
  email: string;
  adminClient: SupabaseClient;
}

export function setAdminCorsHeaders(
  res: VercelResponse,
  methods = 'GET,POST,OPTIONS',
  req?: VercelRequest
): boolean {
  if (req) {
    return applyRestrictedCors(req, res, methods);
  }
  const fallbackOrigin = (process.env.APP_URL || 'https://zellonai.online').replace(/\/+$/, '');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', fallbackOrigin);
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Authorization, Content-Type, X-Requested-With'
  );
  return true;
}

export function getAllowedAdminEmailsFromEnv(env: Record<string, string | undefined> = process.env): string[] {
  const raw = [env.ADMIN_EMAIL, env.ADMIN_EMAILS, env.VITE_ADMIN_EMAILS]
    .filter(Boolean)
    .join(',');
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    )
  );
}

export function isEmailInAdminAllowlist(
  email: string | undefined,
  env: Record<string, string | undefined> = process.env
): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const allowed = getAllowedAdminEmailsFromEnv(env);
  return allowed.includes(normalized);
}

export function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function estimatePlanMrrInr(plan?: string | null): number {
  const lower = String(plan || 'starter').toLowerCase();
  if (lower.includes('enterprise')) return 1499;
  if (lower.includes('growth') || lower.includes('499')) return 499;
  return 99;
}

export function isBusinessPaidActive(biz: {
  status?: string | null;
  is_active?: boolean | null;
}): boolean {
  const status = String(biz.status || '').toLowerCase();
  if (biz.is_active === false) return false;
  return status === 'active' || status === 'subscribed';
}

export async function requireSuperAdmin(
  req: VercelRequest,
  res: VercelResponse
): Promise<VerifiedAdminContext | null> {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!serviceKey) {
    console.error('[AdminAuth] SUPABASE_SERVICE_ROLE_KEY is missing in server environment.');
    res.status(500).json({
      error: 'Server configuration error: SUPABASE_SERVICE_ROLE_KEY is required for Super Admin APIs.',
    });
    return null;
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token.' });
    return null;
  }

  const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data: userData, error: userErr } = await authClient.auth.getUser(token);
  if (userErr || !userData?.user) {
    res.status(401).json({ error: 'Unauthorized: Invalid or expired Supabase session.' });
    return null;
  }

  const user = userData.user;
  const userEmail = (user.email || '').trim().toLowerCase();
  const adminClient = createClient(SUPABASE_URL, serviceKey);

  // Check 1: Exact match against ADMIN_EMAIL env var (or ADMIN_EMAILS)
  const primaryEnvEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const envMatched = Boolean(
    userEmail &&
      (primaryEnvEmail ? userEmail === primaryEnvEmail : isEmailInAdminAllowlist(userEmail))
  );

  // Check 2: Database flag profiles.is_admin = true
  let dbIsAdmin = false;
  try {
    const { data: profile } = await adminClient
      .from('profiles')
      .select('is_admin, role')
      .eq('id', user.id)
      .maybeSingle();

    dbIsAdmin = Boolean(profile?.is_admin === true || (envMatched && profile?.role === 'admin'));
  } catch (err: any) {
    console.warn('[AdminAuth] Profile is_admin lookup warning:', err?.message);
  }

  if (!envMatched && !dbIsAdmin) {
    console.warn(`[AdminAuth] Forbidden /admin API access attempt by ${userEmail || user.id}`);
    res.status(403).json({ error: 'Forbidden: Super Admin access required.' });
    return null;
  }

  return {
    userId: user.id,
    email: userEmail,
    adminClient,
  };
}

export async function logAdminAuditEvent(params: {
  adminClient: SupabaseClient;
  adminUserId: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    await params.adminClient.from('admin_audit_logs').insert([
      {
        admin_user_id: params.adminUserId,
        admin_email: params.adminEmail,
        action: params.action,
        target_type: params.targetType,
        target_id: params.targetId,
        details: params.details || {},
      },
    ]);
  } catch (err: any) {
    console.warn('[AdminAudit] Failed to persist audit log:', err?.message);
  }
}

export async function sendServerResendEmail(params: {
  to: string;
  subject: string;
  html: string;
  contextLabel: string;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY || '';
  if (!apiKey) {
    console.warn(`[${params.contextLabel}] RESEND_API_KEY missing; skipping email.`);
    return { success: false, error: 'RESEND_API_KEY is not configured.' };
  }
  if (!params.to) {
    return { success: false, error: 'Recipient email is missing.' };
  }

  const from = process.env.RESEND_FROM_EMAIL || 'ZellonAI <onboarding@resend.dev>';
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error(`[${params.contextLabel}] Resend error (${response.status}):`, data);
      return { success: false, error: data?.message || `HTTP ${response.status}` };
    }
    return { success: true, id: data?.id };
  } catch (err: any) {
    console.error(`[${params.contextLabel}] Network error:`, err?.message || err);
    return { success: false, error: err?.message || 'Network error' };
  }
}
