import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeIndianRupee,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  Info,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  RefreshCw,
  Share2,
  Sparkles,
  Store,
  User as UserIcon,
  Users,
  Wallet,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { supabase } from '../../lib/supabase';
import { getAuthErrorMessage, signUpWithEmail } from '../../services/authService';
import { PartnerDashboardData, PartnerReferral } from '../../types';
import {
  buildPartnerReferralLink,
  buildPartnerWhatsAppShareUrl,
  createPartnerProfile,
  formatPartnerCurrency,
  getPartnerDashboardData,
  GROWTH_PLAN_COMMISSION_INR,
  isPartnerSchemaMissingError,
  isValidUpiId,
  MAX_RECURRING_MONTHS,
  MIN_PAYOUT_AMOUNT_INR,
  normalizeReferralCode,
  PARTNER_COMMISSION_INR,
  requestPartnerPayout,
  updatePartnerUpiId,
} from '../../services/partnerService';

const PENDING_PARTNER_KEY = 'zellonai_pending_partner_onboarding';

function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function renderReferralStatusBadge(ref: PartnerReferral) {
  if (ref.status === 'rejected') {
    return <Badge variant="danger" size="sm">Rejected</Badge>;
  }
  if (ref.status === 'subscribed_paid') {
    const months = Math.min(MAX_RECURRING_MONTHS, Math.max(1, ref.rewardedMonthsCount || 1));
    if (months >= MAX_RECURRING_MONTHS) {
      return (
        <Badge variant="success" size="sm">
          <CheckCircle2 className="w-3 h-3" />
          Completed ({months}/{MAX_RECURRING_MONTHS} Months)
        </Badge>
      );
    }
    return (
      <Badge variant="success" size="sm">
        <CheckCircle2 className="w-3 h-3" />
        Month {months} of {MAX_RECURRING_MONTHS}
      </Badge>
    );
  }
  return (
    <Badge variant="warning" size="sm">
      <Clock className="w-3 h-3" />
      Free Signup (0/{MAX_RECURRING_MONTHS})
    </Badge>
  );
}

function formatPlanLabel(plan?: string | null): string {
  const lower = String(plan || '').toLowerCase();
  if (lower.includes('growth') || lower.includes('499')) return '₹499 Growth (50%)';
  if (lower.includes('enterprise')) return 'Enterprise (50%)';
  if (lower.includes('starter') || lower.includes('99')) return '₹99 Starter';
  return 'Free Trial';
}

export const PartnerDashboardPage: React.FC = () => {
  const { user, loading: authLoading, login, logout } = useAuth();
  const { addToast } = useToast();

  // Partner workspace state
  const [dashboardData, setDashboardData] = useState<PartnerDashboardData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Auth / Partner activation form state
  const [authTab, setAuthTab] = useState<'signup' | 'login'>('signup');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredCode, setPreferredCode] = useState('');
  const [initialUpi, setInitialUpi] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);
  const [pendingConfirmMsg, setPendingConfirmMsg] = useState<string | null>(null);

  // Dashboard actions state
  const [copiedLink, setCopiedLink] = useState(false);
  const [upiInput, setUpiInput] = useState('');
  const [savingUpi, setSavingUpi] = useState(false);
  const [requestingPayout, setRequestingPayout] = useState(false);

  useEffect(() => {
    document.title = 'Student & Freelancer Partner Portal — ZellonAI';
  }, []);

  const loadPartnerWorkspace = useCallback(
    async (userId: string) => {
      setLoadingData(true);
      setDataError(null);
      try {
        let data = await getPartnerDashboardData(userId);

        // Auto-complete partner activation if user just verified email & signed in
        if (!data) {
          try {
            const pendingRaw = localStorage.getItem(PENDING_PARTNER_KEY);
            if (pendingRaw) {
              const pending = JSON.parse(pendingRaw);
              await createPartnerProfile({
                userId,
                fullName: pending.fullName || user?.name || '',
                email: pending.email || user?.email || '',
                preferredCode: pending.preferredCode || '',
                upiId: pending.upiId || '',
              });
              localStorage.removeItem(PENDING_PARTNER_KEY);
              data = await getPartnerDashboardData(userId);
            }
          } catch (autoErr) {
            console.warn('[PartnerDashboard] Pending partner auto-activation notice:', autoErr);
          }
        }

        setDashboardData(data);
        setUpiInput(data?.partner.upiId || '');
      } catch (err: any) {
        console.warn('[PartnerDashboard] Error fetching data:', err);
        setDataError(err?.message || 'Unable to load partner data. Please refresh.');
      } finally {
        setLoadingData(false);
      }
    },
    [user?.email, user?.name]
  );

  useEffect(() => {
    if (!authLoading && user?.id) {
      loadPartnerWorkspace(user.id);
    } else if (!user) {
      setDashboardData(null);
      setDataError(null);
    }
  }, [authLoading, user?.id, loadPartnerWorkspace]);

  const handlePartnerSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setPendingConfirmMsg(null);

    if (password.length < 6) {
      addToast('error', 'Password must be at least 6 characters long.', 'Invalid Password');
      return;
    }

    const cleanCode = normalizeReferralCode(preferredCode);
    if (preferredCode.trim() && cleanCode.length < 3) {
      addToast('error', 'Referral code must be at least 3 letters/numbers.', 'Invalid Code');
      return;
    }

    if (initialUpi.trim() && !isValidUpiId(initialUpi)) {
      addToast('error', 'Please enter a valid UPI ID (e.g. rahul@okicici) or leave it blank.', 'Invalid UPI ID');
      return;
    }

    setSubmittingAuth(true);
    try {
      const created = await signUpWithEmail(email.trim(), password, fullName.trim());
      const { data: sessionRes } = await supabase.auth.getSession();

      if (created?.uid && sessionRes?.session) {
        await createPartnerProfile({
          userId: created.uid,
          fullName: fullName.trim(),
          email: email.trim(),
          preferredCode: cleanCode,
          upiId: initialUpi.trim(),
        });
        addToast('success', 'Your Partner link is ready! Start sharing and earning ₹50 per paid shop.', 'Partner Activated');
        await loadPartnerWorkspace(created.uid);
      } else {
        // Email verification enabled in Supabase: save preferred details until user confirms & signs in
        try {
          localStorage.setItem(
            PENDING_PARTNER_KEY,
            JSON.stringify({
              fullName: fullName.trim(),
              email: email.trim(),
              preferredCode: cleanCode,
              upiId: initialUpi.trim(),
            })
          );
        } catch {}
        setPendingConfirmMsg(
          'Account created! Please check your email inbox to confirm your address, then sign in on the Partner Sign In tab.'
        );
        setAuthTab('login');
      }
    } catch (err) {
      const msg = getAuthErrorMessage(err);
      addToast('error', msg, 'Partner Signup Failed');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handlePartnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAuth(true);
    try {
      await login(email.trim(), password);
      addToast('success', 'Signed in to Partner Portal!', 'Welcome Back');
    } catch (err) {
      addToast('error', getAuthErrorMessage(err), 'Sign In Failed');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleActivateExistingUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;

    const cleanCode = normalizeReferralCode(preferredCode);
    if (preferredCode.trim() && cleanCode.length < 3) {
      addToast('error', 'Referral code must be at least 3 characters.', 'Invalid Code');
      return;
    }

    setSubmittingAuth(true);
    try {
      await createPartnerProfile({
        userId: user.id,
        fullName: fullName.trim() || user.name,
        email: user.email,
        preferredCode: cleanCode,
        upiId: initialUpi.trim(),
      });
      addToast('success', 'Partner account activated! Copy your link below to start earning.', 'Partner Ready');
      await loadPartnerWorkspace(user.id);
    } catch (err: any) {
      addToast('error', err?.message || 'Could not activate partner profile.', 'Activation Failed');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleCopyReferralLink = () => {
    if (!dashboardData?.partner.referralCode) return;
    const link = buildPartnerReferralLink(dashboardData.partner.referralCode);
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    addToast('success', 'Partner referral link copied!', 'Link Copied');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSaveUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dashboardData?.partner) return;
    if (!isValidUpiId(upiInput)) {
      addToast('error', 'Enter a valid UPI ID (e.g. yourname@okicici or 9876543210@ybl).', 'Invalid UPI ID');
      return;
    }

    setSavingUpi(true);
    try {
      const saved = await updatePartnerUpiId(dashboardData.partner.id, upiInput);
      setUpiInput(saved);
      setDashboardData((prev) =>
        prev
          ? {
              ...prev,
              partner: { ...prev.partner, upiId: saved },
            }
          : prev
      );
      addToast('success', `Saved payout UPI ID: ${saved}`, 'UPI ID Saved');
    } catch (err: any) {
      addToast('error', err?.message || 'Failed to save UPI ID.', 'Update Failed');
    } finally {
      setSavingUpi(false);
    }
  };

  const handleRequestPayout = async () => {
    if (!dashboardData?.partner || !user?.id) return;
    if (dashboardData.stats.availableBalance < MIN_PAYOUT_AMOUNT_INR) {
      addToast(
        'info',
        `Minimum ₹${MIN_PAYOUT_AMOUNT_INR} available balance is required to request a payout.`,
        'Minimum Threshold Not Met'
      );
      return;
    }

    const activeUpi = upiInput.trim() || dashboardData.partner.upiId || '';
    if (!isValidUpiId(activeUpi)) {
      addToast('error', 'Please save a valid UPI ID before requesting a payout.', 'UPI Required');
      return;
    }

    setRequestingPayout(true);
    try {
      const createdPayout = await requestPartnerPayout(activeUpi);
      addToast(
        'success',
        `Payout request for ₹${createdPayout.amount} submitted to ${createdPayout.upiId}!`,
        'Payout Requested'
      );
      await loadPartnerWorkspace(user.id);
    } catch (err: any) {
      addToast('error', err?.message || 'Failed to submit payout request.', 'Payout Error');
    } finally {
      setRequestingPayout(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    addToast('info', 'Logged out from Partner Portal.', 'Signed Out');
  };

  if (authLoading || (user && loadingData && !dashboardData)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
          <p className="text-sm font-semibold text-slate-600">Loading Partner Portal...</p>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 1. UNAUTHENTICATED: STUDENT & FREELANCER PARTNER SIGNUP / SIGN IN
  // =========================================================================
  if (!user) {
    return (
      <div id="partner-auth-root" className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-slate-200/80 px-4 sm:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold text-slate-900 tracking-tight">
                Zellon<span className="text-indigo-600">AI</span>
              </span>
              <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                Partner Program
              </span>
            </div>
          </Link>
          <Link to="/" className="text-xs font-semibold text-slate-600 hover:text-indigo-600">
            ← Back to Home
          </Link>
        </header>

        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Pitch */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              <Gift className="w-3.5 h-3.5 text-emerald-600" />
              <span>Student &amp; Freelancer Referral Program</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Earn <span className="text-indigo-600">5 Months Recurring</span> Commission Per Shop
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Help local cafés, salons, clinics, and retail stores grow 5-star Google reviews. Earn{' '}
              <strong>₹{PARTNER_COMMISSION_INR}/mo</strong> on ₹99 plans (up to ₹250) or{' '}
              <strong>50% revenue share/mo</strong> on ₹499 plans (up to ₹1,247.50) for up to 5 billing months.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1">
                <span className="text-xs font-extrabold text-indigo-600 uppercase">₹99 Starter Plan</span>
                <p className="text-sm font-bold text-slate-900">Earn ₹{PARTNER_COMMISSION_INR}/month × 5 Mos</p>
                <p className="text-xs text-slate-500">Up to ₹250 total commission per shop.</p>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-emerald-200 shadow-2xs space-y-1">
                <span className="text-xs font-extrabold text-emerald-600 uppercase">₹499 Growth Plan</span>
                <p className="text-sm font-bold text-slate-900">50% Share (₹{GROWTH_PLAN_COMMISSION_INR}/mo × 5)</p>
                <p className="text-xs text-slate-500">Up to ₹1,247.50 per shop via direct UPI.</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Recurring Commission Rule:</strong> Free QR signups track immediately at ₹0. Each paid monthly cycle (Months 1–5) automatically credits your UPI balance — including upgrades from ₹99 to ₹499!
              </span>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-6">
            <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-lg rounded-3xl space-y-5">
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
                <form onSubmit={handlePartnerSignup} className="space-y-4">
                  <Input
                    id="partner-signup-name"
                    label="Full Name"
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
                <form onSubmit={handlePartnerLogin} className="space-y-4">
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
            </Card>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 2. AUTHENTICATED BUT NO PARTNER PROFILE YET -> 1-CLICK ACTIVATE
  // =========================================================================
  if (!dashboardData) {
    return (
      <div id="partner-activate-root" className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-extrabold text-slate-900">
            <Sparkles className="w-5 h-5 text-indigo-600" />
            <span>ZellonAI Partner Portal</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/dashboard" className="text-xs font-semibold text-indigo-600 hover:underline">
              Business Dashboard
            </Link>
            <Button variant="ghost" size="sm" onClick={handleLogout} leftIcon={<LogOut className="w-3.5 h-3.5" />}>
              Log out
            </Button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="max-w-md w-full p-6 sm:p-8 bg-white rounded-3xl border border-slate-200 shadow-lg space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Gift className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-extrabold text-slate-900">Activate Your Partner Link</h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Signed in as <strong>{user.email}</strong>. Activate your Partner profile to earn ₹50/mo on ₹99 plans or 50% monthly share on ₹499 plans for 5 billing months.
              </p>
            </div>

            {dataError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2">
                <p className="font-bold text-rose-900">
                  {isPartnerSchemaMissingError(dataError)
                    ? 'Supabase Database Setup Required'
                    : 'Partner Workspace Error'}
                </p>
                <p className="leading-relaxed">{dataError}</p>
                {isPartnerSchemaMissingError(dataError) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => user?.id && loadPartnerWorkspace(user.id)}
                    leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  >
                    Retry After Running SQL
                  </Button>
                )}
              </div>
            )}

            <form onSubmit={handleActivateExistingUser} className="space-y-4">
              <Input
                label="Your Display Name"
                value={fullName || user.name}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <Input
                label="Preferred Referral Code (Optional)"
                placeholder="e.g. CAMPUS50"
                value={preferredCode}
                onChange={(e) => setPreferredCode(e.target.value.toUpperCase())}
                helperText="Leave blank to auto-generate a unique code"
              />
              <Input
                label="UPI ID for Payouts (Optional)"
                placeholder="yourname@okicici"
                value={initialUpi}
                onChange={(e) => setInitialUpi(e.target.value)}
              />
              <Button
                type="submit"
                variant="primary"
                className="w-full"
                isLoading={submittingAuth}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Activate Partner Account
              </Button>
            </form>
          </Card>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 3. ACTIVE PARTNER DASHBOARD (/partner)
  // =========================================================================
  const { partner, referrals, payoutRequests, stats } = dashboardData;
  const referralLink = buildPartnerReferralLink(partner.referralCode);
  const whatsappUrl = buildPartnerWhatsAppShareUrl(partner.referralCode, partner.fullName || user.name);
  const canRequestPayout =
    stats.availableBalance >= MIN_PAYOUT_AMOUNT_INR &&
    isValidUpiId(upiInput.trim() || partner.upiId || '') &&
    !requestingPayout;
  const amountRemainingForPayout = Math.max(0, MIN_PAYOUT_AMOUNT_INR - stats.availableBalance);

  return (
    <div id="partner-dashboard-root" className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="text-lg font-extrabold text-slate-900 tracking-tight hidden sm:inline">
              Zellon<span className="text-indigo-600">AI</span>
            </span>
          </Link>
          <Badge variant="primary" size="sm">Partner Portal</Badge>
          <span className="text-xs font-mono font-bold text-slate-500 hidden md:inline truncate">
            Code: {partner.referralCode}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            id="partner-refresh-btn"
            variant="outline"
            size="sm"
            onClick={() => user.id && loadPartnerWorkspace(user.id)}
            isLoading={loadingData}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button
            id="partner-logout-btn"
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            leftIcon={<LogOut className="w-3.5 h-3.5" />}
          >
            <span className="hidden sm:inline">Log out</span>
          </Button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Welcome & Referral Link Hero */}
        <div className="rounded-3xl bg-slate-900 text-white p-6 sm:p-8 border border-slate-800 shadow-lg relative overflow-hidden">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#6366f1_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
                <BadgeIndianRupee className="w-3.5 h-3.5" />
                <span>5-Month Recurring • ₹50 (₹99 Plan) or 50% Share (₹499 Plan)</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Welcome, {partner.fullName || user.name}!
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Share your referral link with local shops, cafés, and clinics. Earn{' '}
                <strong className="text-white">₹{PARTNER_COMMISSION_INR}/mo</strong> on ₹99 Starter plans or{' '}
                <strong className="text-white">50% monthly revenue share (₹{GROWTH_PLAN_COMMISSION_INR}/mo)</strong> on ₹499 Growth plans for up to{' '}
                <strong className="text-white">{MAX_RECURRING_MONTHS} paid billing months</strong> per shop.
              </p>
            </div>

            {/* Copy + WhatsApp Share Box */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-4 space-y-3 w-full lg:w-[430px] shrink-0">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400 font-semibold uppercase tracking-wider">Your Unique Referral Link</span>
                <span className="font-mono font-bold text-indigo-300">{partner.referralCode}</span>
              </div>
              <div className="px-3 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700/80 font-mono text-xs text-indigo-300 truncate select-all">
                {referralLink}
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Button
                  id="partner-copy-link-btn"
                  variant="white"
                  size="sm"
                  className="flex-1 text-xs font-bold"
                  onClick={handleCopyReferralLink}
                  leftIcon={copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                >
                  {copiedLink ? 'Copied!' : 'Copy Link'}
                </Button>
                <a
                  id="partner-whatsapp-share-btn"
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors shadow-xs"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Share on WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4 sm:p-5 bg-white border border-slate-200/90 rounded-2xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">Total Signups</span>
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <p id="partner-stat-signups" className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {stats.totalSignups}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Shops registered via your link</p>
          </Card>

          <Card className="p-4 sm:p-5 bg-white border border-slate-200/90 rounded-2xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">Active Paid Businesses</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Store className="w-4 h-4" />
              </div>
            </div>
            <p id="partner-stat-paid" className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {stats.activePaidBusinesses}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Converted paid subscriptions</p>
          </Card>

          <Card className="p-4 sm:p-5 bg-white border border-slate-200/90 rounded-2xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">Total Earnings (₹)</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <BadgeIndianRupee className="w-4 h-4" />
              </div>
            </div>
            <p id="partner-stat-earned" className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              ₹{formatPartnerCurrency(stats.totalEarned)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">5-mo recurring: ₹50 (₹99) / 50% (₹499)</p>
          </Card>

          <Card className="p-4 sm:p-5 bg-white border border-slate-200/90 rounded-2xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500">Available Balance (₹)</span>
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <p id="partner-stat-balance" className="text-2xl sm:text-3xl font-extrabold text-indigo-600">
              ₹{formatPartnerCurrency(stats.availableBalance)}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {stats.pendingPayout > 0
                ? `₹${formatPartnerCurrency(stats.pendingPayout)} payout pending`
                : `Min. withdrawal: ₹${MIN_PAYOUT_AMOUNT_INR}`}
            </p>
          </Card>
        </div>

        {/* Main Grid: Referred Shops Table + UPI Payout Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Referred Shops Table */}
          <Card className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">Referred Shops &amp; Recurring Progress</h2>
                <p className="text-xs text-slate-500">
                  Earn ₹50/mo on ₹99 plans or 50% share/mo on ₹499 plans for up to 5 paid billing cycles.
                </p>
              </div>
              <Badge variant="default" size="sm">{referrals.length} total</Badge>
            </div>

            {referrals.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Share2 className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-800">No referred shops yet</p>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Copy your referral link or share on WhatsApp with shop owners in your area to start tracking signups here.
                  </p>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Shop / Business</th>
                      <th className="py-3 px-4">Current Plan</th>
                      <th className="py-3 px-4">Payout Progress</th>
                      <th className="py-3 px-4 text-right">Total Earned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {referrals.map((ref) => {
                      const monthsCount = Math.min(
                        MAX_RECURRING_MONTHS,
                        Math.max(0, ref.rewardedMonthsCount || (ref.status === 'subscribed_paid' ? 1 : 0))
                      );
                      const pct = Math.round((monthsCount / MAX_RECURRING_MONTHS) * 100);
                      return (
                        <tr key={ref.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-slate-900">{ref.referredBusinessName}</p>
                            <p className="text-[11px] text-slate-400">
                              Joined {formatShortDate(ref.createdAt)}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <Badge
                              variant={
                                String(ref.lastPlan || '').toLowerCase().includes('growth')
                                  ? 'primary'
                                  : 'default'
                              }
                              size="sm"
                            >
                              {ref.status === 'subscribed_paid'
                                ? formatPlanLabel(ref.lastPlan || 'starter')
                                : 'Free Trial'}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="space-y-1.5">
                              {renderReferralStatusBadge(ref)}
                              {ref.status !== 'rejected' && (
                                <div className="w-28 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-emerald-500 transition-all"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-bold whitespace-nowrap">
                            {ref.status === 'subscribed_paid' ? (
                              <span className="text-emerald-600">
                                +₹{formatPartnerCurrency(ref.totalCommissionEarned)}
                              </span>
                            ) : (
                              <span className="text-slate-400">₹0</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* UPI ID & Request Payout Card */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="p-5 sm:p-6 bg-white border border-slate-200/90 rounded-2xl space-y-5">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">UPI Payout Settings</h2>
                  <p className="text-xs text-slate-500">Minimum withdrawal threshold: ₹{MIN_PAYOUT_AMOUNT_INR}</p>
                </div>
              </div>

              <form onSubmit={handleSaveUpi} className="space-y-3">
                <Input
                  id="partner-upi-input"
                  label="Your UPI ID"
                  placeholder="e.g. rahul@okicici or 9876543210@ybl"
                  value={upiInput}
                  onChange={(e) => setUpiInput(e.target.value)}
                  helperText={
                    partner.upiId
                      ? `Saved UPI: ${partner.upiId}`
                      : 'Save your UPI ID to receive payouts'
                  }
                />
                <Button
                  id="partner-save-upi-btn"
                  type="submit"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  isLoading={savingUpi}
                >
                  Save UPI ID
                </Button>
              </form>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Available for Payout</span>
                  <span className="text-base font-extrabold text-slate-900">
                    ₹{formatPartnerCurrency(stats.availableBalance)}
                  </span>
                </div>

                <Button
                  id="partner-request-payout-btn"
                  type="button"
                  variant="success"
                  size="md"
                  className="w-full"
                  disabled={!canRequestPayout}
                  isLoading={requestingPayout}
                  onClick={handleRequestPayout}
                >
                  {stats.availableBalance >= MIN_PAYOUT_AMOUNT_INR
                    ? `Request Payout (₹${formatPartnerCurrency(stats.availableBalance)})`
                    : `Request Payout (Min ₹${MIN_PAYOUT_AMOUNT_INR})`}
                </Button>

                {stats.availableBalance < MIN_PAYOUT_AMOUNT_INR ? (
                  <p className="text-[11px] text-slate-500 leading-relaxed text-center">
                    Earn <strong>₹{formatPartnerCurrency(amountRemainingForPayout)}</strong> more in recurring or new referrals to unlock UPI withdrawals.
                  </p>
                ) : !isValidUpiId(upiInput.trim() || partner.upiId || '') ? (
                  <p className="text-[11px] text-amber-700 leading-relaxed text-center">
                    Enter &amp; save a valid UPI ID above to submit your payout request.
                  </p>
                ) : null}
              </div>
            </Card>

            {/* Payout History Card */}
            <Card className="p-5 bg-white border border-slate-200/90 rounded-2xl space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Payout Requests</h3>
              {payoutRequests.length === 0 ? (
                <p className="text-xs text-slate-500">No payout requests submitted yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {payoutRequests.map((req) => (
                    <div key={req.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900">₹{req.amount}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {req.upiId} • {formatShortDate(req.createdAt)}
                        </p>
                      </div>
                      <Badge variant={req.status === 'paid' ? 'success' : 'warning'} size="sm">
                        {req.status === 'paid' ? 'Paid' : 'Pending'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
};
