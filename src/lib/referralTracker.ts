const REFERRAL_STORAGE_KEY = 'zellonai_referral_source';
const REFERRAL_COOKIE_NAME = 'zellonai_ref';
const REFERRAL_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

function sanitizeRefValue(raw: string | null): string {
  if (!raw) return '';
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function readReferralCookie(): string {
  if (typeof document === 'undefined' || !document.cookie) return '';
  try {
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const [rawKey, ...rest] = part.trim().split('=');
      if (rawKey === REFERRAL_COOKIE_NAME) {
        return sanitizeRefValue(decodeURIComponent(rest.join('=')));
      }
    }
  } catch {
    // Ignore malformed cookie
  }
  return '';
}

function writeReferralCookie(value: string): void {
  if (typeof document === 'undefined' || !value) return;
  try {
    const isHttps = typeof window !== 'undefined' && window.location?.protocol === 'https:';
    const secureFlag = isHttps ? '; Secure' : '';
    document.cookie = `${REFERRAL_COOKIE_NAME}=${encodeURIComponent(value)}; max-age=${REFERRAL_COOKIE_MAX_AGE_SECONDS}; path=/; SameSite=Lax${secureFlag}`;
  } catch {
    // Ignore cookie write failures
  }
}

/**
 * Captures ?ref= or ?utm_source= query parameters on entry and persists them
 * across sessionStorage, localStorage, and a 30-day first-party cookie.
 */
export function captureReferralFromUrl(search?: string): string {
  if (typeof window === 'undefined') return '';
  const query = search !== undefined ? search : window.location.search;
  try {
    const params = new URLSearchParams(query);
    const ref = sanitizeRefValue(params.get('ref') || params.get('utm_source'));
    if (ref) {
      try {
        sessionStorage.setItem(REFERRAL_STORAGE_KEY, ref);
      } catch {}
      try {
        localStorage.setItem(REFERRAL_STORAGE_KEY, ref);
      } catch {}
      writeReferralCookie(ref);
      return ref;
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
  return getCapturedReferral();
}

export function getCapturedReferral(): string {
  if (typeof window === 'undefined') return '';
  try {
    const fromSession = sanitizeRefValue(sessionStorage.getItem(REFERRAL_STORAGE_KEY));
    if (fromSession) return fromSession;
  } catch {}
  try {
    const fromLocal = sanitizeRefValue(localStorage.getItem(REFERRAL_STORAGE_KEY));
    if (fromLocal) return fromLocal;
  } catch {}
  return readReferralCookie();
}

export function buildSignupUrlWithRef(basePath = '/signup', refOverride?: string): string {
  const ref = sanitizeRefValue(refOverride || getCapturedReferral());
  if (!ref) return basePath;
  const sep = basePath.includes('?') ? '&' : '?';
  return `${basePath}${sep}ref=${encodeURIComponent(ref)}`;
}
