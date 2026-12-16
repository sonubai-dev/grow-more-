import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  BadgeIndianRupee,
  Briefcase,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Gift,
  HelpCircle,
  Lock,
  Mail,
  Megaphone,
  MessageSquareText,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  Store,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Input } from '../ui/Input';
import {
  CalculatorPlanMix,
  calculateFiveMonthEarnings,
  formatCalculatorInr,
  GROWTH_MONTHLY_COMMISSION,
  RECURRING_MONTHS_CAP,
  STARTER_MONTHLY_COMMISSION,
} from '../../lib/partnerCalculator';
import { Footer } from '../layout/Footer';

export interface PartnerLandingExperienceProps {
  authTab: 'signup' | 'login';
  setAuthTab: (tab: 'signup' | 'login') => void;
  fullName: string;
  setFullName: (val: string) => void;
  email: string;
  setEmail: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
  preferredCode: string;
  setPreferredCode: (val: string) => void;
  initialUpi: string;
  setInitialUpi: (val: string) => void;
  submittingAuth: boolean;
  pendingConfirmMsg: string | null;
  onSignup: (e: React.FormEvent) => void;
  onLogin: (e: React.FormEvent) => void;
  minPayoutAmountInr: number;
}

type PitchTabId = 'whatsapp' | 'inshop' | 'reasons';

const PITCH_SCRIPTS: Record<
  PitchTabId,
  {
    label: string;
    title: string;
    body: string;
    bullets?: string[];
  }
> = {
  whatsapp: {
    label: 'WhatsApp Message',
    title: 'WhatsApp Message (Hinglish / English) — Send to Known Shop Owners',
    body: `Namaste sir! Main aapki shop ka Google Maps rating tezi se badhane ke liye ek smart AI Review QR system share kar raha hoon (ZellonAI).\n\nCounter par UPI standee ke paas lagane se:\n1️⃣ Happy customers (4-5★) seedha Google Maps par 15 sec me review daal dete hain.\n2️⃣ Agar koi customer unhappy (1-3★) ho to uska feedback privately aapke dashboard pe aata hai, public Google rating kharab nahi hoti.\n\n14-Day Free Trial hai (uske baad sirf ₹99/mo). Mere link se apni dukan ka QR banwa lijiye — 1 minute lagta hai:\nhttps://zellonai.online/?ref=YOUR_CODE`,
  },
  inshop: {
    label: 'In-Shop 30-Sec Pitch',
    title: 'In-Shop 30-Second Pitch — For Printing, Graphic Design & Visiting Card Studios',
    body: `"Sir, aapne menu cards / visiting cards / counter standee print karwaye hain — main iske saath aapko ek Smart Google Review QR code bhi de sakta hoon. Aapke billing counter par lagne se har happy customer 2 tap me 5-star review dega, aur 1-3 star complaint public jaane se pehle aapke paas aa jayegi. Pehle 14 din bilkul free hai, main abhi 1 minute me setup kar deta hoon."`,
  },
  reasons: {
    label: 'Why Shops Say Yes',
    title: 'Why Local Businesses Say Yes Instantly',
    body: `Top 3 reasons Indian shops, cafes, salons, and clinics activate ZellonAI:\n\n• 1-Minute Zero-Tech Setup: Enter shop name + Google Review link, download 300 DPI print-ready A5/A4 QR standee right away.\n• AI Writes Natural Google Reviews: Busy customers get helpful review starters so 5-star reviews don't stall at blank text boxes.\n• Higher Google Maps Rank: Steady weekly 5-star reviews + private 1-3 star recovery puts their shop into the Google Maps Top 3 Pack.`,
    bullets: [
      '1-Minute Setup: Instantly downloads 300 DPI A5/A4 printable counter standees.',
      'AI Review Helper: Suggests natural-sounding drafts so customers actually finish posting on Google.',
      'Higher Google Maps Rank: Steady 5-star velocity + private 1–3★ interception protects reputation.',
    ],
  },
};

const PARTNER_FAQS = [
  {
    q: 'When do I earn my commission — and how long does it last?',
    a: 'You do NOT earn for free trial signups alone (preventing fake signups). As soon as your referred business activates a paid plan (₹99 Starter or ₹499 Growth), Month 1 commission is credited immediately, and you keep earning every billing month for up to 5 months as long as the shop stays subscribed.',
  },
  {
    q: 'How much do I earn on the ₹99 vs ₹499 plan?',
    a: 'For the ₹99 Starter plan, you earn ₹50/month × 5 months (₹250 total per shop). For the ₹499 Growth plan, you earn 50% revenue share/month × 5 months (₹249.50/month = ₹1,247.50 total per shop).',
  },
  {
    q: 'What happens if a shop upgrades from ₹99 to ₹499 in Month 2?',
    a: 'Commission is calculated dynamically on every billing cycle! If a shop starts on ₹99 in Month 1 (₹50 earned) and upgrades to ₹499 in Month 2, Months 2–5 automatically pay you 50% of ₹499 (₹249.50/month) automatically upon payment confirmation.',
  },
  {
    q: 'How do UPI payouts and minimum withdrawal work?',
    a: 'All monthly commissions accumulate in your Available Balance inside the /partner dashboard. Save any valid UPI ID (@okicici, @ybl, @paytm, etc.), and once your balance reaches ₹200, click Request Payout to receive an admin-verified UPI transfer with a UTR confirmation email.',
  },
  {
    q: 'Is there any limit on how many shops I can refer?',
    a: 'Zero limits and zero targets. Whether you onboard 5 neighborhood cafes as a college student or bundle QR standees for 80 print clients at your design studio, every active paid shop earns recurring payouts for 5 months.',
  },
  {
    q: 'Do I need technical skills, coding knowledge, or GST registration?',
    a: 'None required. Just sign up free in 30 seconds, share your referral link (or open it while standing at the shopkeeper’s counter), and track everything live in your dashboard.',
  },
];

export const PartnerLandingExperience: React.FC<PartnerLandingExperienceProps> = ({
  authTab,
  setAuthTab,
  fullName,
  setFullName,
  email,
  setEmail,
  password,
  setPassword,
  preferredCode,
  setPreferredCode,
  initialUpi,
  setInitialUpi,
  submittingAuth,
  pendingConfirmMsg,
  onSignup,
  onLogin,
  minPayoutAmountInr,
}) => {
  const [shopCount, setShopCount] = useState<number>(15);
  const [planMix, setPlanMix] = useState<CalculatorPlanMix>('growth');
  const [activePitchTab, setActivePitchTab] = useState<PitchTabId>('whatsapp');
  const [copiedPitch, setCopiedPitch] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const calcResult = useMemo(
    () => calculateFiveMonthEarnings(shopCount, planMix),
    [shopCount, planMix]
  );

  const scrollToSection = (id: string, tab?: 'signup' | 'login') => {
    if (tab) setAuthTab(tab);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCopyPitch = async () => {
    try {
      await navigator.clipboard.writeText(PITCH_SCRIPTS[activePitchTab].body);
      setCopiedPitch(true);
      setTimeout(() => setCopiedPitch(false), 2000);
    } catch {
      // Clipboard fallback ignored quietly
    }
  };

  return (
    <div id="partner-landing-root" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Sticky Partner Header */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm shadow-indigo-200">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-extrabold text-slate-900 tracking-tight">
                Zellon<span className="text-indigo-600">AI</span>
              </span>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                Partners
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => scrollToSection('partner-calculator-section')}
              className="hover:text-indigo-600 transition-colors cursor-pointer"
            >
              Earnings Calculator
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('partner-how-it-works')}
              className="hover:text-indigo-600 transition-colors cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('partner-playbook-section')}
              className="hover:text-indigo-600 transition-colors cursor-pointer"
            >
              Pitch Scripts
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('partner-faq-section')}
              className="hover:text-indigo-600 transition-colors cursor-pointer"
            >
              FAQ
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => scrollToSection('partner-auth-section', 'login')}
            >
              Sign In
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => scrollToSection('partner-auth-section', 'signup')}
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Join Free
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ================================================================
            SECTION 1: HIGH-IMPACT HERO SECTION
           ================================================================ */}
        <section className="relative overflow-hidden bg-white border-b border-slate-200/80 pt-12 pb-16 sm:pt-16 sm:pb-20 px-4 sm:px-6 lg:px-8">
          <div className="absolute inset-0 bg-[radial-gradient(#e0e7ff_1px,transparent_1px)] [background-size:20px_20px] opacity-60 pointer-events-none" />
          <div className="relative max-w-5xl mx-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200/90 text-indigo-800 text-xs font-bold shadow-2xs">
              <BadgeIndianRupee className="w-4 h-4 text-indigo-600" />
              <span>ZellonAI Partner Program • 5-Month Recurring Commission</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-extrabold text-slate-900 tracking-tight leading-[1.12] max-w-4xl mx-auto">
              Turn Every Local Business You Know Into{' '}
              <span className="text-indigo-600">5 Months of Recurring UPI Income.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-3xl mx-auto leading-relaxed">
              Printing studios, graphic designers, freelancers, and creators earn{' '}
              <strong className="text-slate-900">₹50/month (on ₹99 plan)</strong> or{' '}
              <strong className="text-emerald-700">50% revenue share/month (on ₹499 plan)</strong>{' '}
              for <strong className="text-slate-900">5 full months</strong> on every active shop they refer — with zero investment.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
              <Button
                id="hero-create-partner-btn"
                type="button"
                variant="primary"
                size="lg"
                onClick={() => scrollToSection('partner-auth-section', 'signup')}
                rightIcon={<ArrowRight className="w-4 h-4" />}
                className="w-full sm:w-auto shadow-md shadow-indigo-500/20"
              >
                Create Free Partner Account
              </Button>
              <Button
                id="hero-calc-btn"
                type="button"
                variant="outline"
                size="lg"
                onClick={() => scrollToSection('partner-calculator-section')}
                leftIcon={<Calculator className="w-4 h-4 text-indigo-600" />}
                className="w-full sm:w-auto"
              >
                Calculate Your Earnings
              </Button>
            </div>

            {/* Trust Strip */}
            <div className="pt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs sm:text-sm font-semibold text-slate-600">
              {['₹0 Joining Fee', 'Direct UPI Payouts', 'Live Referral Tracking', 'No Targets'].map(
                (item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    {item}
                  </span>
                )
              )}
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 2: INTERACTIVE 5-MONTH RECURRING EARNINGS CALCULATOR
           ================================================================ */}
        <section
          id="partner-calculator-section"
          className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto"
        >
          <div className="text-center mb-8 space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Interactive Earnings Simulator
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Calculate Your 5-Month Partner Income
            </h2>
          </div>

          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-lg rounded-3xl space-y-7">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left Controls */}
              <div className="lg:col-span-7 space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label
                      htmlFor="partner-shop-slider"
                      className="text-sm font-bold text-slate-800"
                    >
                      Number of Active Shops Referred
                    </label>
                    <span
                      id="calc-shop-count-badge"
                      className="px-3 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 font-extrabold text-base"
                    >
                      {calcResult.shopsCount} {calcResult.shopsCount === 1 ? 'Shop' : 'Shops'}
                    </span>
                  </div>
                  <input
                    id="partner-shop-slider"
                    type="range"
                    min={1}
                    max={100}
                    value={shopCount}
                    onChange={(e) => setShopCount(Number(e.target.value))}
                    className="w-full h-2.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                  />
                  <div className="flex justify-between text-[11px] font-medium text-slate-400 mt-1.5">
                    <span>1 Shop</span>
                    <span>25 Shops</span>
                    <span>50 Shops</span>
                    <span>100 Shops</span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="text-sm font-bold text-slate-800 block">
                    Select Customer Plan Mix
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          id: 'starter',
                          title: '₹99/mo Plan',
                          sub: `₹${STARTER_MONTHLY_COMMISSION}/mo per shop`,
                        },
                        {
                          id: 'growth',
                          title: '₹499/mo Plan',
                          sub: `50% (₹${GROWTH_MONTHLY_COMMISSION}/mo)`,
                        },
                        {
                          id: 'mixed',
                          title: 'Mixed 50 / 50',
                          sub: 'Half ₹99 + Half ₹499',
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPlanMix(opt.id)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          planMix === opt.id
                            ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/20'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <p className="text-xs font-extrabold text-slate-900">{opt.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{opt.sub}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Live Output Cards */}
              <div className="lg:col-span-5 grid grid-cols-1 gap-4">
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/90">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Monthly Recurring Income
                  </span>
                  <p
                    id="calc-monthly-output"
                    className="text-3xl sm:text-4xl font-extrabold text-indigo-600 mt-1 tracking-tight"
                  >
                    {formatCalculatorInr(calcResult.monthlyIncomeInr)}{' '}
                    <span className="text-sm font-semibold text-slate-500">/ month</span>
                  </p>
                  {planMix === 'mixed' && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      Based on {calcResult.starterShops} Starter + {calcResult.growthShops} Growth shops
                    </p>
                  )}
                </div>

                <div className="p-5 rounded-2xl bg-slate-900 text-white border border-slate-800 shadow-md">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    Total 5-Month Earnings
                  </span>
                  <p
                    id="calc-total-output"
                    className="text-3xl sm:text-4xl font-extrabold text-white mt-1 tracking-tight"
                  >
                    {formatCalculatorInr(calcResult.fiveMonthTotalInr)}
                  </p>
                  <p className="text-xs text-slate-300 mt-1">
                    Total payout potential over {RECURRING_MONTHS_CAP} billing months
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
              <span>
                You earn every month for up to 5 billing cycles as long as the referred shop stays active.
              </span>
              <button
                type="button"
                onClick={() => scrollToSection('partner-auth-section', 'signup')}
                className="font-bold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                Start Earning Now <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </Card>
        </section>

        {/* ================================================================
            SECTION 3: STEP-BY-STEP HOW IT WORKS & ACCOUNT FLOW (4 STEPS)
           ================================================================ */}
        <section
          id="partner-how-it-works"
          className="bg-white border-y border-slate-200/80 py-14 sm:py-16 px-4 sm:px-6 lg:px-8"
        >
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-10 space-y-2">
              <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                Simple 4-Step Lifecycle
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                How Your Partner Account &amp; Payouts Work
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  step: '01',
                  title: 'Create Your Partner Account (30 Sec)',
                  desc: 'Sign up for free to unlock your live Partner Dashboard and unique referral link.',
                  icon: <UserIcon className="w-5 h-5" />,
                  tone: 'bg-indigo-50 text-indigo-600',
                },
                {
                  step: '02',
                  title: 'Share With Local Businesses',
                  desc: 'Recommend ZellonAI to cafes, clinics, salons, restaurants, and retail shops (or bundle it with your print/design orders).',
                  icon: <Store className="w-5 h-5" />,
                  tone: 'bg-sky-50 text-sky-600',
                },
                {
                  step: '03',
                  title: 'Business Activates AI Review QR',
                  desc: 'The shop sets up their Google Review QR in 1 minute and activates the ₹99 or ₹499 monthly plan.',
                  icon: <QrCode className="w-5 h-5" />,
                  tone: 'bg-amber-50 text-amber-600',
                },
                {
                  step: '04',
                  title: 'Earn for 5 Months via UPI',
                  desc: 'Track every signup and monthly renewal live on your dashboard and withdraw earnings directly to your UPI ID.',
                  icon: <Wallet className="w-5 h-5" />,
                  tone: 'bg-emerald-50 text-emerald-600',
                },
              ].map((item) => (
                <Card
                  key={item.step}
                  className="p-5 bg-slate-50/70 border border-slate-200/80 rounded-2xl flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.tone}`}
                      >
                        {item.icon}
                      </div>
                      <span className="text-xs font-extrabold font-mono text-slate-400">
                        STEP {item.step}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 4: COMMISSION STRUCTURE BREAKDOWN (2 SIDE-BY-SIDE CARDS)
           ================================================================ */}
        <section className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
          <div className="text-center mb-10 space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Transparent Revenue Share
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Earn on Every Paid Plan — Automatically Tracked
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {/* Card 1: Starter Plan */}
            <Card className="p-6 sm:p-8 bg-white border border-slate-200 rounded-3xl flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <span className="inline-block px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold uppercase tracking-wider">
                  Starter Plan Referral (₹99/mo)
                </span>
                <div>
                  <p className="text-3xl font-extrabold text-slate-900">
                    ₹50 <span className="text-base font-semibold text-slate-500">/ month × 5 months</span>
                  </p>
                  <p className="text-sm font-bold text-indigo-600 mt-1">
                    Total Potential: ₹250 per shop
                  </p>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Easiest entry-level plan for local shopkeepers—less than ₹3.50/day. High volume, instant acceptance.
                </p>
                <div className="pt-2 space-y-2 text-xs sm:text-sm text-slate-700">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Best for:</strong> Small retail shops, kirana stores, local stalls, pharmacies.
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Upgrades to Growth later? Months 2–5 automatically jump to 50%!</span>
                  </div>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => scrollToSection('partner-auth-section', 'signup')}
              >
                Refer Starter Shops
              </Button>
            </Card>

            {/* Card 2: Growth / Pro Plan (Highlighted) */}
            <Card className="p-6 sm:p-8 bg-white border-2 border-emerald-500 rounded-3xl shadow-lg flex flex-col justify-between space-y-6 relative overflow-hidden">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold uppercase tracking-wider">
                    Growth / Pro Referral (₹499/mo)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold">
                    50% SHARE
                  </span>
                </div>
                <div>
                  <p className="text-3xl font-extrabold text-slate-900">
                    50% Rev Share{' '}
                    <span className="text-base font-semibold text-slate-500">/ mo × 5 months</span>
                  </p>
                  <p className="text-sm font-bold text-emerald-600 mt-1">
                    ₹249.50/mo • Up to ₹1,247.50 (~₹1,250) per shop
                  </p>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Unlocks up to 3 locations + instant low-rating alert emails for high-ticket local businesses.
                </p>
                <div className="pt-2 space-y-2 text-xs sm:text-sm text-slate-800">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Best for:</strong> Restaurants, cafes, clinics, salons, hotels, showrooms.
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Just 1 Growth shop unlocks your ₹200 minimum UPI payout in Month 1!</span>
                  </div>
                </div>
              </div>
              <Button
                type="button"
                variant="success"
                className="w-full"
                onClick={() => scrollToSection('partner-auth-section', 'signup')}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Start Earning 50% Share
              </Button>
            </Card>
          </div>
        </section>

        {/* ================================================================
            SECTION 5: "BUILT FOR YOU" — WHO CAN JOIN? (3 PERSONA CARDS)
           ================================================================ */}
        <section className="bg-white border-y border-slate-200/80 py-14 sm:py-16 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-10 space-y-2">
              <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                Built For You
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Who Earns Most With the ZellonAI Partner Program?
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  title: 'Printing & Graphic Design Studios',
                  desc: 'Offer smart AI Google Review QRs alongside menu cards, visiting cards, and table standees—earn extra print orders + 5-month recurring commission.',
                  icon: <Printer className="w-6 h-6" />,
                  accent: 'bg-indigo-50 text-indigo-600',
                },
                {
                  title: 'Freelancers & Marketing Agencies',
                  desc: 'Help local clients boost their Google Maps rating and earn recurring monthly payouts without managing any tech or hosting.',
                  icon: <Briefcase className="w-6 h-6" />,
                  accent: 'bg-emerald-50 text-emerald-600',
                },
                {
                  title: 'Creators & Business Connectors',
                  desc: 'Share your referral link on WhatsApp, Instagram, or YouTube with shop owners and build a 5-month recurring UPI income stream.',
                  icon: <Megaphone className="w-6 h-6" />,
                  accent: 'bg-amber-50 text-amber-600',
                },
              ].map((persona) => (
                <Card
                  key={persona.title}
                  className="p-6 bg-slate-50/70 border border-slate-200/90 rounded-2xl space-y-3"
                >
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center ${persona.accent}`}
                  >
                    {persona.icon}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{persona.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{persona.desc}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 6: READY-TO-USE OUTREACH & PITCH PLAYBOOK (TABS)
           ================================================================ */}
        <section
          id="partner-playbook-section"
          className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto"
        >
          <div className="text-center mb-8 space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Outreach Playbook
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Copy-Paste Scripts to Onboard Your First Shop Today
            </h2>
            <p className="text-sm text-slate-600">
              No guesswork needed — copy our proven scripts and swap in your referral link after signup.
            </p>
          </div>

          <Card className="p-5 sm:p-7 bg-white border border-slate-200 rounded-3xl shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex flex-wrap gap-2">
                {(Object.keys(PITCH_SCRIPTS) as PitchTabId[]).map((tabId) => (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => {
                      setActivePitchTab(tabId);
                      setCopiedPitch(false);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      activePitchTab === tabId
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {PITCH_SCRIPTS[tabId].label}
                  </button>
                ))}
              </div>

              <Button
                id="copy-pitch-script-btn"
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyPitch}
                leftIcon={
                  copiedPitch ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )
                }
              >
                {copiedPitch ? 'Copied Script!' : 'Copy Script'}
              </Button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <MessageSquareText className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>{PITCH_SCRIPTS[activePitchTab].title}</span>
              </div>

              {PITCH_SCRIPTS[activePitchTab].bullets ? (
                <ul className="space-y-2.5 bg-slate-50 border border-slate-200/80 rounded-2xl p-5">
                  {PITCH_SCRIPTS[activePitchTab].bullets!.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex items-start gap-2.5 text-sm text-slate-700 leading-relaxed"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700 bg-slate-50 border border-slate-200/80 rounded-2xl p-5 leading-relaxed">
                  {PITCH_SCRIPTS[activePitchTab].body}
                </pre>
              )}
            </div>
          </Card>
        </section>

        {/* ================================================================
            SECTION 7: FAQ ACCORDION + FINAL CONVERSION SIGNUP / LOGIN CARD
           ================================================================ */}
        <section
          id="partner-faq-section"
          className="bg-white border-t border-slate-200/80 py-14 sm:py-16 px-4 sm:px-6 lg:px-8"
        >
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Left: FAQ Accordion */}
            <div className="lg:col-span-6 space-y-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-indigo-600 inline-flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5" />
                  Common Questions
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
                  Partner Program FAQs
                </h2>
              </div>

              <div className="space-y-3">
                {PARTNER_FAQS.map((faq, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div
                      key={faq.q}
                      className="rounded-2xl border border-slate-200 bg-slate-50/50 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 transition-colors"
                      >
                        <span className="text-sm font-bold text-slate-900">{faq.q}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3 bg-white">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 flex items-start gap-3 text-xs text-indigo-900">
                <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Backed by Verified Payment Webhooks &amp; Ledger Audit</p>
                  <p className="text-indigo-800/90 mt-0.5 leading-relaxed">
                    Every signup and monthly payment is verified server-side and logged transparently to your live partner dashboard. Withdraw anytime above ₹{minPayoutAmountInr}.
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Final Partner Sign Up / Login Card */}
            <div id="partner-auth-section" className="lg:col-span-6 scroll-mt-24">
              <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-xl rounded-3xl space-y-5">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    <Gift className="w-3.5 h-3.5" />
                    Free Partner Onboarding
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 pt-1">
                    {authTab === 'signup'
                      ? 'Create Your Free Partner Account'
                      : 'Sign In to Your Partner Dashboard'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Get your trackable <code className="font-mono">?ref=CODE</code> link in 30 seconds.
                  </p>
                </div>

                <div className="flex bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setAuthTab('signup')}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      authTab === 'signup'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Become a Partner
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthTab('login')}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      authTab === 'login'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Partner Sign In
                  </button>
                </div>

                {pendingConfirmMsg && (
                  <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 leading-relaxed">
                    {pendingConfirmMsg}
                  </div>
                )}

                {authTab === 'signup' ? (
                  <form onSubmit={onSignup} className="space-y-4">
                    <Input
                      id="partner-signup-name"
                      label="Full Name / Studio Name"
                      placeholder="e.g. Rahul Sharma"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      leftIcon={<UserIcon className="w-4 h-4" />}
                    />
                    <Input
                      id="partner-signup-email"
                      label="Email Address"
                      type="email"
                      placeholder="rahul@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      leftIcon={<Mail className="w-4 h-4" />}
                    />
                    <Input
                      id="partner-signup-password"
                      label="Create Password"
                      type="password"
                      placeholder="At least 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      leftIcon={<Lock className="w-4 h-4" />}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        id="partner-signup-code"
                        label="Custom Code (Optional)"
                        placeholder="e.g. RAHUL50"
                        value={preferredCode}
                        onChange={(e) => setPreferredCode(e.target.value.toUpperCase())}
                        helperText="Auto-generated if blank"
                      />
                      <Input
                        id="partner-signup-upi"
                        label="UPI ID (Optional)"
                        placeholder="rahul@okicici"
                        value={initialUpi}
                        onChange={(e) => setInitialUpi(e.target.value)}
                        helperText="Can add later"
                      />
                    </div>
                    <Button
                      id="partner-signup-submit"
                      type="submit"
                      variant="primary"
                      size="md"
                      className="w-full"
                      isLoading={submittingAuth}
                      rightIcon={<ArrowRight className="w-4 h-4" />}
                    >
                      Create Free Partner Account
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={onLogin} className="space-y-4">
                    <Input
                      id="partner-login-email"
                      label="Email Address"
                      type="email"
                      placeholder="rahul@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      leftIcon={<Mail className="w-4 h-4" />}
                    />
                    <Input
                      id="partner-login-password"
                      label="Password"
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      leftIcon={<Lock className="w-4 h-4" />}
                    />
                    <Button
                      id="partner-login-submit"
                      type="submit"
                      variant="primary"
                      size="md"
                      className="w-full"
                      isLoading={submittingAuth}
                      rightIcon={<ArrowRight className="w-4 h-4" />}
                    >
                      Sign In to Partner Portal
                    </Button>
                  </form>
                )}

                <p className="text-[11px] text-center text-slate-400">
                  Already signed up as a shopkeeper? Log in above and activate your Partner profile in 1 click.
                </p>
              </Card>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};
