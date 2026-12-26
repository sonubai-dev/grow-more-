import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Star,
  ShieldCheck,
  ArrowRight,
  QrCode,
  Smartphone,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  MessageSquare,
  Lock,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';

interface PresetBusiness {
  name: string;
  category: string;
  icon: string;
}

const PRESET_BUSINESSES: PresetBusiness[] = [
  {
    name: 'Solita Solutions',
    category: 'Software & IT Solutions',
    icon: '⚡',
  },
  {
    name: 'Apex Dental Care',
    category: 'Healthcare & Dental',
    icon: '🏥',
  },
  {
    name: 'The Roast Cafe',
    category: 'Restaurant & Dining',
    icon: '☕',
  },
  {
    name: 'Aura Unisex Salon',
    category: 'Beauty & Wellness',
    icon: '💇',
  },
  {
    name: 'Prime Auto Works',
    category: 'Automotive & Detailing',
    icon: '🔧',
  },
];

export const InteractiveReviewSandbox: React.FC = () => {
  const [businessName, setBusinessName] = useState('Solita Solutions');
  const [selectedCategory, setSelectedCategory] = useState('Software & IT Solutions');
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'phone' | 'stand'>('phone');
  const [copied, setCopied] = useState(false);
  const [simulatedGoogleRedirect, setSimulatedGoogleRedirect] = useState(false);
  const [privateFeedbackSent, setPrivateFeedbackSent] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');

  // Generate clean slug
  const slug = businessName
    ? businessName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
    : 'your-business';

  const reviewUrl = `https://zellonai.online/r/${slug}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=10&data=${encodeURIComponent(
    reviewUrl
  )}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(reviewUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const currentDisplayRating = hoverRating !== null ? hoverRating : rating;
  const isPositive = currentDisplayRating >= 4;

  const ratingLabels: Record<number, { text: string; mood: string }> = {
    1: { text: 'Terrible Experience', mood: '1-Star Selection' },
    2: { text: 'Poor Quality', mood: '2-Star Selection' },
    3: { text: 'Average / Neutral', mood: '3-Star Selection' },
    4: { text: 'Good Experience', mood: '4-Star Selection' },
    5: { text: 'Great Experience', mood: '5-Star Selection' },
  };

  return (
    <section id="interactive-simulator" className="py-20 bg-white text-slate-900 relative overflow-hidden border-b border-slate-200">
      {/* Subtle background glow effects */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-100/60 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-emerald-100/50 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Header Section */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold tracking-wide border border-indigo-200">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>Interactive Simulator • Try Before Sign Up</span>
          </div>

          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
            See How ZellonAI <span className="text-indigo-600">Works for Every Customer</span>
          </h2>

          <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
            Tap any star rating below inside the preview phone. 4–5 stars show the Google review button; 1–3 stars open a private feedback form.
          </p>
        </div>

        {/* Centered Interactive Device Mockup */}
        <div className="flex flex-col items-center">
            
            {/* View Mode Tabs */}
            <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200 mb-6">
              <button
                type="button"
                onClick={() => setActiveTab('phone')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'phone'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile Customer Screen</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('stand')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'stand'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Desk QR Stand Kit</span>
              </button>
            </div>

            {/* TAB 1: Mobile Phone Mockup */}
            {activeTab === 'phone' && (
              <div className="w-full max-w-[340px] sm:max-w-[360px] relative">
                {/* Smartphone Chassis */}
                <div className="relative rounded-[40px] p-3.5 bg-slate-950 border-4 border-slate-700 shadow-2xl ring-1 ring-white/10">
                  
                  {/* Top Speaker / Camera Notch */}
                  <div className="absolute top-5 left-1/2 -translate-x-1/2 w-28 h-4 bg-slate-950 rounded-full z-20 flex items-center justify-center">
                    <div className="w-10 h-1 bg-slate-800 rounded-full" />
                    <div className="w-2.5 h-2.5 bg-slate-800 rounded-full ml-3" />
                  </div>

                  {/* Phone Screen Canvas */}
                  <div className="rounded-[32px] bg-slate-50 text-slate-900 overflow-hidden min-h-[520px] flex flex-col shadow-inner relative">
                    
                    {/* Simulated Browser Bar */}
                    <div className="bg-slate-200/80 px-4 pt-6 pb-2 text-center border-b border-slate-300/80">
                      <div className="bg-white rounded-lg py-1 px-3 text-[11px] font-mono text-slate-600 truncate flex items-center justify-center gap-1.5 shadow-2xs">
                        <Lock className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                        <span>zellonai.online/r/{slug}</span>
                      </div>
                    </div>

                    {/* Customer Review Page Inside Mobile Phone */}
                    <div className="p-5 flex-1 flex flex-col justify-between text-center">
                      <div>
                        {/* Business Brand Header */}
                        <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white font-black text-lg flex items-center justify-center mx-auto shadow-md shadow-indigo-200 mb-3">
                          {businessName.charAt(0) || 'Z'}
                        </div>

                        <h3 className="font-extrabold text-base text-slate-900 leading-tight">
                          {businessName || 'Your Business'}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Sample screen — preview only
                        </p>

                        <div className="my-6 p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                          <p className="text-xs font-semibold text-slate-700 mb-2.5">
                            How was your visit today?
                          </p>

                          {/* 5 Stars inside the phone screen */}
                          <div className="flex items-center justify-center gap-1.5">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <button
                                key={s}
                                type="button"
                                onClick={() => {
                                  setRating(s);
                                  setSimulatedGoogleRedirect(false);
                                  setPrivateFeedbackSent(false);
                                }}
                                className="transition-transform hover:scale-125 focus:outline-none p-0.5"
                              >
                                <Star
                                  className={`w-7 h-7 transition-colors ${
                                    s <= rating
                                      ? 'text-amber-400 fill-amber-400'
                                      : 'text-slate-400 fill-slate-100 hover:text-amber-400'
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* DYNAMIC RESULT INSIDE PHONE */}
                        {rating === 0 ? (
                          <div className="p-4 rounded-2xl bg-slate-900/5 border border-slate-300 text-center space-y-2.5">
                            <p className="text-xs font-bold text-slate-800">
                              Tap a star above to preview.
                            </p>
                            <p className="text-[11px] text-slate-600">
                              1–3 stars open private feedback; 4–5 stars show the Google review button.
                            </p>
                            <div className="w-full py-2 px-3 rounded-xl bg-slate-900/80 text-white text-[11px] font-semibold">
                              Preview: Review / Feedback Action
                            </div>
                          </div>
                        ) : isPositive ? (
                          <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-200 text-left space-y-3 animate-in fade-in zoom-in-95 duration-200">
                            <div className="flex items-center gap-2">
                              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                                <path
                                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                                  fill="#4285F4"
                                />
                                <path
                                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                  fill="#34A853"
                                />
                                <path
                                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                  fill="#FBBC05"
                                />
                                <path
                                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                  fill="#EA4335"
                                />
                              </svg>
                              <div>
                                <p className="text-xs font-bold text-slate-900 leading-tight">
                                  Thank you for {rating} Stars!
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  Would you post this on Google Maps?
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setSimulatedGoogleRedirect(true)}
                              className="w-full py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                            >
                              <span>Write a Review on Google</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>

                            {simulatedGoogleRedirect && (
                              <p className="text-[10px] text-emerald-700 font-medium text-center animate-in fade-in">
                                ✓ Demo preview — opens your Google review page in a new tab.
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200 text-left space-y-2.5 animate-in fade-in zoom-in-95 duration-200">
                            <div className="flex items-center gap-2 text-amber-800">
                              <ShieldCheck className="w-4 h-4 shrink-0 text-amber-600" />
                              <span className="text-xs font-bold">
                                Private Feedback Box (Google Hidden)
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-600 leading-snug">
                              We are sorry we missed the mark. How can our management make this right?
                            </p>

                            <textarea
                              rows={2}
                              value={feedbackText}
                              onChange={(e) => setFeedbackText(e.target.value)}
                              placeholder="Describe your issue privately..."
                              className="w-full text-xs bg-white border border-slate-300 rounded-lg p-2 focus:outline-none focus:ring-1 focus:ring-amber-500"
                            />

                            <button
                              type="button"
                              onClick={() => {
                                setPrivateFeedbackSent(true);
                                setFeedbackText('');
                              }}
                              className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>Send Private Feedback to Owner</span>
                            </button>

                            {privateFeedbackSent && (
                              <p className="text-[10px] text-emerald-700 font-semibold text-center animate-in fade-in">
                                ✓ Demo preview — sent privately to the business dashboard.
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Phone Footer */}
                      <p className="text-[10px] text-slate-400 mt-4">
                        Powered by <strong className="text-slate-600">ZellonAI</strong>
                      </p>
                    </div>

                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Counter QR Stand Kit Preview */}
            {activeTab === 'stand' && (
              <div className="w-full max-w-[340px] sm:max-w-[360px] flex flex-col items-center animate-in fade-in duration-200">
                {/* Physical Acrylic Desk Stand Simulation */}
                <div className="w-full bg-white text-slate-900 rounded-2xl p-6 border-4 border-slate-200 shadow-2xl relative flex flex-col items-center text-center">
                  
                  {/* Stand Top Arc / Clip */}
                  <div className="w-16 h-1.5 bg-slate-300 rounded-full mb-4" />

                  {/* Header */}
                  <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    Share Your Feedback
                  </p>
                  <h4 className="text-lg font-black text-slate-900 mt-0.5 leading-snug">
                    {businessName || 'Your Business'}
                  </h4>

                  {/* Customer Rating Prompt */}
                  <p className="text-[10px] font-semibold text-slate-500 my-3">
                    Customer rates 1–5 stars on their own phone
                  </p>

                  {/* Preview QR Code Box (live QR is generated after signup) */}
                  <div className="p-3 bg-white border-2 border-slate-900 rounded-2xl shadow-sm my-2">
                    <img
                      src={qrCodeUrl}
                      alt={`${businessName} QR Stand preview`}
                      className="w-44 h-44 object-contain"
                      loading="lazy"
                    />
                  </div>

                  {/* Scan Instructions */}
                  <p className="text-xs font-semibold text-slate-700 mt-2">
                    Scan with any phone camera
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    No app download • Same two choices for every rating
                  </p>

                  {/* Stand Base Visual */}
                  <div className="w-full pt-3 mt-4 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                    <span>ZellonAI Smart Stand</span>
                    <span className="font-mono text-indigo-600 font-bold">/r/{slug}</span>
                  </div>
                </div>

                {/* Stand Base Reflection */}
                <div className="w-48 h-3 bg-slate-300/60 rounded-full blur-xs -mt-1 mb-4" />

                {/* Stand Action Buttons */}
                <div className="w-full flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex-1 py-2 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Preview Link Copied' : 'Copy Preview Link'}</span>
                  </button>

                  <Link
                    to={`/signup?business=${encodeURIComponent(businessName)}`}
                    className="flex-1"
                  >
                    <button
                      type="button"
                      className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors shadow-sm cursor-pointer"
                    >
                      <span>Get Stand Free →</span>
                    </button>
                  </Link>
                </div>
              </div>
            )}

        </div>

        <div className="mt-12 pt-6 border-t border-slate-200 text-center text-xs text-slate-500">
          Built around Google&apos;s review policies • Same ask for every customer • No gating, no incentives, no pre-selected stars
        </div>

      </div>
    </section>
  );
};
