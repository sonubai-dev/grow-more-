import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { SeoResourceLayout } from '../../components/seo/SeoResourceLayout';
import { PUBLIC_ROUTE_SEO } from '../../lib/seoConfig';

const GATING_FAQS = [
  {
    q: 'Why does Google prohibit review gating?',
    a: 'Under Google’s Maps User Generated Content Policy (Fake & Misleading Content), businesses must not "discourage or prohibit negative reviews, or selectively solicit positive reviews from customers." Review gating artificially hides negative experiences and distorts public ratings.',
  },
  {
    q: 'Can I still offer a private feedback form to customers?',
    a: 'Yes, as long as the private feedback form is offered alongside—not instead of—the public Google review link for every customer regardless of their rating.',
  },
  {
    q: 'What should I do instead of a star-rating filter?',
    a: 'Ask every customer the same neutral question and display both choices clearly: "Post my review on Google" and "Send private feedback to our team."',
  },
];

export const ReviewGatingExplainerPage: React.FC = () => {
  const seo = PUBLIC_ROUTE_SEO['/review-gating-vs-asking-everyone'];

  return (
    <SeoResourceLayout
      id="review-gating-explainer-page"
      path={seo.path}
      title={seo.title}
      description={seo.description}
      badge="Policy Explainer"
      h1="Review Gating vs Asking Everyone Equally"
      quickAnswer="Review gating filters customers by sentiment and only sends happy customers to Google while diverting unhappy customers to a private form—which violates Google's review policies. Asking everyone equally gives every customer (1–5 stars) the same two choices: post a review on Google or send private feedback."
      breadcrumbLabel="Review Gating vs Asking Everyone"
      faqs={GATING_FAQS}
    >
      <section className="space-y-3">
        <h2 className="text-2xl font-bold text-slate-900">Side-by-Side Comparison</h2>
        <div className="overflow-x-auto bg-white border border-slate-200 rounded-2xl">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                <th className="p-3.5 font-bold">Practice</th>
                <th className="p-3.5 font-bold text-rose-700">Review Gating (Avoid)</th>
                <th className="p-3.5 font-bold text-emerald-700">Same Ask, Both Choices</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-600">
              <tr>
                <td className="p-3.5 font-medium text-slate-900">Who sees Google link?</td>
                <td className="p-3.5">Only high ratings (e.g., 4 or 5 stars)</td>
                <td className="p-3.5">Every customer (1 to 5 stars)</td>
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-slate-900">Private feedback form</td>
                <td className="p-3.5">Shown only to unhappy customers, hiding Google</td>
                <td className="p-3.5">Available for every rating alongside Google</td>
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-slate-900">Pre-selected stars / scripts</td>
                <td className="p-3.5">Often pushes 5-star wording or pre-selected ratings</td>
                <td className="p-3.5">Never pre-selected; customers write their own words</td>
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-slate-900">Incentives</td>
                <td className="p-3.5">Sometimes trades perks for positive reviews</td>
                <td className="p-3.5">No discounts, cash, or gifts for reviews</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold text-slate-900">What to Do Instead</h2>
        <Card className="bg-white border border-slate-200 p-6 space-y-2 text-sm text-slate-700 leading-relaxed">
          <ol className="list-decimal list-inside space-y-2">
            <li>Display one neutral QR code at your counter or reception desk.</li>
            <li>Show the same two options for every rating: <strong>Post my review on Google</strong> or <strong>Send private feedback</strong>.</li>
            <li>Follow up respectfully on private feedback notes and reply calmly to public reviews.</li>
          </ol>
          <p className="pt-2">
            See our printable{' '}
            <Link to="/review-policy-checklist" className="text-indigo-600 hover:underline font-medium">
              Google-Safe Review Policy Checklist
            </Link>{' '}
            for staff training.
          </p>
        </Card>
      </section>
    </SeoResourceLayout>
  );
};
