import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, ChevronRight, ExternalLink, Info } from 'lucide-react';
import { Navbar } from '../layout/Navbar';
import { Footer } from '../layout/Footer';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import {
  COMPANY_INFO,
  GOOGLE_POLICY_VERIFIED_LABEL,
  GOOGLE_REVIEW_POLICY_URL,
  LAST_UPDATED_LABEL,
  SITE_URL,
} from '../../lib/seoConfig';
import {
  applyPageSeoMetadata,
  buildBreadcrumbJsonLd,
  buildFaqPageJsonLd,
  injectJsonLdScripts,
} from '../../lib/seoHead';

export interface SeoFaqItem {
  q: string;
  a: string;
}

export interface SeoResourceLayoutProps {
  id: string;
  path: string;
  title: string;
  description: string;
  badge: string;
  h1: string;
  quickAnswer: string;
  breadcrumbLabel: string;
  parentBreadcrumb?: { name: string; path: string };
  faqs?: SeoFaqItem[];
  extraSchemas?: Array<{ id: string; schema: Record<string, unknown> }>;
  ctaTitle?: string;
  ctaDescription?: string;
  ctaLabel?: string;
  ctaTo?: string;
  showPolicySource?: boolean;
  children: React.ReactNode;
}

export const SeoResourceLayout: React.FC<SeoResourceLayoutProps> = ({
  id,
  path,
  title,
  description,
  badge,
  h1,
  quickAnswer,
  breadcrumbLabel,
  parentBreadcrumb,
  faqs = [],
  extraSchemas = [],
  ctaTitle = 'Ready to set up a Google-safe QR feedback page?',
  ctaDescription = 'Create one QR code with the same question and the same two choices for every customer: post on Google or send private feedback.',
  ctaLabel = 'Start 14-Day Free Trial',
  ctaTo = '/signup',
  showPolicySource = true,
  children,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const canonicalUrl = `${SITE_URL}${path}`;

  useEffect(() => {
    const cleanMeta = applyPageSeoMetadata({
      title,
      description,
      canonicalUrl,
      ogType: 'website',
    });

    const breadcrumbs = [
      { name: 'Home', url: `${SITE_URL}/` },
      ...(parentBreadcrumb
        ? [{ name: parentBreadcrumb.name, url: `${SITE_URL}${parentBreadcrumb.path}` }]
        : []),
      { name: breadcrumbLabel, url: canonicalUrl },
    ];

    const schemas: Array<{ id: string; schema: Record<string, unknown> }> = [
      {
        id: `seo-bc-${id}`,
        schema: buildBreadcrumbJsonLd(breadcrumbs),
      },
      ...extraSchemas,
    ];

    if (faqs.length > 0) {
      schemas.push({
        id: `seo-faq-${id}`,
        schema: buildFaqPageJsonLd(faqs),
      });
    }

    const cleanSchemas = injectJsonLdScripts(schemas);
    return () => {
      cleanMeta();
      cleanSchemas();
    };
  }, [id, canonicalUrl, title, description, breadcrumbLabel, parentBreadcrumb, faqs, extraSchemas]);

  return (
    <div id={id} className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mb-6 print:hidden"
        >
          <Link to="/" className="hover:text-indigo-600 transition-colors">
            Home
          </Link>
          {parentBreadcrumb && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <Link to={parentBreadcrumb.path} className="hover:text-indigo-600 transition-colors">
                {parentBreadcrumb.name}
              </Link>
            </>
          )}
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-slate-800 font-medium">{breadcrumbLabel}</span>
        </nav>

        <article className="space-y-8">
          <header className="space-y-4">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold uppercase tracking-wider">
              {badge}
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {h1}
            </h1>

            <div className="p-4 sm:p-5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 text-sm sm:text-base text-slate-800 leading-relaxed">
              <strong className="text-indigo-900 block text-xs uppercase tracking-wider mb-1">
                Quick Answer
              </strong>
              {quickAnswer}
            </div>

            <p className="text-xs text-slate-500">
              Last updated: <time dateTime="2026-12-25">{LAST_UPDATED_LABEL}</time> • By{' '}
              <Link to="/about" className="text-indigo-600 hover:underline font-medium">
                {COMPANY_INFO.brandName} ({COMPANY_INFO.legalName})
              </Link>
            </p>
          </header>

          {children}

          {faqs.length > 0 && (
            <section className="space-y-4 pt-4">
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                Frequently Asked Questions
              </h2>
              <div className="space-y-3">
                {faqs.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={faq.q}
                      className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 font-bold text-sm sm:text-base text-slate-900 hover:bg-slate-50 cursor-pointer"
                      >
                        <span>{faq.q}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 pt-2 border-t border-slate-100 text-sm text-slate-600 leading-relaxed">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Sources & Cite This Guide */}
          <Card className="bg-white border border-slate-200 p-5 sm:p-6 space-y-3 text-xs sm:text-sm text-slate-600">
            {showPolicySource && (
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <p>
                  <strong className="text-slate-900">Primary Source:</strong>{' '}
                  <a
                    href={GOOGLE_REVIEW_POLICY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 hover:underline inline-flex items-center gap-1"
                  >
                    Google Maps User Generated Content Policy (Fake &amp; Misleading Content)
                    <ExternalLink className="w-3 h-3" />
                  </a>{' '}
                  — last verified {GOOGLE_POLICY_VERIFIED_LABEL}. ZellonAI is not affiliated with or endorsed by Google.
                </p>
              </div>
            )}
            <p>
              <strong className="text-slate-900">Cite this guide:</strong> &ldquo;{h1},&rdquo;{' '}
              {COMPANY_INFO.brandName} ({COMPANY_INFO.legalName}),{' '}
              <span className="font-mono text-xs">{canonicalUrl}</span>, last updated{' '}
              {LAST_UPDATED_LABEL}.
            </p>
          </Card>

          {/* Single Clear CTA */}
          <section className="rounded-3xl bg-slate-900 text-white p-7 sm:p-9 print:hidden">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">{ctaTitle}</h2>
            <p className="text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">
              {ctaDescription}
            </p>
            <div className="mt-5">
              <Link to={ctaTo}>
                <Button variant="primary" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
                  {ctaLabel}
                </Button>
              </Link>
            </div>
          </section>
        </article>
      </main>

      <Footer />
    </div>
  );
};
