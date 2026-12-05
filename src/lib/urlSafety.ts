/**
 * Validates and normalizes an external redirect URL (e.g., Google Review link).
 * Prevents broken relative navigation (missing https://) and blocks dangerous
 * schemes like javascript:, data:, or vbscript:.
 */
export function resolveSafeExternalUrl(
  rawUrl?: string | null,
  googlePlaceId?: string | null,
  fallback = 'https://search.google.com/local/writereview'
): string {
  const safePlaceFallback = googlePlaceId?.trim()
    ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(googlePlaceId.trim())}`
    : fallback;

  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return safePlaceFallback;
  }

  const lower = trimmed.toLowerCase();
  // Explicitly reject dangerous schemes before normalization
  if (/^(javascript|data|vbscript|file|blob):/i.test(lower)) {
    return safePlaceFallback;
  }

  // If user typed a domain without scheme (e.g. g.page/r/xyz or www.google.com/...), auto-prefix https://
  const hasHttpScheme = /^https?:\/\//i.test(trimmed);
  const candidate = hasHttpScheme
    ? trimmed
    : trimmed.includes('.') && !trimmed.includes(' ')
      ? `https://${trimmed.replace(/^\/+/, '')}`
      : '';

  if (!candidate) {
    return safePlaceFallback;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return safePlaceFallback;
    }
    return parsed.toString();
  } catch {
    return safePlaceFallback;
  }
}
