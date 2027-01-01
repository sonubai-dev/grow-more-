import React from 'react';
import {
  SocialLinksConfig,
  SocialPlatform,
  getSocialSectionTitle,
  getVisibleSocialButtons,
} from '../../lib/socialLinks';

interface SocialQuickLinksBarProps {
  socialLinks?: SocialLinksConfig | null;
  onSocialClick?: (platform: SocialPlatform, href: string) => void;
  variant?: 'light' | 'dark-pro';
  compact?: boolean;
  className?: string;
}

const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4 shrink-0' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.96L0 24l6.3-1.65a11.86 11.86 0 0 0 5.76 1.47h.01c6.55 0 11.89-5.34 11.89-11.9a11.8 11.8 0 0 0-3.44-8.44Zm-8.46 18.33h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.28c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 7c0 5.45-4.44 9.9-9.89 9.9Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
  </svg>
);

const InstagramIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4 shrink-0' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const FacebookIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4 shrink-0' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12Z" />
  </svg>
);

const WebsiteIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4 shrink-0' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <line x1="2" y1="12" x2="22" y2="12" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </svg>
);

const YouTubeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4 shrink-0' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14A31.3 31.3 0 0 0 24 12a31.3 31.3 0 0 0-.5-5.81ZM9.55 15.57V8.43L15.82 12l-6.27 3.57Z" />
  </svg>
);

const XIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4 shrink-0' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
  </svg>
);

function renderIcon(platform: SocialPlatform, className?: string) {
  switch (platform) {
    case 'whatsapp':
      return <WhatsAppIcon className={className} />;
    case 'instagram':
      return <InstagramIcon className={className} />;
    case 'facebook':
      return <FacebookIcon className={className} />;
    case 'website':
      return <WebsiteIcon className={className} />;
    case 'youtube':
      return <YouTubeIcon className={className} />;
    case 'x':
      return <XIcon className={className} />;
  }
}

/**
 * Conditionally renders "Connect With Us" social & WhatsApp quick links below the review form.
 * Returns null if hidden or when no valid links are configured (zero-change backward compatibility).
 */
export const SocialQuickLinksBar: React.FC<SocialQuickLinksBarProps> = ({
  socialLinks,
  onSocialClick,
  variant = 'light',
  compact = false,
  className = '',
}) => {
  const buttons = getVisibleSocialButtons(socialLinks);
  if (buttons.length === 0) {
    return null;
  }

  const title = getSocialSectionTitle(socialLinks);
  const whatsappBtn = buttons.find((b) => b.platform === 'whatsapp');
  const otherPrimary = buttons.filter((b) => b.tier === 'primary' && b.platform !== 'whatsapp');
  const secondary = buttons.filter((b) => b.tier === 'secondary');

  const isDark = variant === 'dark-pro';

  const containerCls = isDark
    ? 'bg-[#07221B] border border-emerald-500/20 text-emerald-50'
    : 'bg-white border border-slate-200/90 text-slate-900 shadow-sm';

  const headingCls = isDark ? 'text-emerald-200/80' : 'text-slate-500';

  const primarySocialCls = isDark
    ? 'bg-[#041812] hover:bg-emerald-950/90 border border-emerald-500/25 text-emerald-50'
    : 'bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800';

  const secondaryCls = isDark
    ? 'bg-[#041812] hover:bg-emerald-950/90 border border-emerald-500/20 text-emerald-100/90'
    : 'bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900';

  const iconSize = compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0';

  return (
    <section
      aria-label={title}
      data-testid="social-quick-links-bar"
      className={`w-full max-w-full overflow-hidden rounded-2xl ${compact ? 'p-3 space-y-2' : 'p-4 space-y-3'} ${containerCls} ${className}`}
    >
      <p className={`text-center font-bold uppercase tracking-wider ${compact ? 'text-[10px]' : 'text-[11px]'} ${headingCls}`}>
        {title}
      </p>

      {/* Prominent WhatsApp Chat button */}
      {whatsappBtn && (
        <a
          href={whatsappBtn.href}
          target="_blank"
          rel="noopener noreferrer"
          data-platform="whatsapp"
          onClick={() => onSocialClick?.('whatsapp', whatsappBtn.href)}
          className={`w-full flex items-center justify-center gap-2 rounded-xl font-bold transition-colors ${
            compact ? 'min-h-[36px] px-3 py-2 text-[11px]' : 'min-h-[46px] px-4 py-2.5 text-sm'
          } ${
            isDark
              ? 'bg-emerald-500 hover:bg-emerald-400 text-[#041812]'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
          }`}
        >
          {renderIcon('whatsapp', iconSize)}
          <span className="truncate">Chat on WhatsApp</span>
        </a>
      )}

      {/* Instagram & Facebook row */}
      {otherPrimary.length > 0 && (
        <div
          className={`grid gap-2 ${
            otherPrimary.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
          }`}
        >
          {otherPrimary.map((btn) => (
            <a
              key={btn.platform}
              href={btn.href}
              target="_blank"
              rel="noopener noreferrer"
              data-platform={btn.platform}
              onClick={() => onSocialClick?.(btn.platform, btn.href)}
              className={`min-w-0 flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-colors ${
                compact ? 'min-h-[34px] px-2.5 py-1.5 text-[11px]' : 'min-h-[42px] px-3 py-2 text-xs sm:text-sm'
              } ${primarySocialCls}`}
            >
              {renderIcon(
                btn.platform,
                `${iconSize} ${
                  btn.platform === 'instagram'
                    ? isDark
                      ? 'text-pink-300'
                      : 'text-pink-600'
                    : isDark
                      ? 'text-sky-300'
                      : 'text-blue-600'
                }`
              )}
              <span className="truncate">{btn.label}</span>
            </a>
          ))}
        </div>
      )}

      {/* Optional Secondary Icons: Website, YouTube, X */}
      {secondary.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
          {secondary.map((btn) => (
            <a
              key={btn.platform}
              href={btn.href}
              target="_blank"
              rel="noopener noreferrer"
              data-platform={btn.platform}
              aria-label={btn.label}
              title={btn.label}
              onClick={() => onSocialClick?.(btn.platform, btn.href)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition-colors ${
                compact ? 'min-h-[30px] px-2.5 py-1 text-[10px]' : 'min-h-[36px] px-3 py-1.5 text-xs'
              } ${secondaryCls}`}
            >
              {renderIcon(btn.platform, compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0')}
              <span>{btn.label}</span>
            </a>
          ))}
        </div>
      )}
    </section>
  );
};
