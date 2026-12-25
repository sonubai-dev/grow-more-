import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Loader2 } from 'lucide-react';
import { captureReferralFromUrl } from './lib/referralTracker';
import { lazyWithRetry } from './lib/lazyWithRetry';
import { AppErrorBoundary } from './components/common/AppErrorBoundary';
import { OfflineBanner } from './components/common/OfflineBanner';

// Protected Route Guard
import { ProtectedRoute } from './components/auth/ProtectedRoute';

// Layouts
import { DashboardLayout } from './components/layout/DashboardLayout';
import { AdminLayout } from './components/layout/AdminLayout';

// Components
import { BusinessOnboardingView } from './components/onboarding/BusinessOnboardingView';

// Lazy Loaded Public Pages (auto-retry once on stale deploy ChunkLoadError)
const LandingPage = lazyWithRetry(() => import('./pages/public/LandingPage').then(m => ({ default: m.LandingPage })));
const LoginPage = lazyWithRetry(() => import('./pages/public/LoginPage').then(m => ({ default: m.LoginPage })));
const SignupPage = lazyWithRetry(() => import('./pages/public/SignupPage').then(m => ({ default: m.SignupPage })));
const ForgotPasswordPage = lazyWithRetry(() => import('./pages/public/ForgotPasswordPage').then(m => ({ default: m.ForgotPasswordPage })));
const PublicReviewPage = lazyWithRetry(() => import('./pages/public/PublicReviewPage').then(m => ({ default: m.PublicReviewPage })));
const PartnerDashboardPage = lazyWithRetry(() => import('./pages/partner/PartnerDashboardPage').then(m => ({ default: m.PartnerDashboardPage })));
const BlogListPage = lazyWithRetry(() => import('./pages/public/BlogListPage').then(m => ({ default: m.BlogListPage })));
const BlogPostPage = lazyWithRetry(() => import('./pages/public/BlogPostPage').then(m => ({ default: m.BlogPostPage })));
const NotFoundPage = lazyWithRetry(() => import('./pages/public/NotFoundPage').then(m => ({ default: m.NotFoundPage })));
const PricingPage = lazyWithRetry(() => import('./pages/public/PricingPage').then(m => ({ default: m.PricingPage })));
const ReviewPolicyChecklistPage = lazyWithRetry(() => import('./pages/public/ReviewPolicyChecklistPage').then(m => ({ default: m.ReviewPolicyChecklistPage })));
const ReviewGatingExplainerPage = lazyWithRetry(() => import('./pages/public/ReviewGatingExplainerPage').then(m => ({ default: m.ReviewGatingExplainerPage })));
const SectorPlaybookPage = lazyWithRetry(() => import('./pages/public/SectorPlaybookPage').then(m => ({ default: m.SectorPlaybookPage })));
const AboutPage = lazyWithRetry(() => import('./pages/public/AboutPage').then(m => ({ default: m.AboutPage })));
const ContactPage = lazyWithRetry(() => import('./pages/public/ContactPage').then(m => ({ default: m.ContactPage })));

// Lazy Loaded Legal & Compliance Pages
const LegalHubPage = lazyWithRetry(() => import('./pages/legal/LegalHubPage').then(m => ({ default: m.LegalHubPage })));
const PrivacyPolicyPage = lazyWithRetry(() => import('./pages/legal/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const TermsOfServicePage = lazyWithRetry(() => import('./pages/legal/TermsOfServicePage').then(m => ({ default: m.TermsOfServicePage })));
const GoogleGuidelinesPage = lazyWithRetry(() => import('./pages/legal/GoogleGuidelinesPage').then(m => ({ default: m.GoogleGuidelinesPage })));
const SecurityGdprPage = lazyWithRetry(() => import('./pages/legal/SecurityGdprPage').then(m => ({ default: m.SecurityGdprPage })));

// Lazy Loaded Business Dashboard Pages
const DashboardOverview = lazyWithRetry(() => import('./pages/dashboard/DashboardOverview').then(m => ({ default: m.DashboardOverview })));
const FeedbackPage = lazyWithRetry(() => import('./pages/dashboard/FeedbackPage').then(m => ({ default: m.FeedbackPage })));
const AnalyticsPage = lazyWithRetry(() => import('./pages/dashboard/AnalyticsPage').then(m => ({ default: m.AnalyticsPage })));
const ReviewPageConfig = lazyWithRetry(() => import('./pages/dashboard/ReviewPageConfig').then(m => ({ default: m.ReviewPageConfig })));
const BusinessProfilePage = lazyWithRetry(() => import('./pages/dashboard/BusinessProfilePage').then(m => ({ default: m.BusinessProfilePage })));
const SettingsPage = lazyWithRetry(() => import('./pages/dashboard/SettingsPage').then(m => ({ default: m.SettingsPage })));

// Lazy Loaded Admin Pages
const AdminDashboardPage = lazyWithRetry(() => import('./pages/admin/AdminDashboardPage').then(m => ({ default: m.AdminDashboardPage })));
const AdminShopsPage = lazyWithRetry(() => import('./pages/admin/AdminShopsPage').then(m => ({ default: m.AdminShopsPage })));
const AdminPartnersPage = lazyWithRetry(() => import('./pages/admin/AdminPartnersPage').then(m => ({ default: m.AdminPartnersPage })));
const AdminPayoutsPage = lazyWithRetry(() => import('./pages/admin/AdminPayoutsPage').then(m => ({ default: m.AdminPayoutsPage })));
const AdminBlogsPage = lazyWithRetry(() => import('./pages/admin/AdminBlogsPage').then(m => ({ default: m.AdminBlogsPage })));
const AdminLogsPage = lazyWithRetry(() => import('./pages/admin/AdminLogsPage').then(m => ({ default: m.AdminLogsPage })));
const AdminFeedbackPage = lazyWithRetry(() => import('./pages/admin/AdminFeedbackPage').then(m => ({ default: m.AdminFeedbackPage })));
const AdminSettingsPage = lazyWithRetry(() => import('./pages/admin/AdminSettingsPage').then(m => ({ default: m.AdminSettingsPage })));

const PageLoadingFallback: React.FC = () => (
  <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
    <div className="flex flex-col items-center gap-3">
      <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Loading ZellonAI...</span>
    </div>
  </div>
);

export default function App() {
  useEffect(() => {
    captureReferralFromUrl(window.location.search);
  }, []);

  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <OfflineBanner />
            <Suspense fallback={<PageLoadingFallback />}>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/r/:slug" element={<PublicReviewPage />} />
                <Route path="/r" element={<PublicReviewPage />} />
                <Route path="/blog" element={<BlogListPage />} />
                <Route path="/blog/:slug" element={<BlogPostPage />} />
                <Route path="/partner" element={<PartnerDashboardPage />} />
                <Route path="/pricing" element={<PricingPage />} />
                <Route path="/review-policy-checklist" element={<ReviewPolicyChecklistPage />} />
                <Route path="/review-gating-vs-asking-everyone" element={<ReviewGatingExplainerPage />} />
                <Route path="/for/cafes" element={<SectorPlaybookPage sector="cafes" />} />
                <Route path="/for/dental-clinics" element={<SectorPlaybookPage sector="dental-clinics" />} />
                <Route path="/for/salons" element={<SectorPlaybookPage sector="salons" />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />

                {/* Security & Legal Pages */}
                <Route path="/legal" element={<LegalHubPage />} />
                <Route path="/security-legal" element={<LegalHubPage />} />
                <Route path="/privacy" element={<PrivacyPolicyPage />} />
                <Route path="/legal/privacy" element={<PrivacyPolicyPage />} />
                <Route path="/terms" element={<TermsOfServicePage />} />
                <Route path="/legal/terms" element={<TermsOfServicePage />} />
                <Route path="/google-guidelines" element={<GoogleGuidelinesPage />} />
                <Route path="/google-policy" element={<GoogleGuidelinesPage />} />
                <Route path="/legal/google-guidelines" element={<GoogleGuidelinesPage />} />
                <Route path="/security" element={<SecurityGdprPage />} />
                <Route path="/gdpr" element={<SecurityGdprPage />} />
                <Route path="/legal/security-gdpr" element={<SecurityGdprPage />} />

                {/* Protected Business Dashboard Routes */}
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<DashboardOverview />} />
                  <Route path="feedback" element={<FeedbackPage />} />
                  <Route path="analytics" element={<AnalyticsPage />} />
                  <Route path="review-page" element={<ReviewPageConfig />} />
                  <Route path="profile" element={<BusinessProfilePage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="add-business" element={<BusinessOnboardingView />} />
                </Route>

                {/* Protected Platform Admin Routes */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute adminOnly>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<AdminDashboardPage />} />
                  <Route path="shops" element={<AdminShopsPage />} />
                  <Route path="partners" element={<AdminPartnersPage />} />
                  <Route path="payouts" element={<AdminPayoutsPage />} />
                  <Route path="blogs" element={<AdminBlogsPage />} />
                  <Route path="logs" element={<AdminLogsPage />} />
                  <Route path="businesses" element={<AdminShopsPage />} />
                  <Route path="feedback" element={<AdminFeedbackPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                </Route>

                {/* Helpful 404 Not Found Page */}
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}
