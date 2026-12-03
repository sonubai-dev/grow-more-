import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'node:crypto';

const DEFAULT_PRIMARY_ORIGIN = (
  process.env.APP_URL || 'https://zellonai.online'
).replace(/\/+$/, '');

const STATIC_ALLOWED_ORIGINS = new Set<string>([
  'https://zellonai.online',
  'https://www.zellonai.online',
  DEFAULT_PRIMARY_ORIGIN,
]);

export function isAllowedBrowserOrigin(origin?: string | null): boolean {
  if (!origin) return true; // Same-origin requests or server-to-server calls may omit Origin
  const normalized = origin.trim().replace(/\/+$/, '');
  if (!normalized) return true;

  if (STATIC_ALLOWED_ORIGINS.has(normalized)) return true;

  // Allow Vercel preview deployments and local dev servers
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized)) return true;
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
  const xff = req.headers?.['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff[0] : xff;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',')[0].trim();
  }
  const realIp = req.headers?.['x-real-ip'];
  return (Array.isArray(realIp) ? realIp[0] : realIp) || 'unknown';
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
