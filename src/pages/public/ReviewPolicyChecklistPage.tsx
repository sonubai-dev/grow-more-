import React, { useState } from 'react';
import { Printer, CheckSquare, Square } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SeoResourceLayout } from '../../components/seo/SeoResourceLayout';
import { PUBLIC_ROUTE_SEO } from '../../lib/seoConfig';
import { buildHowToJsonLd } from '../../lib/seoHead';

const CHECKLIST_ITEMS = [
  {
    id: 'same-ask',
    title: 'Ask every customer the same neutral question',
    detail: 'Do not filter or hand-pick only customers who seem happy before sharing your Google review link.',
  },
  {
    id: 'both-choices',
    title: 'Offer both Google and private feedback for all ratings (1–5 stars)',
    detail: 'Customers selecting 1, 2, or 3 stars must still see a clear link to post on Google if they choose.',
  },
  {
    id: 'no-incentives',
    title: 'Never offer discounts, freebies, cash, or giveaways for reviews',
    detail: 'Google prohibits incentivized reviews, including asking customers to revise or remove negative reviews for a perk.',
  },
  {
    id: 'no-preselect',
    title: 'Never pre-select stars or hand out pre-written review text',
    detail: 'Let customers select their own rating and describe their genuine visit in their own words.',
  },
  {
    id: 'own-device',
    title: 'Let customers scan the QR on their own smartphone',
    detail: 'Avoid shared shop tablets or kiosks where multiple customers sign into Google from the same device or IP.',
  },
  {
    id: 'no-staff-reviews',
    title: 'Do not ask employees, owners, or relatives to post reviews',
    detail: 'Reviews must come from real customers with genuine experiences at your business.',
  },
  {
    id: 'calm-replies',
    title: 'Reply calmly to both positive and critical reviews',
    detail: 'Acknowledge concerns respectfully and share a direct phone or email to resolve issues offline.',
  },
];

const CHECKLIST_FAQS = [
  {
    q: 'Can I print this checklist for my front-desk team?',
    a: 'Yes. Use the Print / Save PDF button above to print this page directly from your browser or save it as a PDF.',
  },
  {
    q: 'Is asking customers to leave a review allowed by Google?',
    a: 'Yes, asking customers for honest reviews is allowed as long as you do not offer incentives, discourage negative reviews, or selectively solicit only satisfied customers.',
  },
];

export const ReviewPolicyChecklistPage: React.FC = () => {
  const seo = PUBLIC_ROUTE_SEO['/review-policy-checklist'];
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const toggle = (id: string) =>
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));

  const howToSchema = buildHowToJsonLd({
    name: 'How to Ask for Google Reviews Without Violating Review Policies',
    description:
      'A 7-point checklist for local businesses to collect honest Google reviews and private feedback fairly.',
    steps: CHECKLIST_ITEMS.map((item) => ({ name: item.title, text: item.detail })),
  });

  return (
    <SeoResourceLayout
      id="review-policy-checklist-page"
      path={seo.path}
      title={seo.title}
      description={seo.description}
      badge="Printable Compliance Checklist"
      h1="Google-Safe Review Policy Checklist for Local Businesses"
      quickAnswer="To ask for Google reviews safely: invite every customer equally, show both the Google review link and optional private feedback for every rating (1–5 stars), never offer discounts or gifts, never pre-select stars, and let customers scan from their own phones."
      breadcrumbLabel="Review Policy Checklist"
      faqs={CHECKLIST_FAQS}
      extraSchemas={[{ id: 'seo-howto-checklist', schema: howToSchema }]}
    >
      <div className="flex items-center justify-between flex-wrap gap-3 print:hidden">
        <p className="text-sm text-slate-600">
          Who this is for: shop owners, clinic receptionists, cafe managers, and agency partners training counter staff.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => window.print()}
          leftIcon={<Printer className="w-4 h-4" />}
        >
          Print / Save PDF
        </Button>
      </div>

      <Card className="bg-white border border-slate-200 divide-y divide-slate-100 p-2 sm:p-4">
        {CHECKLIST_ITEMS.map((item, idx) => {
          const isChecked = Boolean(checked[item.id]);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggle(item.id)}
              className="w-full flex items-start gap-3.5 p-4 text-left hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
            >
              {isChecked ? (
                <CheckSquare className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <Square className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
              )}
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {idx + 1}. {item.title}
                </h2>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">{item.detail}</p>
              </div>
            </button>
          );
        })}
      </Card>

      <section className="space-y-2">
        <h2 className="text-2xl font-bold text-slate-900">Neutral Counter Script You Can Use</h2>
        <Card className="bg-slate-900 text-slate-100 p-5 text-sm leading-relaxed">
          &ldquo;Thank you for visiting today! If you have a moment, you can scan this QR code on your phone to share your honest feedback — either on Google or directly with our team privately.&rdquo;
        </Card>
      </section>
    </SeoResourceLayout>
  );
};
