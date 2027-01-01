import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { StarRating } from '../../components/ui/StarRating';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Business, FeedbackRating } from '../../types';

import { getBusinessBySlug, PublicBusinessProfile } from '../../services/businessService';
import {
  submitFeedback,
  recordGoogleReviewClick,
  recordSocialLinkClick,
} from '../../services/feedbackService';
import { AppError } from '../../lib/apiError';
import {
  CheckCircle2,
  ExternalLink,
  Heart,
  Sparkles,
  MapPin,
  AlertTriangle,
  Home,
  Loader2,
  Send,
  MessageSquare,
  Clock,
  ArrowLeft,
} from 'lucide-react';
import { calculateTrialStatus } from '../../lib/trialHelper';
import { ThankYouViralHook } from '../../components/public/ThankYouViralHook';
import { SocialQuickLinksBar } from '../../components/public/SocialQuickLinksBar';
import { ReviewTemplateGenerator } from '../../components/public/ReviewTemplateGenerator';
import { resolveSafeExternalUrl } from '../../lib/urlSafety';

const GoogleLogoIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4 shrink-0' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
    />
  </svg>
);

export const PublicReviewPage: React.FC = () => {
  const params = useParams<{ slug?: string; businessSlug?: string }>();
  const rawSlug = params.slug || params.businessSlug || '';

  const [business, setBusiness] = useState<PublicBusinessProfile | Business | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [invalidLink, setInvalidLink] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  // Rating State: 0 (unselected), 1-5
  const [rating, setRating] = useState<FeedbackRating | 0>(0);

  // Private Feedback Form Fields (available for ALL ratings 1-5)
  const [showPrivateForm, setShowPrivateForm] = useState(false);
  const [comment, setComment] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedPrivate, setSubmittedPrivate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Google Review Link State (button is never hidden, disabled, or delayed)
  const [googleRedirectSuccess, setGoogleRedirectSuccess] = useState(false);
  const trackedGoogleClickRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    async function loadBusinessData() {
      setLoading(true);
      setNotFound(false);
      setInvalidLink(false);

      if (!rawSlug) {
        if (isMounted) {
          setBusiness(null);
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      // Let getBusinessBySlug handle the query safely without a strict regex block

      try {
        let decodedSlug = rawSlug;
        try {
          decodedSlug = decodeURIComponent(rawSlug).trim();
        } catch (e) {
          decodedSlug = rawSlug.trim();
        }

        const firestoreBiz = await getBusinessBySlug(decodedSlug);
        if (firestoreBiz) {
          if (isMounted) {
            setBusiness(firestoreBiz);
            setLoading(false);
          }
          return;
        }

        if (isMounted) {
          setBusiness(null);
          setNotFound(true);
          setLoading(false);
        }
      } catch (err) {
        console.warn('Error loading public business:', err);
        if (isMounted) {
          setNotFound(true);
          setLoading(false);
        }
      }
    }

    loadBusinessData();

    return () => {
      isMounted = false;
    };
  }, [rawSlug]);

  // Dynamic business-specific SEO metadata without exposing private credentials
  useEffect(() => {
    const defaultTitle = 'ZellonAI — Customer Feedback & Google Review Page';
    const defaultDesc = 'Share your honest experience: for every rating 1–5, choose to post a review on Google or send private feedback directly to the owner.';
    const canonicalLink = document.querySelector('link[rel="canonical"]');

    if (business) {
      const name = business.businessName || business.name || 'Verified Business';
      const address = business.address ? ` | ${business.address}` : '';
      const pageTitle = `${name} Reviews & Customer Feedback${address}`;
      const pageDesc = `Read genuine customer feedback and share your experience with ${name}.`;
      const canonicalUrl = `https://zellonai.online/r/${business.slug}`;

      document.title = pageTitle;

      if (canonicalLink) {
        canonicalLink.setAttribute('href', canonicalUrl);
      }

      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', pageDesc);

      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', pageTitle);

      const ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', pageDesc);

      const ogUrl = document.querySelector('meta[property="og:url"]');
      if (ogUrl) ogUrl.setAttribute('content', canonicalUrl);
      
      // JSON-LD Schema for LocalBusiness
      let schemaScript = document.getElementById('seo-business-schema');
      if (!schemaScript) {
        schemaScript = document.createElement('script');
        schemaScript.id = 'seo-business-schema';
        schemaScript.setAttribute('type', 'application/ld+json');
        document.head.appendChild(schemaScript);
      }
      
      const schemaData = {
        "@context": "https://schema.org",
        "@type": business.category || "LocalBusiness",
        "name": name,
        "url": canonicalUrl,
        ...(business.logoUrl ? { "image": business.logoUrl } : {}),
        ...(business.address ? { "address": business.address } : {}),
        ...(business.website ? { "sameAs": business.website } : {})
      };
      
      schemaScript.textContent = JSON.stringify(schemaData);
      
      // Always mark individual /r/* customer review portals noindex, follow
      let noindexMeta = document.getElementById('seo-noindex');
      if (!noindexMeta) {
        noindexMeta = document.createElement('meta');
        noindexMeta.id = 'seo-noindex';
        noindexMeta.setAttribute('name', 'robots');
        noindexMeta.setAttribute('content', 'noindex, follow');
        document.head.appendChild(noindexMeta);
      } else {
        noindexMeta.setAttribute('content', 'noindex, follow');
      }
    } else if (notFound || invalidLink) {
      document.title = notFound ? 'Business Not Found — ZellonAI' : 'Invalid Review Link — ZellonAI';
      let noindexMeta = document.getElementById('seo-noindex');
      if (!noindexMeta) {
        noindexMeta = document.createElement('meta');
        noindexMeta.id = 'seo-noindex';
        noindexMeta.setAttribute('name', 'robots');
        noindexMeta.setAttribute('content', 'noindex, follow');
        document.head.appendChild(noindexMeta);
      }
    }

    return () => {
      document.title = defaultTitle;
      if (canonicalLink) canonicalLink.setAttribute('href', 'https://zellonai.online');
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', defaultDesc);
      
      const schemaScript = document.getElementById('seo-business-schema');
      if (schemaScript) schemaScript.remove();
      
      const noindexMeta = document.getElementById('seo-noindex');
      if (noindexMeta) noindexMeta.remove();
    };
  }, [business, notFound, invalidLink]);

  const businessDisplayName = business?.businessName || business?.name || 'Verified Business';
  const headerAccentColor = business?.headerColor || '#4f46e5';
  const isPositiveRating = rating >= 4;
  const targetGoogleUrl = resolveSafeExternalUrl(
    business?.googleReviewUrl,
    business?.googlePlaceId
  );

  const initials = businessDisplayName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0]?.toUpperCase())
    .slice(0, 2)
    .join('') || 'BZ';

  const handleRatingChange = (nextRating: FeedbackRating) => {
    setRating(nextRating);
    setFormError(null);
  };

  // Handle Private Feedback Submission for ALL ratings (1-5 stars)
  const handlePrivateFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || submittedPrivate || !business || rating === 0) return;

    const trimmedComment = comment.trim();
    if (!trimmedComment) {
      setFormError('Please write your message before submitting.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await submitFeedback({
        businessId: business.id,
        ownerId: business.ownerId,
        rating: rating as FeedbackRating,
        comment: trimmedComment,
        customerName: customerName.trim(),
        customerEmail: '',
        customerPhone: customerPhone.trim(),
        source: 'public_review_page',
        googleRedirected: false,
      });

      setSubmittedPrivate(true);
      setShowPrivateForm(false);
      try {
        sessionStorage.setItem(`zellonai_submitted_${business.id}`, 'true');
      } catch {}
    } catch (err) {
      console.error('Failed to submit feedback:', err);
      if (err instanceof AppError) {
        setFormError(err.userMessage);
      } else {
        setFormError('Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Google Review click (always opens immediately for ANY rating 1-5; never disabled/delayed)
  const handleGoogleReviewClick = () => {
    if (!business) return;

    const googleUrl = targetGoogleUrl;

    // Open Google review immediately inside user gesture so popup blockers do not interfere
    const win = window.open(googleUrl, '_blank', 'noopener,noreferrer');
    if (!win) {
      window.location.href = googleUrl;
    }
    setGoogleRedirectSuccess(true);
    try {
      sessionStorage.setItem(`zellonai_submitted_${business.id}`, 'true');
    } catch {}

    // Track asynchronously once per page session without delaying or blocking the customer
    if (rating >= 1 && !trackedGoogleClickRef.current) {
      trackedGoogleClickRef.current = true;
      const selectedRating = rating as FeedbackRating;
      (async () => {
        try {
          const fbRecord = await submitFeedback({
            businessId: business.id,
            ownerId: business.ownerId,
            rating: selectedRating,
            comment: 'Customer initiated Google review',
            customerName: '',
            customerEmail: '',
            customerPhone: '',
            source: 'public_review_page',
            googleRedirected: true,
          });
          await recordGoogleReviewClick(business.id, fbRecord?.id || null, business.ownerId);
        } catch (err) {
          console.warn('Error during click tracking:', err);
        }
      })();
    }
  };

  const resetToStart = () => {
    setSubmittedPrivate(false);
    setShowPrivateForm(false);
    setGoogleRedirectSuccess(false);
    trackedGoogleClickRef.current = false;
    setRating(0);
    setComment('');
    setCustomerName('');
    setCustomerPhone('');
    setFormError(null);
  };

  // Zero-CLS Card Skeleton Loading View
  if (loading) {
    return (
      <div id="public-review-loading" className="min-h-screen bg-slate-100 flex flex-col justify-between py-8 px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-lg mx-auto flex items-center justify-between text-xs text-slate-400 mb-4 animate-pulse">
          <div className="h-4 w-28 bg-slate-200 rounded-md" />
          <div className="h-4 w-36 bg-slate-200 rounded-md" />
        </div>
        <div className="w-full max-w-lg mx-auto my-auto">
          <div className="p-6 sm:p-8 bg-white border border-slate-200/90 shadow-xl rounded-3xl overflow-hidden relative animate-pulse space-y-6">
            <div className="h-2 bg-indigo-100 absolute top-0 left-0 right-0" />
            <div className="flex flex-col items-center space-y-3 pt-2">
              <div className="w-20 h-20 rounded-2xl bg-slate-100 border-2 border-slate-200" />
              <div className="h-6 w-48 bg-slate-200 rounded-md" />
              <div className="h-4 w-32 bg-slate-100 rounded-md" />
            </div>
            <div className="space-y-3 py-4 text-center">
              <div className="h-5 w-64 bg-slate-200 rounded-md mx-auto" />
              <div className="h-4 w-44 bg-slate-100 rounded-md mx-auto" />
              <div className="flex justify-center gap-2 pt-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="w-10 h-10 rounded-xl bg-slate-100" />
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="text-center text-xs text-slate-400">
          Powered by <span className="text-indigo-600 font-semibold">ZellonAI</span>
        </div>
      </div>
    );
  }

  // Invalid Review Link View
  if (invalidLink) {
    return (
      <div id="business-invalid-link-page" className="min-h-screen bg-slate-100 flex flex-col justify-between py-12 px-4 sm:px-6">
        <div className="w-full max-w-md mx-auto my-auto text-center">
          <Card className="p-8 sm:p-10 bg-white border border-slate-200/90 shadow-xl rounded-3xl space-y-6">
            <div className="w-20 h-20 rounded-3xl bg-amber-50 border-2 border-amber-200 text-amber-600 flex items-center justify-center mx-auto shadow-xs">
              <AlertTriangle className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-mono font-bold">
                Invalid Review Link
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Malformed Review Link
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                The link you followed contains invalid characters. Please verify the URL provided on your receipt or QR stand.
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-3">
              <Link to="/">
                <Button variant="primary" className="w-full justify-center" size="md" leftIcon={<Home className="w-4 h-4" />}>
                  Return to ZellonAI Home
                </Button>
              </Link>
            </div>
          </Card>
        </div>

        <div className="text-center text-xs text-slate-400">
          Powered by <Link to="/" className="text-indigo-600 hover:underline font-semibold">ZellonAI</Link>
        </div>
      </div>
    );
  }

  // 404 Not Found View
  if (notFound || !business) {
    return (
      <div id="business-not-found-page" className="min-h-screen bg-slate-100 flex flex-col justify-between py-12 px-4 sm:px-6">
        <div className="w-full max-w-md mx-auto my-auto text-center">
          <Card className="p-8 sm:p-10 bg-white border border-slate-200/90 shadow-xl rounded-3xl space-y-6">
            <div className="w-20 h-20 rounded-3xl bg-amber-50 border-2 border-amber-200 text-amber-600 flex items-center justify-center mx-auto shadow-xs">
              <AlertTriangle className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-mono font-bold">
                404 • Not Found
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Business Portal Not Found
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                The review link{' '}
                <span className="font-mono text-indigo-600 font-bold bg-indigo-50 px-1.5 py-0.5 rounded">
                  /r/{rawSlug}
                </span>{' '}
                does not correspond to an active business or may have been renamed.
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-3">
              <Link to="/">
                <Button variant="primary" className="w-full justify-center" size="md" leftIcon={<Home className="w-4 h-4" />}>
                  Return to ZellonAI Home
                </Button>
              </Link>
            </div>
          </Card>
        </div>

        <div className="text-center text-xs text-slate-400">
          Powered by <Link to="/" className="text-indigo-600 hover:underline font-semibold">ZellonAI</Link>
        </div>
      </div>
    );
  }

  // 14-Day Free Trial Expired View
  const trialStatus = calculateTrialStatus(business);
  if (trialStatus.isExpired) {
    return (
      <div id="business-trial-expired-page" className="min-h-screen bg-slate-100 flex flex-col justify-between py-12 px-4 sm:px-6">
        <div className="w-full max-w-md mx-auto my-auto text-center">
          <Card className="p-8 sm:p-10 bg-white border border-amber-200/90 shadow-xl rounded-3xl space-y-6">
            <div className="w-20 h-20 rounded-3xl bg-amber-50 border-2 border-amber-200 text-amber-600 flex items-center justify-center mx-auto shadow-xs">
              <Clock className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-mono font-bold">
                14-Day Free Trial Ended
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Review Portal Paused
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                The 14-day free trial for <strong>{business.name || business.businessName}</strong> has completed. To keep collecting Google reviews and private customer feedback, please activate your ₹99/mo Starter Plan.
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-3">
              <Link to="/login">
                <Button variant="primary" className="w-full justify-center bg-indigo-600 hover:bg-indigo-500 font-bold" size="md">
                  Owner Dashboard Login →
                </Button>
              </Link>
            </div>
          </Card>
        </div>

        <div className="text-center text-xs text-slate-400">
          Powered by <Link to="/" className="text-indigo-600 hover:underline font-semibold">ZellonAI</Link>
        </div>
      </div>
    );
  }

  // Suspended Business View
  if (business.status === 'suspended' || business.isActive === false) {
    return (
      <div id="business-suspended-page" className="min-h-screen bg-slate-100 flex flex-col justify-between py-12 px-4 sm:px-6">
        <div className="w-full max-w-md mx-auto my-auto text-center">
          <Card className="p-8 sm:p-10 bg-white border border-slate-200/90 shadow-xl rounded-3xl space-y-6">
            <div className="w-20 h-20 rounded-3xl bg-red-50 border-2 border-red-200 text-red-600 flex items-center justify-center mx-auto shadow-xs">
              <AlertTriangle className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-mono font-bold">
                Account Suspended
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Feedback Channel Suspended
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Feedback collection for <strong>{businessDisplayName}</strong> is currently paused or inactive by platform administration.
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-3">
              <Link to="/">
                <Button variant="outline" className="w-full justify-center" size="md" leftIcon={<Home className="w-4 h-4" />}>
                  Return to Home
                </Button>
              </Link>
            </div>
          </Card>
        </div>

        <div className="text-center text-xs text-slate-400">
          Powered by <Link to="/" className="text-indigo-600 hover:underline font-semibold">ZellonAI</Link>
        </div>
      </div>
    );
  }

  return (
    <div
      id="public-review-page-root"
      className="min-h-screen bg-slate-50 flex flex-col justify-between py-6 sm:py-10 px-4 sm:px-6 selection:bg-indigo-500 selection:text-white"
    >
      {/* Main Container */}
      <div className="w-full max-w-sm mx-auto my-auto space-y-3">
        <Card className="p-4 sm:p-5 bg-white border border-slate-200/90 shadow-md rounded-2xl relative overflow-hidden">
          {/* Top Brand Accent Strip */}
          <div
            className="absolute top-0 left-0 right-0 h-1"
            style={{ backgroundColor: headerAccentColor }}
          />

          {/* Compact Business Branding */}
          <div className="text-center space-y-2 pt-1.5">
            {business.logoUrl && !logoFailed ? (
              <div className="w-12 h-12 rounded-xl border border-slate-200 bg-white shadow-xs mx-auto overflow-hidden flex items-center justify-center p-1">
                <img
                  src={business.logoUrl}
                  alt={`${businessDisplayName} Logo`}
                  width="48"
                  height="48"
                  loading="eager"
                  decoding="async"
                  onError={() => setLogoFailed(true)}
                  className="w-full h-full object-contain rounded-lg"
                />
              </div>
            ) : (
              <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-extrabold text-base mx-auto">
                {initials}
              </div>
            )}

            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                {businessDisplayName}
              </h1>
              {business.address && (
                <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1 mt-0.5 truncate max-w-xs mx-auto">
                  <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>{business.address}</span>
                </p>
              )}
            </div>
          </div>

          <div className="mt-4">
            {/* ============================================================== */}
            {/* SUBMITTED STATE: Private Feedback (still shows Google button!) */}
            {/* ============================================================== */}
            {submittedPrivate ? (
              <div className="text-center py-4 space-y-4 animate-in fade-in duration-200">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                    Thank you! Feedback received.
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-xs mx-auto">
                    Your {rating}-star private feedback has been sent directly to the owner of {businessDisplayName}.
                  </p>
                </div>

                {/* Always keep Google review button visible & active after submit */}
                <div className="pt-1 space-y-2">
                  <button
                    type="button"
                    id="leave-google-review-btn"
                    onClick={handleGoogleReviewClick}
                    className="w-full min-h-[40px] flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-semibold text-xs sm:text-sm rounded-xl shadow-sm transition-all cursor-pointer"
                  >
                    <GoogleLogoIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>Review on Google</span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  {googleRedirectSuccess && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600 space-y-1">
                      <p className="font-semibold text-slate-800">Google review page opened!</p>
                      <p className="text-[11px] text-slate-500">
                        Didn&apos;t open?{' '}
                        <a
                          href={targetGoogleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-600 underline font-semibold"
                        >
                          Tap here to open Google Reviews
                        </a>
                        .
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={resetToStart}
                    className="text-xs text-indigo-600 hover:text-indigo-700 font-semibold hover:underline cursor-pointer pt-1"
                  >
                    Submit another response
                  </button>
                </div>
              </div>
            ) : rating >= 1 && showPrivateForm ? (
              /* ============================================================== */
              /* STEP 3: PRIVATE FEEDBACK FORM (Available for ALL ratings 1-5) */
              /* ============================================================== */
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="flex flex-col items-center gap-1">
                  <StarRating
                    id="star-picker-private-form"
                    rating={rating}
                    onChange={(r) => handleRatingChange(r)}
                    interactive={true}
                    size="md"
                  />
                  <div className="flex items-center gap-3 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setShowPrivateForm(false)}
                      className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-700 font-semibold cursor-pointer"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      Back
                    </button>
                    <span className="text-slate-300">•</span>
                    <button
                      type="button"
                      onClick={resetToStart}
                      className="text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
                    >
                      Change rating
                    </button>
                  </div>
                </div>

                {/* Contextual Heading */}
                <div
                  className={`p-3.5 rounded-2xl border space-y-1 ${
                    isPositiveRating
                      ? 'bg-emerald-50/70 border-emerald-200/70'
                      : 'bg-amber-50/70 border-amber-200/70'
                  }`}
                >
                  <div
                    className={`flex items-center gap-2 text-xs font-bold ${
                      isPositiveRating ? 'text-emerald-900' : 'text-amber-900'
                    }`}
                  >
                    {isPositiveRating ? (
                      <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Heart className="w-4 h-4 text-amber-600 shrink-0" />
                    )}
                    <span>
                      {isPositiveRating ? 'Thank you!' : "Sorry your experience wasn't great."}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {isPositiveRating
                      ? `Send your suggestion directly to the owner of ${businessDisplayName}.`
                      : `Send your feedback directly to the owner of ${businessDisplayName} so we can improve.`}
                  </p>
                </div>

                <form onSubmit={handlePrivateFeedbackSubmit} className="space-y-3">
                  <div>
                    <label htmlFor="feedback-comment" className="block text-xs font-semibold text-slate-700 mb-1">
                      {isPositiveRating ? 'Your suggestion' : 'Your feedback'}{' '}
                      <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      id="feedback-comment"
                      required
                      rows={3}
                      disabled={submitting}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder={
                        isPositiveRating
                          ? 'What did you like or how can we make it even better?'
                          : 'Please tell us what went wrong so we can improve...'
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all disabled:bg-slate-50"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Input
                      id="feedback-customer-name"
                      label="Name (Optional)"
                      placeholder="Your name"
                      disabled={submitting}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                    />
                    <Input
                      id="feedback-customer-phone"
                      type="tel"
                      label="Phone (Optional)"
                      placeholder="For follow-up"
                      disabled={submitting}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                    />
                  </div>

                  {formError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <Button
                    id="submit-customer-feedback-btn"
                    type="submit"
                    variant="primary"
                    className="w-full min-h-[48px] justify-center"
                    size="lg"
                    disabled={submitting || !comment.trim()}
                    leftIcon={submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  >
                    {submitting
                      ? 'Sending...'
                      : isPositiveRating
                        ? 'Send Suggestion to Owner'
                        : 'Tell the Owner'}
                  </Button>
                </form>

                {/* Keep Google button visible and never disabled even while form is open */}
                <button
                  type="button"
                  id="leave-google-review-btn"
                  onClick={handleGoogleReviewClick}
                  className="w-full min-h-[40px] flex items-center justify-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-900 font-semibold text-xs sm:text-sm rounded-xl border border-slate-300 hover:border-slate-400 transition-all cursor-pointer"
                >
                  <GoogleLogoIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>Review on Google</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {googleRedirectSuccess && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600 space-y-1">
                    <p className="font-semibold text-slate-800">Google review page opened!</p>
                    <p className="text-[11px] text-slate-500">
                      Didn&apos;t open?{' '}
                      <a
                        href={targetGoogleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 underline font-semibold"
                      >
                        Tap here to open Google Reviews
                      </a>
                      .
                    </p>
                  </div>
                )}
              </div>
            ) : rating >= 1 ? (
              /* ============================================================== */
              /* STEP 2: BOTH BUTTONS ALWAYS SHOWN FOR EVERY RATING (1–5 STARS) */
              /* ============================================================== */
              <div className="space-y-4 animate-in fade-in duration-200 text-center">
                <div className="flex flex-col items-center gap-1">
                  <StarRating
                    id="star-display-selected"
                    rating={rating}
                    onChange={(r) => handleRatingChange(r)}
                    interactive={true}
                    size="md"
                  />
                  <button
                    type="button"
                    onClick={resetToStart}
                    className="text-[11px] text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
                  >
                    Change rating
                  </button>
                </div>

                {/* Heading & Subtext (4-5★ renders its own heading inside ReviewTemplateGenerator) */}
                {!isPositiveRating && (
                  <div className="p-3 rounded-xl border text-center space-y-1 bg-amber-50/70 border-amber-200/70">
                    <h2 className="text-base font-extrabold tracking-tight text-amber-950">
                      Sorry your experience wasn&apos;t great.
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      You can tell the owner privately or share your honest review directly on Google.
                    </p>
                  </div>
                )}

                {/* Action Buttons */}
                {isPositiveRating ? (
                  <ReviewTemplateGenerator
                    businessData={{
                      businessName: businessDisplayName,
                      category: business.category || 'Local Business',
                      location: business.address || '',
                    }}
                    onContinueToGoogle={handleGoogleReviewClick}
                    isRedirecting={false}
                  />
                ) : (
                  <div className="space-y-2.5">
                    {/* 1-3★ Primary (larger): Tell the Owner */}
                    <button
                      type="button"
                      id="open-private-feedback-btn"
                      onClick={() => setShowPrivateForm(true)}
                      className="w-full min-h-[54px] flex items-center justify-center gap-2.5 px-5 py-3.5 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white font-bold text-sm sm:text-base rounded-xl shadow-md shadow-indigo-500/20 transition-all cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4 shrink-0" />
                      <span>Tell the Owner</span>
                    </button>

                    {/* 1-3★ Secondary (compact & readable inline link): Review on Google */}
                    <div className="pt-0.5 text-center">
                      <button
                        type="button"
                        id="leave-google-review-btn"
                        onClick={handleGoogleReviewClick}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-slate-500 hover:text-slate-700 font-medium text-[11px] rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <GoogleLogoIcon className="w-3 h-3 shrink-0" />
                        <span>Review on Google</span>
                        <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
                      </button>
                    </div>
                  </div>
                )}

                {googleRedirectSuccess && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600 space-y-1">
                    <p className="font-semibold text-slate-800">Google review page opened!</p>
                    <p className="text-[11px] text-slate-500">
                      Didn&apos;t open?{' '}
                      <a
                        href={targetGoogleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 underline font-semibold"
                      >
                        Tap here to open Google Reviews
                      </a>
                      .
                    </p>
                  </div>
                )}
              </div>
            ) : (
              /* ============================================================== */
              /* STEP 1: INITIAL STAR RATING SELECTION */
              /* ============================================================== */
              <div className="text-center py-4 space-y-5 animate-in fade-in duration-200">
                <div className="space-y-1.5">
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                    {business.customHeadline || `How was your visit to ${businessDisplayName}?`}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 max-w-xs mx-auto leading-relaxed">
                    {business.customSubheadline || 'Tap a star below to share your feedback.'}
                  </p>
                </div>

                <div className="py-1 flex justify-center">
                  <StarRating
                    id="public-star-selector-step1"
                    rating={rating}
                    onChange={(r) => handleRatingChange(r)}
                    interactive={true}
                    size="xl"
                    showLabel={true}
                  />
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Optional Social & WhatsApp Quick Links directly below the feedback form */}
        <SocialQuickLinksBar
          socialLinks={business.socialLinks}
          onSocialClick={(platform) => recordSocialLinkClick(business.id, platform, 'public_review_page')}
        />

        {/* PLG Viral Hook shown after customer completes review submission or Google redirect */}
        {(submittedPrivate || googleRedirectSuccess) && <ThankYouViralHook />}
      </div>

      {/* Minimal Footer */}
      <div className="w-full max-w-sm mx-auto text-center text-[11px] text-slate-400 pt-4">
        Powered by{' '}
        <Link to="/" className="text-indigo-600 hover:underline font-semibold">
          ZellonAI
        </Link>
      </div>
    </div>
  );
};
