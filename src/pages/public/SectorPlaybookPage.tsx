import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { SeoResourceLayout, SeoFaqItem } from '../../components/seo/SeoResourceLayout';
import { PUBLIC_ROUTE_SEO } from '../../lib/seoConfig';

export type SectorSlug = 'cafes' | 'dental-clinics' | 'salons';

interface SectorConfig {
  routeKey: '/for/cafes' | '/for/dental-clinics' | '/for/salons';
  badge: string;
  h1: string;
  quickAnswer: string;
  breadcrumbLabel: string;
  placements: string[];
  scripts: Array<{ label: string; text: string }>;
  workflows: string[];
  faqs: SeoFaqItem[];
}

const SECTOR_CONFIGS: Record<SectorSlug, SectorConfig> = {
  cafes: {
    routeKey: '/for/cafes',
    badge: 'Playbook • Cafes & Restaurants',
    h1: 'QR Feedback System for Cafes & Restaurants in India',
    quickAnswer:
      'Indian cafes and restaurants can place a ZellonAI QR standee at the billing counter or on table tents. Every diner gets the same question and the same two choices—post an honest review on Google or send private feedback to the manager—with no gating or discounts for reviews.',
    breadcrumbLabel: 'Cafes & Restaurants',
    placements: [
      'Beside the billing counter UPI scanner while guests wait for their bill.',
      'Table tents on dine-in tables (avoid crowded corners where drinks spill).',
      'Small printed slip inside takeaway bags so delivery diners can share feedback later.',
    ],
    scripts: [
      {
        label: 'At Checkout (English)',
        text: '"Thanks for dropping by! Feel free to scan this QR to share honest feedback—either on Google or privately with our team."',
      },
      {
        label: 'At Checkout (Hinglish)',
        text: '"Aane ke liye shukriya! Aap is QR ko scan karke apna honest feedback Google par ya seedha humare manager ko bhej sakte hain."',
      },
    ],
    workflows: [
      'Ask every table or billing guest equally—never skip guests who had a longer wait.',
      'Check the private feedback inbox after lunch and dinner rushes for service notes (temperature, wait time, billing clarity).',
      'Never offer a free dessert or discount in exchange for leaving a Google review.',
    ],
    faqs: [
      {
        q: 'Can restaurants offer a free drink for a Google review?',
        a: 'No. Google prohibits offering discounts, free items, or incentives in exchange for reviews.',
      },
      {
        q: 'Should we put the QR code on tables or at the billing counter?',
        a: 'Both work. Billing counters reach takeaway and dine-in guests right as they finish paying; table tents give dine-in guests time while waiting for the bill.',
      },
    ],
  },
  'dental-clinics': {
    routeKey: '/for/dental-clinics',
    badge: 'Playbook • Dental Clinics',
    h1: 'QR Feedback System for Dental Clinics in India',
    quickAnswer:
      'Dental clinics can display a calm, clear QR standee at the reception desk so patients can share feedback on their own phone after checkout. Every patient sees both choices equally—post a review on Google or send private feedback to clinic management—with no gating and no pre-selected stars.',
    breadcrumbLabel: 'Dental Clinics',
    placements: [
      'Reception desk beside appointment slips or the payment scanner.',
      'Waiting area notice board (clearly labeled as optional feedback).',
      'Post-visit WhatsApp follow-up message sent with the next appointment reminder.',
    ],
    scripts: [
      {
        label: 'At Reception',
        text: '"Take care! If you would like to share feedback about your visit, you can scan this code to post on Google or send a private note to our clinic manager."',
      },
    ],
    workflows: [
      'Never ask patients to share private medical or treatment details inside public Google replies.',
      'Let patients scan using their own smartphone instead of passing a shared clinic tablet.',
      'Review private feedback daily to track waiting times, front-desk clarity, and appointment scheduling.',
    ],
    faqs: [
      {
        q: 'How should a clinic respond to a critical public review?',
        a: 'Keep replies calm, respectful, and privacy-safe. Acknowledge the concern without confirming treatment details, and invite them to call the clinic directly.',
      },
      {
        q: 'Can clinics keep private feedback separate from Google?',
        a: 'Yes, as an optional choice alongside Google. Every rating from 1 to 5 stars must still show the Google review link so patients choose freely.',
      },
    ],
  },
  salons: {
    routeKey: '/for/salons',
    badge: 'Playbook • Salons & Spas',
    h1: 'QR Feedback System for Salons & Spas in India',
    quickAnswer:
      'Salons and spas can place a printable QR standee at the reception checkout desk or styling mirror tray. Every client gets the same neutral ask and both choices: post a review on Google or send private feedback directly to the salon owner.',
    breadcrumbLabel: 'Salons & Spas',
    placements: [
      'Reception checkout counter next to the card machine or UPI standee.',
      'Corner of mirror stations where clients relax during styling or finishing.',
      'Printed follow-up link inside appointment confirmation messages.',
    ],
    scripts: [
      {
        label: 'Stylist / Front-Desk Handoff',
        text: '"Thanks for visiting today! Whenever you have a minute, scan here to share honest feedback—on Google or privately with our owner."',
      },
    ],
    workflows: [
      'Avoid hovering over clients while they type on their phone; let them submit comfortably after checkout.',
      'Track recurring notes in the private feedback inbox (appointment delays, hygiene, consultation clarity).',
      'Never ask staff or family members to review your salon on Google.',
    ],
    faqs: [
      {
        q: 'Can we give ₹100 off the next haircut for a review?',
        a: 'No. Google’s policy prohibits offering discounts, vouchers, or cash in exchange for leaving a review.',
      },
      {
        q: 'How much does ZellonAI cost for a single salon?',
        a: 'Starter is ₹99/month for 1 location. Chains with up to 3 branches can use Growth at ₹499/month (includes instant email alerts for private feedback).',
      },
    ],
  },
};

export const SectorPlaybookPage: React.FC<{ sector: SectorSlug }> = ({ sector }) => {
  const cfg = SECTOR_CONFIGS[sector];
  const seo = PUBLIC_ROUTE_SEO[cfg.routeKey];

  return (
    <SeoResourceLayout
      id={`sector-${sector}-page`}
      path={seo.path}
      title={seo.title}
      description={seo.description}
      badge={cfg.badge}
      h1={cfg.h1}
      quickAnswer={cfg.quickAnswer}
      breadcrumbLabel={cfg.breadcrumbLabel}
      faqs={cfg.faqs}
    >
      <section className="space-y-3">
        <h2 className="text-2xl font-bold text-slate-900">Where to Place Your QR Standee</h2>
        <Card className="bg-white border border-slate-200 p-6">
          <ul className="list-disc list-inside space-y-2 text-sm text-slate-700 leading-relaxed">
            {cfg.placements.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold text-slate-900">Neutral Counter Scripts</h2>
        <div className="grid grid-cols-1 gap-4">
          {cfg.scripts.map((s) => (
            <Card key={s.label} className="bg-slate-900 text-slate-100 p-5 space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                {s.label}
              </span>
              <p className="text-sm leading-relaxed">{s.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold text-slate-900">Policy-Safe Daily Workflow</h2>
        <Card className="bg-white border border-slate-200 p-6">
          <ol className="list-decimal list-inside space-y-2 text-sm text-slate-700 leading-relaxed">
            {cfg.workflows.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
          <p className="text-xs text-slate-500 mt-4 pt-3 border-t border-slate-100">
            Explore other sector guides:{' '}
            <Link to="/for/cafes" className="text-indigo-600 hover:underline font-medium">Cafes</Link>
            {' • '}
            <Link to="/for/dental-clinics" className="text-indigo-600 hover:underline font-medium">Dental Clinics</Link>
            {' • '}
            <Link to="/for/salons" className="text-indigo-600 hover:underline font-medium">Salons</Link>
            {' • '}
            <Link to="/pricing" className="text-indigo-600 hover:underline font-medium">INR Pricing</Link>
          </p>
        </Card>
      </section>
    </SeoResourceLayout>
  );
};
