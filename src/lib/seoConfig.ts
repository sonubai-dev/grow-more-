export const SITE_URL = 'https://zellonai.online';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;
export const LAST_UPDATED_DATE = '2026-12-25';
export const LAST_UPDATED_LABEL = 'December 25, 2026';

export const GOOGLE_REVIEW_POLICY_URL =
  'https://support.google.com/contributionpolicy/answer/7400114';
export const GOOGLE_POLICY_VERIFIED_LABEL = 'December 25, 2026';

export const COMPANY_INFO = {
  legalName: 'Solita Solutions',
  brandName: 'ZellonAI',
  email: 'help.solita@gmail.com',
  phoneDisplay: '+91 9341718066',
  phoneE164: '+91-9341718066',
  whatsappUrl: 'https://wa.me/919341718066',
  locality: 'Gaya',
  region: 'Bihar',
  postalCode: '824232',
  country: 'IN',
  countryName: 'India',
  addressLine: 'Gaya, Bihar 824232, India',
} as const;

/**
 * Canonical INR pricing matching lib/server/security.ts (SERVER_PLAN_PRICING_INR).
 */
export const CANONICAL_PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    priceInr: 99,
    priceLabel: '₹99',
    period: '/month',
    locations: '1 business location',
    description: 'Simple plan for single-location local shops, stalls, and clinics.',
    features: [
      '1 Business Location',
      'Custom Review Link (/r/your-name)',
      'Printable A5/A4 QR Code Generator',
      'Same question, both choices (no gating)',
      'Private Dashboard Feedback Inbox',
      'Standard Analytics Dashboard',
    ],
    popular: false,
    cta: 'Start Free 14-Day Trial',
  },
  {
    id: 'growth',
    name: 'Growth',
    priceInr: 499,
    priceLabel: '₹499',
    period: '/month',
    locations: 'Up to 3 business locations',
    description: 'For growing cafes, clinics, salons, and multi-outlet local brands.',
    features: [
      'Up to 3 Business Locations',
      'One-tap Google review option (no pre-selected stars)',
      'Instant email alerts for private feedback',
      'Custom Branding & Color Customizer',
      'In-depth Conversion Analytics',
      'Team Member Access (5 seats)',
      'Priority Customer Support',
    ],
    popular: true,
    cta: 'Get Started at ₹499',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    priceInr: 1499,
    priceLabel: '₹1,499',
    period: '/month',
    locations: 'Unlimited business locations',
    description: 'For multi-location franchises, medical groups, and local agencies.',
    features: [
      'Unlimited Business Locations',
      'Multi-Tenant Admin Portal',
      'Custom Domain Support',
      'API & Webhook Integrations',
      'Dedicated Account Manager',
      'Custom Staff Training & Support',
    ],
    popular: false,
    cta: 'Get Enterprise at ₹1,499',
  },
] as const;

export interface StaticRouteSeo {
  path: string;
  title: string;
  description: string;
  canonicalUrl: string;
  primaryKeyword: string;
  ogType?: 'website' | 'article';
  robots?: string;
}

export const PUBLIC_ROUTE_SEO: Record<string, StaticRouteSeo> = {
  '/': {
    path: '/',
    title: 'ZellonAI — Google-Safe QR Feedback & Review System for India',
    description:
      'Collect honest customer feedback with one counter QR code. Same ask and same two choices for every customer: post on Google or send private feedback. From ₹99/mo.',
    canonicalUrl: `${SITE_URL}/`,
    primaryKeyword: 'Google review QR code India',
  },
  '/pricing': {
    path: '/pricing',
    title: 'ZellonAI Pricing — ₹99, ₹499 & ₹1,499/mo INR Plans',
    description:
      'Simple INR pricing for Indian businesses: Starter ₹99/mo, Growth ₹499/mo, and Enterprise ₹1,499/mo. Every plan includes a 14-day free trial and no review gating.',
    canonicalUrl: `${SITE_URL}/pricing`,
    primaryKeyword: 'ZellonAI pricing',
  },
  '/partner': {
    path: '/partner',
    title: 'ZellonAI Partner Program — 5-Month Recurring Commission',
    description:
      'Join the ZellonAI Partner Program for print studios, designers, freelancers, and students. Earn ₹50/mo (₹99 plan) or 50% share (₹499 plan) for 5 billing months.',
    canonicalUrl: `${SITE_URL}/partner`,
    primaryKeyword: 'ZellonAI partner program',
  },
  '/blog': {
    path: '/blog',
    title: 'ZellonAI Blog — Google-Safe Review & Local SEO Guides',
    description:
      'Practical guides for Indian shops, clinics, cafes, and freelancers on asking for Google reviews fairly, counter QR placement, and handling negative feedback.',
    canonicalUrl: `${SITE_URL}/blog`,
    primaryKeyword: 'how to ask for Google reviews India',
  },
  '/review-policy-checklist': {
    path: '/review-policy-checklist',
    title: 'Google-Safe Review Checklist (Printable) — ZellonAI',
    description:
      'Free printable checklist for Indian businesses to ask for Google reviews fairly: no gating, no incentives, no pre-selected stars, and neutral counter scripts.',
    canonicalUrl: `${SITE_URL}/review-policy-checklist`,
    primaryKeyword: 'Google review policy checklist',
  },
  '/review-gating-vs-asking-everyone': {
    path: '/review-gating-vs-asking-everyone',
    title: 'Review Gating vs Asking Everyone Equally — ZellonAI',
    description:
      'Understand why Google prohibits review gating, what counts as selective solicitation, and how a same-ask two-choice QR flow collects honest feedback instead.',
    canonicalUrl: `${SITE_URL}/review-gating-vs-asking-everyone`,
    primaryKeyword: 'what is review gating',
  },
  '/for/cafes': {
    path: '/for/cafes',
    title: 'ZellonAI for Cafes & Restaurants — Table & Counter QR Guide',
    description:
      'Practical QR feedback playbook for Indian cafes and restaurants: table tent vs billing counter placement, neutral staff scripts, and honest feedback FAQs.',
    canonicalUrl: `${SITE_URL}/for/cafes`,
    primaryKeyword: 'customer feedback system for cafes India',
  },
  '/for/dental-clinics': {
    path: '/for/dental-clinics',
    title: 'ZellonAI for Dental Clinics — Reception Desk QR Guide',
    description:
      'A calm, policy-safe feedback workflow for dental clinics in India: reception QR placement, patient privacy notes, and equal choices for every rating.',
    canonicalUrl: `${SITE_URL}/for/dental-clinics`,
    primaryKeyword: 'customer feedback system for dental clinics India',
  },
  '/for/salons': {
    path: '/for/salons',
    title: 'ZellonAI for Salons & Spas — Mirror & Checkout QR Guide',
    description:
      'Simple QR feedback playbook for Indian salons and spas: stylist handoff scripts, billing desk placement, and private inbox alerts without review gating.',
    canonicalUrl: `${SITE_URL}/for/salons`,
    primaryKeyword: 'customer feedback system for salons India',
  },
  '/google-guidelines': {
    path: '/google-guidelines',
    title: 'Google Policy Guidelines for Local Reviews — ZellonAI',
    description:
      'Overview of Google Maps User Generated Content Policies covering review gating, incentives, conflicts of interest, and how ZellonAI designs around them.',
    canonicalUrl: `${SITE_URL}/google-guidelines`,
    primaryKeyword: 'Google review policy guidelines',
  },
  '/about': {
    path: '/about',
    title: 'About ZellonAI & Solita Solutions — Gaya, Bihar, India',
    description:
      'Learn about Solita Solutions, the team behind ZellonAI, our Google-policy-safe approach to customer feedback, and how to cite our product and guides.',
    canonicalUrl: `${SITE_URL}/about`,
    primaryKeyword: 'about ZellonAI Solita Solutions',
  },
  '/contact': {
    path: '/contact',
    title: 'Contact ZellonAI — Support & Inquiries (Solita Solutions)',
    description:
      'Reach ZellonAI and Solita Solutions in Gaya, Bihar, India via email (help.solita@gmail.com), phone, or WhatsApp (+91 9341718066) for support or enterprise questions.',
    canonicalUrl: `${SITE_URL}/contact`,
    primaryKeyword: 'contact ZellonAI',
  },
  '/legal': {
    path: '/legal',
    title: 'Legal & Compliance Hub — ZellonAI',
    description:
      'Privacy Policy, Terms of Service, Google Policy Guidelines, and Security & GDPR documentation for ZellonAI by Solita Solutions.',
    canonicalUrl: `${SITE_URL}/legal`,
    primaryKeyword: 'ZellonAI legal',
  },
  '/privacy': {
    path: '/privacy',
    title: 'Privacy Policy — ZellonAI',
    description:
      'How ZellonAI and Solita Solutions collect, process, store, and protect business and customer feedback data.',
    canonicalUrl: `${SITE_URL}/privacy`,
    primaryKeyword: 'ZellonAI privacy policy',
  },
  '/terms': {
    path: '/terms',
    title: 'Terms of Service — ZellonAI',
    description:
      'Terms and conditions governing use of ZellonAI subscriptions, trials, review portals, and partner accounts.',
    canonicalUrl: `${SITE_URL}/terms`,
    primaryKeyword: 'ZellonAI terms of service',
  },
  '/security': {
    path: '/security',
    title: 'Security & GDPR — ZellonAI',
    description:
      'Security practices, encryption standards, access controls, and data protection principles used by ZellonAI.',
    canonicalUrl: `${SITE_URL}/security`,
    primaryKeyword: 'ZellonAI security',
  },
};
