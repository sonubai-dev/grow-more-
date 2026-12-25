import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { SeoResourceLayout } from '../../components/seo/SeoResourceLayout';
import { COMPANY_INFO, LAST_UPDATED_LABEL, PUBLIC_ROUTE_SEO, SITE_URL } from '../../lib/seoConfig';
import { buildOrganizationJsonLd } from '../../lib/seoHead';

export const AboutPage: React.FC = () => {
  const seo = PUBLIC_ROUTE_SEO['/about'];

  return (
    <SeoResourceLayout
      id="about-page"
      path={seo.path}
      title={seo.title}
      description={seo.description}
      badge="About Us"
      h1="About ZellonAI & Solita Solutions"
      quickAnswer="ZellonAI is built and operated by Solita Solutions in Gaya, Bihar, India. We build simple, policy-safe counter QR feedback tools for local businesses—giving every customer the same ask and the same two choices: post a review on Google or send private feedback."
      breadcrumbLabel="About"
      extraSchemas={[{ id: 'seo-org-about', schema: buildOrganizationJsonLd() }]}
      ctaTitle="Questions about our product or policies?"
      ctaDescription="Reach our team directly via email or WhatsApp."
      ctaLabel="Contact Us"
      ctaTo="/contact"
    >
      <section className="space-y-3">
        <h2 className="text-2xl font-bold text-slate-900">What ZellonAI Does (and Does Not Do)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="bg-white border border-slate-200 p-5 space-y-2 text-sm text-slate-700">
            <h3 className="font-bold text-emerald-800">What We Build</h3>
            <ul className="list-disc list-inside space-y-1.5">
              <li>Printable A5/A4 counter QR posters (PNG &amp; PDF).</li>
              <li>A mobile-friendly feedback page with both Google and private options for every rating.</li>
              <li>A private dashboard inbox and optional email alerts (Growth plan).</li>
            </ul>
          </Card>
          <Card className="bg-white border border-slate-200 p-5 space-y-2 text-sm text-slate-700">
            <h3 className="font-bold text-rose-800">What We Do Not Do</h3>
            <ul className="list-disc list-inside space-y-1.5">
              <li>No review gating or hiding Google from low ratings.</li>
              <li>No pre-selected stars or pre-written customer review templates.</li>
              <li>No fake reviews, incentives, or claims of Google affiliation.</li>
            </ul>
          </Card>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold text-slate-900">Official Facts (Press &amp; Cite Us)</h2>
        <Card className="bg-white border border-slate-200 p-6 text-sm text-slate-700 space-y-2">
          <p><strong>Company / Operator:</strong> {COMPANY_INFO.legalName}</p>
          <p><strong>Product / Brand:</strong> {COMPANY_INFO.brandName}</p>
          <p><strong>Website:</strong> <a href={SITE_URL} className="text-indigo-600 hover:underline">{SITE_URL}</a></p>
          <p><strong>Location:</strong> {COMPANY_INFO.addressLine}</p>
          <p><strong>Email:</strong> <a href={`mailto:${COMPANY_INFO.email}`} className="text-indigo-600 hover:underline">{COMPANY_INFO.email}</a></p>
          <p><strong>Phone / WhatsApp:</strong> <a href={COMPANY_INFO.whatsappUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">{COMPANY_INFO.phoneDisplay}</a></p>
          <p><strong>Canonical Plans (INR):</strong> Starter ₹99/mo • Growth ₹499/mo • Enterprise ₹1,499/mo</p>
          <p><strong>Policies:</strong> <Link to="/privacy" className="text-indigo-600 hover:underline">Privacy</Link> • <Link to="/terms" className="text-indigo-600 hover:underline">Terms</Link> • <Link to="/google-guidelines" className="text-indigo-600 hover:underline">Google Policy Guidelines</Link> • <Link to="/security" className="text-indigo-600 hover:underline">Security &amp; GDPR</Link></p>
          <p className="text-xs text-slate-500 pt-2">Cite as: ZellonAI ({COMPANY_INFO.legalName}), {SITE_URL}/, updated {LAST_UPDATED_LABEL}.</p>
        </Card>
      </section>
    </SeoResourceLayout>
  );
};
