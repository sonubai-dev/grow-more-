import React from 'react';
import { ArrowRight, QrCode, Sparkles } from 'lucide-react';

export const ZELLONAI_THANKYOU_REF_URL = 'https://zellonai.online/?ref=qr_thankyou';

export interface ThankYouViralHookProps {
  className?: string;
}

/**
 * Sleek, non-intrusive Product-Led Growth (PLG) viral card displayed to customers
 * after completing a review or Google redirect on /r/:slug.
 */
export const ThankYouViralHook: React.FC<ThankYouViralHookProps> = ({ className = '' }) => {
  return (
    <aside
      id="thankyou-viral-hook"
      aria-label="Create a free review QR for your business"
      className={`rounded-2xl bg-white/95 border border-slate-200/90 shadow-sm p-4 sm:p-5 animate-in fade-in duration-300 ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
            <QrCode className="w-4 h-4" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-600">
              <Sparkles className="w-3 h-3" />
              <span>Powered by ZellonAI</span>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-snug">
              Own a shop, café, or clinic? Collect honest Google reviews &amp; private feedback with one QR.
            </p>
          </div>
        </div>

        <a
          id="thankyou-create-free-qr-cta"
          href={ZELLONAI_THANKYOU_REF_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white text-xs font-bold shadow-xs shadow-indigo-500/20 transition-all shrink-0 whitespace-nowrap"
        >
          <span>Create Free QR</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </a>
      </div>
    </aside>
  );
};
