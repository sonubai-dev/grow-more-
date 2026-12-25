import React from 'react';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { SeoResourceLayout } from '../../components/seo/SeoResourceLayout';
import { COMPANY_INFO, PUBLIC_ROUTE_SEO } from '../../lib/seoConfig';
import { buildOrganizationJsonLd } from '../../lib/seoHead';

export const ContactPage: React.FC = () => {
  const seo = PUBLIC_ROUTE_SEO['/contact'];

  return (
    <SeoResourceLayout
      id="contact-page"
      path={seo.path}
      title={seo.title}
      description={seo.description}
      badge="Contact & Support"
      h1="Contact ZellonAI (Solita Solutions)"
      quickAnswer="Reach Solita Solutions in Gaya, Bihar, India at help.solita@gmail.com or via phone/WhatsApp at +91 9341718066 for product support, billing questions, partner payouts, or enterprise inquiries."
      breadcrumbLabel="Contact"
      showPolicySource={false}
      extraSchemas={[{ id: 'seo-org-contact', schema: buildOrganizationJsonLd() }]}
      ctaTitle="Ready to try ZellonAI?"
      ctaDescription="Start your 14-day free trial and download your counter QR poster."
      ctaLabel="Start Free Trial"
      ctaTo="/signup"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="bg-white border border-slate-200 p-6 space-y-2">
          <Mail className="w-5 h-5 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">Email Support</h2>
          <a href={`mailto:${COMPANY_INFO.email}`} className="text-sm text-indigo-600 hover:underline font-medium">
            {COMPANY_INFO.email}
          </a>
          <p className="text-xs text-slate-500">Typical response within 48 business hours.</p>
        </Card>

        <Card className="bg-white border border-slate-200 p-6 space-y-2">
          <MessageCircle className="w-5 h-5 text-emerald-600" />
          <h2 className="text-base font-bold text-slate-900">WhatsApp</h2>
          <a
            href={COMPANY_INFO.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-emerald-700 hover:underline font-medium"
          >
            {COMPANY_INFO.phoneDisplay}
          </a>
          <p className="text-xs text-slate-500">Direct chat for onboarding, QR posters, and partner questions.</p>
        </Card>

        <Card className="bg-white border border-slate-200 p-6 space-y-2">
          <Phone className="w-5 h-5 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">Phone</h2>
          <a href={`tel:${COMPANY_INFO.phoneE164}`} className="text-sm text-slate-800 hover:underline font-medium">
            {COMPANY_INFO.phoneDisplay}
          </a>
        </Card>

        <Card className="bg-white border border-slate-200 p-6 space-y-2">
          <MapPin className="w-5 h-5 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">Location</h2>
          <p className="text-sm text-slate-700">{COMPANY_INFO.legalName}</p>
          <p className="text-sm text-slate-600">{COMPANY_INFO.addressLine}</p>
        </Card>
      </div>
    </SeoResourceLayout>
  );
};
