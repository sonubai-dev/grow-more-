import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Star,
  ArrowRight,
  ShieldCheck,
  Zap,
  TrendingUp,
  QrCode,
  BellRing,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MessageSquare,
  Building,
  Smartphone,
  Lock,
  ThumbsUp,
  HeartHandshake
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Navbar } from '../../components/layout/Navbar';
import { Footer } from '../../components/layout/Footer';
import { InteractiveReviewSandbox } from '../../components/public/InteractiveReviewSandbox';
import { buildSignupUrlWithRef, captureReferralFromUrl } from '../../lib/referralTracker';
import { PUBLIC_ROUTE_SEO, SITE_URL } from '../../lib/seoConfig';
import { applyPageSeoMetadata, buildFaqPageJsonLd, injectJsonLdScripts } from '../../lib/seoHead';

export const LandingPage: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [referralCode, setReferralCode] = useState<string>(() => captureReferralFromUrl());

  const faqs = [
    {
      q: 'How does ZellonAI help get more Google Reviews?',
      a: 'ZellonAI gives your business a custom review link and printable QR code. Every customer gets the same question and the same two choices — post a review on Google or send private feedback directly to your team.',
    },
    {
      q: 'What happens when a customer selects a lower rating?',
      a: 'Every rating from 1 to 5 stars sees the exact same two choices. Customers can always choose to post on Google or send private feedback directly to your business inbox so your team can follow up.',
    },
    {
      q: 'How does ZellonAI handle Google review policies?',
      a: 'ZellonAI is designed around Google’s review policies (not affiliated with Google): no review gating, no incentives, and no pre-selected stars. Every customer gets the same ask and the same two choices.',
    },
    {
      q: 'Do customers need to download an app?',
      a: 'Not at all. The review link opens instantly in any mobile browser (Safari, Chrome, etc.) via SMS, email, or QR code scan with zero sign-in barriers.',
    },
    {
      q: 'How quickly can we set up ZellonAI?',
      a: 'Under 2 minutes. Enter your business name, connect your Google Maps Place ID, and your public review link (`zellonai.online/r/your-business`) and QR code are instantly active.',
    },
  ];

  useEffect(() => {
    const captured = captureReferralFromUrl(window.location.search);
    if (captured) setReferralCode(captured);

    const seo = PUBLIC_ROUTE_SEO['/'];
    const cleanMeta = applyPageSeoMetadata({
      title: seo.title,
      description: seo.description,
      canonicalUrl: seo.canonicalUrl,
      ogType: 'website',
    });

    const cleanSchema = injectJsonLdScripts([
      {
        id: 'seo-landing-faq-schema',
        schema: buildFaqPageJsonLd(faqs),
      },
      {
        id: 'seo-landing-breadcrumb-schema',
        schema: {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          ],
        },
      },
    ]);

    return () => {
      cleanMeta();
      cleanSchema();
    };
  }, []);

  const pricingPlans = [
    {
      name: 'Starter',
      price: '₹99',
      period: '/month',
      description: 'Simple and honest starter plan for single-location small businesses.',
      features: [
        '1 Business Location',
        'Custom Review Link (/r/your-name)',
        'Printable QR Code Generator',
        'Same question, both choices',
        'Private Dashboard Feedback Inbox',
        'Standard Analytics Dashboard',
      ],
      popular: false,
      cta: 'Get Started at ₹99',
    },
    {
      name: 'Growth',
      price: '₹499',
      period: '/month',
      description: 'Our most popular plan for dental offices, restaurants, and clinics.',
      features: [
        'Up to 3 Business Locations',
        'One-tap Google review option',
        'Instant alerts for private feedback',
        'Custom Branding & Color Customizer',
        'In-depth Conversion Analytics',
        'Team Member Access (5 seats)',
        'Priority Customer Support',
      ],
      popular: true,
      cta: 'Get Started at ₹499',
    },
    {
      name: 'Enterprise',
      price: '₹1,499',
      period: '/month',
      description: 'For multi-location franchises, medical groups, and agencies.',
      features: [
        'Unlimited Business Locations',
        'Multi-Tenant Admin Portal',
        'Custom Domain Support',
        'API & Webhook Integrations',
        'Dedicated Account Manager',
        'Custom Staff Training & SLA',
      ],
      popular: false,
      cta: 'Get Enterprise at ₹1,499',
    },
  ];

  const signupTarget = buildSignupUrlWithRef('/signup', referralCode);

  return (
    <div id="landing-page-root" className="min-h-screen flex flex-col bg-white">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28 border-b border-slate-100 bg-linear-to-b from-indigo-50/40 via-white to-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-6">
            {/* Top Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-100/80 text-indigo-800 text-xs font-bold tracking-wide border border-indigo-200/60 shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Built around Google&apos;s review policies • No gating</span>
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.12]">
              Ask every customer. <span className="text-indigo-600">Let every customer choose.</span>
            </h1>

            {/* Subheadline / Product Explanation */}
            <p className="text-lg sm:text-xl text-slate-600 leading-relaxed max-w-2xl mx-auto">
              One QR code and review link for every customer. Everyone gets the same question and the same two choices: post a review on Google or send private feedback directly to you.
            </p>

            {/* CTA Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
              <Link to={signupTarget} className="w-full sm:w-auto">
                <Button id="hero-cta-signup" variant="primary" size="lg" className="w-full sm:w-auto shadow-md shadow-indigo-200" rightIcon={<ArrowRight className="w-4 h-4" />}>
                  Start Free 14-Day Trial
                </Button>
              </Link>
              <a href="#interactive-simulator" className="w-full sm:w-auto">
                <Button id="hero-cta-demo" variant="outline" size="lg" className="w-full sm:w-auto" leftIcon={<Sparkles className="w-4 h-4 text-indigo-600" />}>
                  Try Live Simulator
                </Button>
              </a>
              <a href="https://g.page/r/CaN_yK2UD5qJEBM/review" target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
                <Button id="hero-cta-live-review" variant="ghost" size="lg" className="w-full sm:w-auto text-slate-700 hover:text-indigo-600 hover:bg-slate-100" leftIcon={<Star className="w-4 h-4 text-amber-500 fill-amber-500" />}>
                  Live Review Link
                </Button>
              </a>
            </div>

            {/* Micro reassurance badges */}
            <div className="pt-4 flex flex-wrap items-center justify-center gap-6 text-xs font-semibold text-slate-500">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> No Credit Card Required
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Setup in Under 2 Minutes
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Cancel Anytime
              </span>
            </div>
          </div>

          {/* Product Dashboard Visual Preview */}
          <div className="mt-14 max-w-5xl mx-auto">
            <div className="relative rounded-2xl p-2 bg-slate-900/5 ring-1 ring-slate-900/10 shadow-2xl backdrop-blur-xs">
              <div className="rounded-xl bg-white border border-slate-200 overflow-hidden shadow-inner">
                {/* Mock Window Top Bar */}
                <div className="bg-slate-100 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-rose-400" />
                    <div className="w-3 h-3 rounded-full bg-amber-400" />
                    <div className="w-3 h-3 rounded-full bg-emerald-400" />
                    <span className="text-xs font-medium text-slate-500 ml-2">https://ZellonAI.com/dashboard</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-600 bg-slate-200/80 px-2 py-0.5 rounded border border-slate-300">Illustrative sample — not real customer data</span>
                  </div>
                </div>

                {/* Dashboard Screenshot Mock Layout */}
                <div className="p-6 bg-slate-50 grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <p className="text-xs text-slate-500 font-medium">Total Feedback (Sample)</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">12</p>
                    <p className="text-xs text-slate-500 font-medium mt-1">Illustrative count</p>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <p className="text-xs text-slate-500 font-medium">Average Rating (Sample)</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 flex items-center gap-1">
                      4.2 <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    </p>
                    <p className="text-xs text-slate-500 font-medium mt-1">Illustrative average</p>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <p className="text-xs text-slate-500 font-medium">Private Feedback (Sample)</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">4</p>
                    <p className="text-xs text-slate-500 font-medium mt-1">Sent to inbox</p>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <p className="text-xs text-slate-500 font-medium">Google Link Clicks (Sample)</p>
                    <p className="text-2xl font-bold text-indigo-600 mt-1">8</p>
                    <p className="text-xs text-slate-500 font-medium mt-1">Customer-initiated</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Try-Before-Signup Sandbox */}
      <InteractiveReviewSandbox />

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-2">Simple 3-Step Flow</h2>
            <p className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              How ZellonAI Collects Honest Customer Feedback
            </p>
            <p className="text-slate-600 text-base mt-3">
              A frictionless bridge between your counter, tables, or checkout and your public Google Maps listing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <Card className="relative p-6 sm:p-8 bg-white border border-slate-200 flex flex-col items-start">
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 font-bold text-lg flex items-center justify-center mb-6">
                1
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Share Your Custom Link</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-4">
                Customers scan your desk QR stand, click your SMS checkout receipt, or visit your branded link (e.g. <span className="font-mono text-indigo-600 font-semibold">ZellonAI.com/r/your-biz</span>).
              </p>
              <div className="mt-auto w-full pt-4 border-t border-slate-100 flex items-center gap-2 text-xs font-medium text-slate-500">
                <QrCode className="w-4 h-4 text-indigo-600" />
                <span>QR stands, SMS, & email ready</span>
              </div>
            </Card>

            {/* Step 2 */}
            <Card className="relative p-6 sm:p-8 bg-white border border-slate-200 flex flex-col items-start">
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 font-bold text-lg flex items-center justify-center mb-6">
                2
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Customer Rates 1 to 5 Stars</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-4">
                Customers answer a single simple question: "How was your experience?" on a clean mobile-friendly screen with zero logins.
              </p>
              <div className="mt-auto w-full pt-4 border-t border-slate-100 flex items-center gap-2 text-xs font-medium text-slate-500">
                <Smartphone className="w-4 h-4 text-indigo-600" />
                <span>3-second completion time</span>
              </div>
            </Card>

            {/* Step 3 */}
            <Card className="relative p-6 sm:p-8 bg-white border-2 border-indigo-500/40 shadow-sm flex flex-col items-start">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white font-bold text-lg flex items-center justify-center mb-6">
                3
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Same Two Choices for Everyone</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-4">
                After selecting any rating from 1 to 5 stars, every customer sees both options: <strong className="text-slate-900">post a review on Google</strong> or <strong className="text-slate-900">send private feedback</strong> to your team.
              </p>
              <div className="mt-auto w-full pt-4 border-t border-slate-100 flex items-center gap-2 text-xs font-medium text-emerald-700">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>No gating • No incentives • No pre-selected stars</span>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-2">Powerful Features</h2>
            <p className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Everything Your Business Needs to Listen and Respond
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <Card className="p-6">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                <TrendingUp className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">One-Tap Google Review Option</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Connect your Google Business Profile review link. Every customer can open Google Reviews in one tap — stars are never pre-selected.
              </p>
            </Card>

            <Card className="p-6">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Private Feedback Inbox</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Give every customer the option to send private feedback directly to your team so you can follow up and improve service quality.
              </p>
            </Card>

            <Card className="p-6">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
                <BellRing className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Real-Time Team Alerts</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Get immediate notification via email and SMS the second a customer submits feedback, giving you instant response agility.
              </p>
            </Card>

            <Card className="p-6">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-4">
                <QrCode className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Printable QR Generator</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Generate high-resolution QR codes formatted for table tents, counter acrylics, business cards, and receipt printers.
              </p>
            </Card>

            <Card className="p-6">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Conversion Funnel Analytics</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Track how many customers opened your link, their star distribution, and the exact conversion rate to Google Reviews.
              </p>
            </Card>

            <Card className="p-6">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-4">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Custom Brand Theming</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Customize colors, logos, headlines, and thank-you messages to match your clinic or restaurant branding seamlessly.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* Dashboard Preview Section */}
      <section id="preview" className="py-20 bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <Badge variant="purple" size="md">Intuitive Control Center</Badge>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                All Your Customer Sentiments in One Single Clean View
              </h2>
              <p className="text-slate-300 text-base leading-relaxed">
                ZellonAI provides clear operational visibility. See incoming ratings, respond to private feedback notes, and track how customers choose to share their experience.
              </p>

              <div className="space-y-3 pt-2">
                <div className="flex items-start gap-3">
                  <div className="p-1 rounded-full bg-emerald-500/20 text-emerald-400 mt-1">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">Feedback Categorization</h4>
                    <p className="text-xs text-slate-400">View customer-initiated Google review clicks alongside private feedback notes.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="p-1 rounded-full bg-emerald-500/20 text-emerald-400 mt-1">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">Multi-Location Capable</h4>
                    <p className="text-xs text-slate-400">Manage multiple clinics, dining outlets, or stores from a single login.</p>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center gap-4">
                <Link to="/dashboard">
                  <Button id="preview-dashboard-btn" variant="primary" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
                    Open Business Dashboard Demo
                  </Button>
                </Link>
              </div>
            </div>

            {/* Right Card */}
            <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between pb-4 border-b border-slate-700">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center font-bold text-white text-xs">
                    AD
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">Example Clinic (Sample)</p>
                    <p className="text-xs text-slate-400">Illustrative sample — not real customer data</p>
                  </div>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-700 text-slate-200">
                  Sample View
                </span>
              </div>

              {/* Sample feedback entries */}
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/80">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-white">Sample Customer A</span>
                    <span className="text-emerald-400 font-bold">Chose: Post on Google</span>
                  </div>
                  <p className="text-xs text-slate-300">&quot;Friendly staff and clear explanation during the appointment.&quot;</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/80">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-white">Sample Customer B</span>
                    <span className="text-slate-300 font-bold">Chose: Private Feedback</span>
                  </div>
                  <p className="text-xs text-slate-300">&quot;Waiting time was longer than expected today.&quot;</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-2">Simple & Honest Pricing (INR)</h2>
            <p className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Invest in More Reviews and Higher Customer Retention
            </p>
            <p className="text-slate-600 text-base mt-3">
              Simple, transparent pricing with no hidden charges. All plans include a 14-day free trial.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {pricingPlans.map((plan, i) => (
              <Card
                key={i}
                className={`relative p-8 flex flex-col justify-between ${
                  plan.popular ? 'border-2 border-indigo-600 shadow-xl bg-white scale-[1.02]' : 'bg-white border-slate-200'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 bg-indigo-600 text-white rounded-full text-xs font-bold uppercase tracking-wider shadow-sm">
                    Most Popular
                  </div>
                )}
                <div>
                  <h3 className="text-xl font-bold text-slate-900">{plan.name}</h3>
                  <p className="text-xs text-slate-500 mt-1 min-h-[32px]">{plan.description}</p>
                  <div className="mt-4 mb-6">
                    <span className="text-4xl font-extrabold text-slate-900">{plan.price}</span>
                    <span className="text-sm font-medium text-slate-500">{plan.period}</span>
                  </div>

                  <ul className="space-y-3 mb-8 text-sm text-slate-600">
                    {plan.features.map((feat, fi) => (
                      <li key={fi} className="flex items-center gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link to={signupTarget} className="w-full">
                  <Button
                    variant={plan.popular ? 'primary' : 'outline'}
                    className="w-full"
                    size="md"
                  >
                    {plan.cta}
                  </Button>
                </Link>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-2">Common Questions</h2>
            <p className="text-3xl font-extrabold text-slate-900 tracking-tight">
              Frequently Asked Questions
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div
                  key={index}
                  className="rounded-2xl border border-slate-200 overflow-hidden transition-colors"
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    className="w-full flex items-center justify-between p-5 text-left font-bold text-slate-900 hover:bg-slate-50 transition-colors"
                  >
                    <span>{faq.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-5 h-5 text-indigo-600 shrink-0" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="p-5 pt-0 text-sm text-slate-600 leading-relaxed border-t border-slate-100 bg-slate-50/50">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA Banner */}
      <section className="py-20 bg-linear-to-b from-indigo-950 via-slate-900 to-slate-950 text-white border-t border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold border border-indigo-400/30">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Honest Feedback, Simple QR</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Ready to Ask Every Customer Fairly?
          </h2>
          <p className="text-indigo-100/80 text-base max-w-xl mx-auto leading-relaxed">
            Set up one QR code and review link built around Google&apos;s review policies — same ask and same two choices for every customer.
          </p>
          <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link to={signupTarget} className="w-full sm:w-auto">
              <Button
                id="cta-signup-btn"
                variant="white"
                size="lg"
                className="w-full sm:w-auto font-bold shadow-lg"
                rightIcon={<ArrowRight className="w-4 h-4 text-indigo-600" />}
              >
                Create Your Review Link Now
              </Button>
            </Link>
            <a href="https://g.page/r/CaN_yK2UD5qJEBM/review" target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
              <Button
                id="cta-demo-review-btn"
                variant="outline-white"
                size="lg"
                className="w-full sm:w-auto font-semibold"
              >
                View Customer Experience
              </Button>
            </a>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};
