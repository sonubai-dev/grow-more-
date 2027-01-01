export type SocialPlatform = 'whatsapp' | 'instagram' | 'facebook' | 'website' | 'youtube' | 'x';

export interface SocialLinksConfig {
  instagram_url?: string;
  facebook_url?: string;
  whatsapp_number?: string;
  whatsapp_prefill?: string;
  website_url?: string;
  youtube_url?: string;
  x_url?: string;
  show_social_below_feedback?: boolean;
  social_section_title?: string;
}

export interface SocialButtonItem {
  platform: SocialPlatform;
  label: string;
  href: string;
  tier: 'primary' | 'secondary';
}

export const DEFAULT_SOCIAL_SECTION_TITLE = 'Connect With Us';
export const DEFAULT_WHATSAPP_PREFILL = 'Hi, I just visited and scanned your ZellonAI QR.';

const DANGEROUS_SCHEME_RE = /^(javascript|data|vbscript|file|blob|ftp|http):/i;

function stripControlChars(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

/**
 * Strictly validates and returns an https:// URL string, or '' if empty/invalid.
 * Rejects http://, javascript:, data:, vbscript:, ftp:, malformed URLs, and credentials in URL.
 */
export function sanitizeHttpsUrl(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = stripControlChars(raw);
  if (!trimmed) return '';

  if (DANGEROUS_SCHEME_RE.test(trimmed)) return '';
  if (!/^https:\/\//i.test(trimmed)) return '';

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (!parsed.hostname || !parsed.hostname.includes('.') || /\s/.test(parsed.hostname)) {
      return '';
    }
    if (parsed.username || parsed.password) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * Normalizes a WhatsApp phone number into digits-only E.164 (no leading '+').
 * - Strips spaces, dashes, brackets, and '+'
 * - Converts 00-prefixed international numbers (0091... -> 91...)
 * - Converts 10-digit Indian mobile numbers to 91<10 digits>
 * - Converts 11-digit 0-prefixed Indian mobile numbers (098... -> 9198...)
 * - Accepts 8 to 15 digits total; returns '' otherwise.
 */
export function normalizeWhatsAppNumber(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = stripControlChars(raw);
  if (!trimmed) return '';

  // Reject alphabetic input like "javascript:1234567890"
  if (/[a-zA-Z]/.test(trimmed)) return '';

  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('00') && digits.length > 10) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = `91${digits.slice(1)}`;
  } else if (digits.length === 10) {
    digits = `91${digits}`;
  }

  if (digits.length < 8 || digits.length > 15) return '';
  return digits;
}

/**
 * Builds a safe https://wa.me/<digits>?text=<encoded> link, or '' if number is invalid.
 */
export function buildWhatsAppChatUrl(rawNumber?: unknown, rawPrefill?: unknown): string {
  const digits = normalizeWhatsAppNumber(rawNumber);
  if (!digits) return '';

  const base = `https://wa.me/${digits}`;
  const prefill = typeof rawPrefill === 'string' ? stripControlChars(rawPrefill).slice(0, 300) : '';
  if (!prefill) return base;

  return `${base}?text=${encodeURIComponent(prefill)}`;
}

/**
 * Sanitizes an arbitrary JSON object from DB/API/form into a clean SocialLinksConfig.
 */
export function sanitizeSocialLinks(raw?: unknown): SocialLinksConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      show_social_below_feedback: true,
      social_section_title: DEFAULT_SOCIAL_SECTION_TITLE,
    };
  }

  const input = raw as Record<string, unknown>;
  const cleaned: SocialLinksConfig = {
    show_social_below_feedback: input.show_social_below_feedback !== false,
    social_section_title:
      typeof input.social_section_title === 'string' && stripControlChars(input.social_section_title)
        ? stripControlChars(input.social_section_title).slice(0, 60)
        : DEFAULT_SOCIAL_SECTION_TITLE,
  };

  const instagram = sanitizeHttpsUrl(input.instagram_url);
  const facebook = sanitizeHttpsUrl(input.facebook_url);
  const whatsappNumber = normalizeWhatsAppNumber(input.whatsapp_number);
  const whatsappPrefill =
    typeof input.whatsapp_prefill === 'string'
      ? stripControlChars(input.whatsapp_prefill).slice(0, 300)
      : '';
  const website = sanitizeHttpsUrl(input.website_url);
  const youtube = sanitizeHttpsUrl(input.youtube_url);
  const x = sanitizeHttpsUrl(input.x_url);

  if (instagram) cleaned.instagram_url = instagram;
  if (facebook) cleaned.facebook_url = facebook;
  if (whatsappNumber) cleaned.whatsapp_number = whatsappNumber;
  if (whatsappPrefill) cleaned.whatsapp_prefill = whatsappPrefill;
  if (website) cleaned.website_url = website;
  if (youtube) cleaned.youtube_url = youtube;
  if (x) cleaned.x_url = x;

  return cleaned;
}

/**
 * Returns field-level validation error messages for non-empty invalid values in the dashboard editor.
 */
export function validateSocialLinksInput(input: SocialLinksConfig): Partial<Record<keyof SocialLinksConfig, string>> {
  const errors: Partial<Record<keyof SocialLinksConfig, string>> = {};

  const urlFields: Array<{ key: keyof SocialLinksConfig; label: string }> = [
    { key: 'instagram_url', label: 'Instagram URL' },
    { key: 'facebook_url', label: 'Facebook URL' },
    { key: 'website_url', label: 'Website URL' },
    { key: 'youtube_url', label: 'YouTube URL' },
    { key: 'x_url', label: 'X (Twitter) URL' },
  ];

  for (const field of urlFields) {
    const rawValue = input[field.key];
    if (typeof rawValue === 'string' && rawValue.trim() && !sanitizeHttpsUrl(rawValue)) {
      errors[field.key] = `Please enter a valid ${field.label} starting with https://`;
    }
  }

  if (input.whatsapp_number && input.whatsapp_number.trim() && !normalizeWhatsAppNumber(input.whatsapp_number)) {
    errors.whatsapp_number = 'Enter a valid WhatsApp number with country code (e.g. 919341718066).';
  }

  return errors;
}

/**
 * Returns only configured, safely validated social buttons when section visibility is enabled.
 */
export function getVisibleSocialButtons(raw?: SocialLinksConfig | null): SocialButtonItem[] {
  if (!raw || raw.show_social_below_feedback === false) {
    return [];
  }

  const sanitized = sanitizeSocialLinks(raw);
  const buttons: SocialButtonItem[] = [];

  const waHref = buildWhatsAppChatUrl(sanitized.whatsapp_number, sanitized.whatsapp_prefill);
  if (waHref) {
    buttons.push({ platform: 'whatsapp', label: 'WhatsApp', href: waHref, tier: 'primary' });
  }
  if (sanitized.instagram_url) {
    buttons.push({ platform: 'instagram', label: 'Instagram', href: sanitized.instagram_url, tier: 'primary' });
  }
  if (sanitized.facebook_url) {
    buttons.push({ platform: 'facebook', label: 'Facebook', href: sanitized.facebook_url, tier: 'primary' });
  }
  if (sanitized.website_url) {
    buttons.push({ platform: 'website', label: 'Website', href: sanitized.website_url, tier: 'secondary' });
  }
  if (sanitized.youtube_url) {
    buttons.push({ platform: 'youtube', label: 'YouTube', href: sanitized.youtube_url, tier: 'secondary' });
  }
  if (sanitized.x_url) {
    buttons.push({ platform: 'x', label: 'X', href: sanitized.x_url, tier: 'secondary' });
  }

  return buttons;
}

export function hasVisibleSocialLinks(raw?: SocialLinksConfig | null): boolean {
  return getVisibleSocialButtons(raw).length > 0;
}

export function getSocialSectionTitle(raw?: SocialLinksConfig | null): string {
  const title = raw?.social_section_title ? stripControlChars(raw.social_section_title).slice(0, 60) : '';
  return title || DEFAULT_SOCIAL_SECTION_TITLE;
}
