import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SeoResourceLayout } from '../../components/seo/SeoResourceLayout';
import { CANONICAL_PLANS, PUBLIC_ROUTE_SEO } from '../../lib/seoConfig';

const PRICING_FAQS = [
  {
    q: 'What are ZellonAI’s monthly plans in INR?',
    a: 'ZellonAI offers three plans in India: Starter at ₹99/month (1 location), Growth at ₹499/month (up to 3 locations plus instant email alerts for private feedback), and Enterprise at ₹1,499/month (unlimited locations, multi-tenant portal, custom domain support, and webhooks).',
  },
  {
    q: 'Is there a free trial before paying?',
    a: 'Yes. New businesses can start with a 14-day free trial to create their custom review link, download printable A5/A4 QR posters, and test the two-choice feedback flow.',
  },
  {
    q: 'Do all plans follow the same Google-safe feedback flow?',
    a: 'Yes. Every plan presents the exact same question and the exact same two choices to every customer (1 to 5 stars): post a review on Google or send private feedback. Review gating is disabled across all plans.',
  },
  {
    q: 'How is the Growth plan (₹499/month) different from Starter (₹99/month)?',
    a: 'Starter covers 1 business location with a private dashboard feedback inbox. Growth adds up to 3 locations, instant email alerts when customers submit private feedback, custom branding options, and up to 5 team seats.',
  },
];

export const PricingPage: React.FC = () => {
  const seo = PUBLIC_ROUTE_SEO['/pricing'];

  return (
    <SeoResourceLayout
      id="pricing-page"
      path={seo.path}
      title={seo.title}
      description={seo.description}
      badge="Canonical INR Pricing"
      h1="Simple, Transparent Pricing for Indian Businesses"
      quickAnswer="ZellonAI costs ₹99/month for Starter (1 location), ₹499/month for Growth (up to 3 locations and private feedback email alerts), and ₹1,499/month for Enterprise (unlimited locations). Every plan includes a 14-day free trial and uses the same no-gating two-choice flow."
      breadcrumbLabel="Pricing"
      faqs={PRICING_FAQS}
      ctaTitle="Start with a 14-day free trial"
      ctaDescription="Create your branded QR review page and print your counter standee in minutes before choosing a paid plan."
      ctaLabel="Create Free Account"
      ctaTo="/signup"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {CANONICAL_PLANS.map((plan) => (
          <Card
            key={plan.id}
            className={`p-6 flex flex-col justify-between bg-white ${
              plan.popular ? 'border-2 border-indigo-600 shadow-lg' : 'border border-slate-200'
            }`}
          >
            <div>
              {plan.popular && (
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-[11px] font-bold uppercase tracking-wider mb-3">
                  Most Popular
                </span>
              )}
              <h2 className="text-xl font-bold text-slate-900">{plan.name}</h2>
              <p className="text-xs text-slate-500 mt-1">{plan.description}</p>
              <div className="mt-4 mb-5">
                <span className="text-3xl font-extrabold text-slate-900">{plan.priceLabel}</span>
                <span className="text-sm text-slate-500">{plan.period}</span>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-700 mb-6">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link to="/signup" className="w-full">
              <Button variant={plan.popular ? 'primary' : 'outline'} className="w-full">
                {plan.cta}
              </Button>
            </Link>
          </Card>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold text-slate-900">Plan Comparison Table</h2>
        <div className="overflow-x-auto bg-white border border-slate-200 rounded-2xl">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                <th className="p-3.5 font-bold">Feature</th>
                <th className="p-3.5 font-bold">Starter (₹99/mo)</th>
                <th className="p-3.5 font-bold">Growth (₹499/mo)</th>
                <th className="p-3.5 font-bold">Enterprise (₹1,499/mo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-600">
              <tr>
                <td className="p-3.5 font-medium text-slate-900">Locations</td>
                <td className="p-3.5">1 location</td>
                <td className="p-3.5">Up to 3 locations</td>
                <td className="p-3.5">Unlimited</td>
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-slate-900">Review flow</td>
                <td className="p-3.5">Same ask, both choices</td>
                <td className="p-3.5">Same ask, both choices</td>
                <td className="p-3.5">Same ask, both choices</td>
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-slate-900">Printable A5/A4 QR posters</td>
                <td className="p-3.5">Included</td>
                <td className="p-3.5">Included</td>
                <td className="p-3.5">Included</td>
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-slate-900">Private feedback email alerts</td>
                <td className="p-3.5">Dashboard inbox only</td>
                <td className="p-3.5">Included</td>
                <td className="p-3.5">Included</td>
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-slate-900">Custom domain &amp; webhooks</td>
                <td className="p-3.5">—</td>
                <td className="p-3.5">—</td>
                <td className="p-3.5">Included</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500">
          Questions about taxes, invoices, or multi-location billing? Please{' '}
          <Link to="/contact" className="text-indigo-600 hover:underline font-medium">
            contact Solita Solutions
          </Link>{' '}
          before subscribing.
        </p>
      </section>
    </SeoResourceLayout>
  );
};
