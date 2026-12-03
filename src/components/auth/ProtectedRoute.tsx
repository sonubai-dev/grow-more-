import React, { useState, useEffect } from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Sparkles, Loader2, ShieldAlert } from 'lucide-react';
import { Button } from '../ui/Button';
import { adminApiService, AdminForbiddenError } from '../../services/adminApiService';

interface ProtectedRouteProps {
  adminOnly?: boolean;
  children?: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ adminOnly = false, children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [adminVerified, setAdminVerified] = useState<boolean | null>(null);
  const [verifyingAdmin, setVerifyingAdmin] = useState(false);
  const [adminCheckError, setAdminCheckError] = useState<string | null>(null);

  // Enforce noindex, nofollow on all protected dashboard and admin routes
  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]');
    let created = false;
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.appendChild(meta);
      created = true;
    }
    meta.setAttribute('content', 'noindex, nofollow');

    return () => {
      if (created && meta && meta.parentNode) {
        meta.parentNode.removeChild(meta);
      } else if (meta) {
        meta.setAttribute('content', 'index, follow');
      }
    };
  }, []);

  // Backend-verified Super Admin check: never rely on frontend checks alone
  useEffect(() => {
    let isMounted = true;
    if (adminOnly && user) {
      setVerifyingAdmin(true);
      setAdminCheckError(null);
      adminApiService
        .verifyAdminAccess()
        .then((res) => {
          if (isMounted) {
            setAdminVerified(Boolean(res?.authorized));
            setVerifyingAdmin(false);
          }
        })
        .catch((err) => {
          if (!isMounted) return;
          if (err instanceof AdminForbiddenError) {
            setAdminVerified(false);
          } else {
            setAdminCheckError(
              err?.message || 'Unable to verify Super Admin privileges with the backend API.'
            );
            setAdminVerified(false);
          }
          setVerifyingAdmin(false);
        });
    } else {
      setAdminVerified(null);
      setAdminCheckError(null);
      setVerifyingAdmin(false);
    }

    return () => {
      isMounted = false;
    };
  }, [adminOnly, user?.id]);

  // 1. Loading state while session or backend admin verification runs
  if (loading || (adminOnly && user && (verifyingAdmin || adminVerified === null))) {
    return (
      <div
        id="auth-loading-screen"
        className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4"
      >
        <div className="flex flex-col items-center max-w-sm text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-200 mb-4 animate-pulse">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 tracking-tight">ZellonAI</h3>
          <p className="text-sm text-slate-500 mt-1 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
            {adminOnly
              ? 'Verifying Super Admin session on server...'
              : 'Verifying your session...'}
          </p>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated -> Redirect to Login with return path (or / for admin)
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 3. Backend Super Admin check failed
  if (adminOnly && adminVerified !== true) {
    if (adminCheckError) {
      return (
        <div
          id="admin-access-error"
          className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full text-center shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4 border border-amber-200">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">Backend Verification Unavailable</h2>
            <p className="text-sm text-slate-600 mt-2 mb-6 leading-relaxed">{adminCheckError}</p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Button variant="primary" onClick={() => window.location.reload()}>
                Retry Check
              </Button>
              <Button variant="outline" onClick={() => (window.location.href = '/')}>
                Go Home
              </Button>
            </div>
          </div>
        </div>
      );
    }

    // 403 Forbidden / unauthorized -> strictly redirect to /
    return <Navigate to="/" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};
