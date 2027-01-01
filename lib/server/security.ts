import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_PRIMARY_ORIGIN = (
  process.env.APP_URL || 'https://zellonai.online'
).replace(/\/+$/, '');

const STATIC_ALLOWED_ORIGINS = new Set<string>([
  'https://zellonai.online',
  'https://www.zellonai.online',
  DEFAULT_PRIMARY_ORIGIN,
]);

if (process.env.VERCEL_URL) {
  STATIC_ALLOWED_ORIGINS.add(`https://${process.env.VERCEL_URL.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}`);
}

export function isAllowedBrowserOrigin(origin?: string | null): boolean {
  if (!origin) return true; // Same-origin requests or server-to-server calls may omit Origin
  const normalized = origin.trim().replace(/\/+$/, '');
  if (!normalized) return true;

  if (STATIC_ALLOWED_ORIGINS.has(normalized)) return true;

  // Allow only ZellonAI Vercel preview deployments and local dev servers
  if (/^https:\/\/(zellonai|grow-more)(-[a-z0-9-]+)?\.vercel\.app$/i.test(normalized)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d{2,5})?$/i.test(normalized)) return true;

  return false;
}

/**
 * Sets strict CORS headers instead of wildcard `*`.
 * Returns `false` and sends HTTP 403 if an explicit foreign browser Origin is rejected.
 */
export function applyRestrictedCors(
  req: VercelRequest,
  res: VercelResponse,
  methods = 'GET,POST,OPTIONS',
  allowedHeaders = 'Authorization, Content-Type, X-Requested-With'
): boolean {
  const originHeader = req.headers?.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;

  if (origin && !isAllowedBrowserOrigin(origin)) {
    res.setHeader('Vary', 'Origin');
    res.status(403).json({ error: 'Forbidden: Cross-origin request denied.' });
    return false;
  }

  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', origin || DEFAULT_PRIMARY_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', allowedHeaders);
  return true;
}

/**
 * Constant-time string comparison to prevent HMAC timing side-channel leaks.
 */
export function timingSafeHexEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Canonical INR pricing table enforced server-side during order/subscription creation.
 */
export const SERVER_PLAN_PRICING_INR: Record<string, number> = {
  starter: 99,
  growth: 499,
  enterprise: 1499,
};

export function resolveCanonicalPlanAmountInr(plan?: string | null): number {
  const key = String(plan || 'starter').trim().toLowerCase();
  return SERVER_PLAN_PRICING_INR[key] ?? SERVER_PLAN_PRICING_INR.starter;
}

export function isValidEmailAddress(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(trimmed);
}

const rateBuckets = new Map<string, number[]>();

export function getClientIp(req: VercelRequest): string {
  // Prefer Vercel-set non-spoofable header before generic x-forwarded-for
  const vercelIp = req.headers?.['x-vercel-forwarded-for'];
  const vercelRaw = Array.isArray(vercelIp) ? vercelIp[0] : vercelIp;
  if (typeof vercelRaw === 'string' && vercelRaw.trim()) {
    return vercelRaw.split(',')[0].trim();
  }
  const realIp = req.headers?.['x-real-ip'];
  const realRaw = Array.isArray(realIp) ? realIp[0] : realIp;
  if (typeof realRaw === 'string' && realRaw.trim()) {
    return realRaw.trim();
  }
  const xff = req.headers?.['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff[0] : xff;
  if (typeof raw === 'string' && raw.trim()) {
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
    return parts[parts.length - 1] || 'unknown';
  }
  return 'unknown';
}

export function getServerSupabaseConfig(): {
  url: string;
  anonKey: string;
  serviceKey: string;
} {
  return {
    url: (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim(),
    anonKey: (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim(),
    serviceKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  };
}

export async function verifySupabaseBearerUser(req: VercelRequest): Promise<{
  userId: string;
  email: string;
  accessToken: string;
  serviceClient: SupabaseClient | null;
} | null> {
  const authHeader = req.headers?.authorization || '';
  const accessToken =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
  if (!accessToken) return null;

  const { url, anonKey, serviceKey } = getServerSupabaseConfig();
  if (!url || !anonKey) return null;

  const authClient = createClient(url, anonKey);
  const { data, error } = await authClient.auth.getUser(accessToken);
  if (error || !data?.user) return null;

  return {
    userId: data.user.id,
    email: (data.user.email || '').trim().toLowerCase(),
    accessToken,
    serviceClient: serviceKey ? createClient(url, serviceKey) : null,
  };
}

/**
 * Sliding-window per-IP rate limiter for warm serverless instances.
 */
export function checkSlidingWindowRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (rateBuckets.get(key) || []).filter((t) => t > windowStart);

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, timestamps);
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  rateBuckets.set(key, timestamps);

  // Prevent unbounded memory growth across warm lifetimes
  if (rateBuckets.size > 1000) {
    const firstKey = rateBuckets.keys().next().value;
    if (firstKey) rateBuckets.delete(firstKey);
  }

  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Distributed rate limiter using Upstash Redis REST API when configured
 * (UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN), with graceful
 * fallback to the in-memory sliding-window limiter.
 */
export async function checkDistributedRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const redisUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const redisToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));

  if (redisUrl && redisToken) {
    try {
      const bucketKey = `rl:${key}`;
      const res = await fetchWithTimeout(
        `${redisUrl}/pipeline`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${redisToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify([
            ['INCR', bucketKey],
            ['EXPIRE', bucketKey, windowSec, 'NX'],
            ['TTL', bucketKey],
          ]),
        },
        3000
      );
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (Array.isArray(data)) {
          const count = Number(data[0]?.result || 0);
          const ttl = Math.max(1, Number(data[2]?.result || windowSec));
          if (count > maxRequests) {
            return { allowed: false, retryAfterSec: ttl };
          }
          return { allowed: true, retryAfterSec: 0 };
        }
      }
    } catch {
      // Fail open to in-memory limiter if Upstash is temporarily unreachable
    }
  }

  return checkSlidingWindowRateLimit(key, maxRequests, windowMs);
}

/**
 * Wrapper around fetch() that enforces an explicit timeout so slow external APIs
 * (Razorpay, Resend, Upstash) cannot stall serverless functions indefinitely.
 */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: init.signal ?? controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
