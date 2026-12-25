import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Home, LayoutDashboard, SearchX, ArrowLeft } from 'lucide-react';
import { applyPageSeoMetadata } from '../../lib/seoHead';

export const NotFoundPage: React.FC = () => {
  useEffect(() => {
    return applyPageSeoMetadata({
      title: 'Page Not Found — ZellonAI',
      description: 'The requested page could not be found on ZellonAI.',
      canonicalUrl: 'https://zellonai.online/',
      robots: 'noindex, follow',
    });
  }, []);
  return (
    <div
      id="not-found-page"
      className="min-h-screen bg-slate-50 flex items-center justify-center p-4"
    >
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-5">
          <SearchX className="w-7 h-7" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 mb-1">
          404 • Page Not Found
        </p>
        <h1 className="text-2xl font-bold text-slate-900">We couldn&apos;t find that page</h1>
        <p className="text-sm text-slate-500 mt-2 leading-relaxed">
          The link you followed may be mistyped or moved. You can head back home or open your dashboard below.
        </p>

        <div className="mt-6 flex flex-col sm:flex-row gap-2.5 justify-center">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors"
          >
            <Home className="w-4 h-4" />
            Back to Home
          </Link>
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
          >
            <LayoutDashboard className="w-4 h-4" />
            Dashboard
          </Link>
        </div>

        <button
          type="button"
          onClick={() => window.history.back()}
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Go back to previous page
        </button>
      </div>
    </div>
  );
};
