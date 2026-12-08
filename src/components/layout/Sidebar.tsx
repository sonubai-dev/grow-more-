import React, { useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  MessageSquare,
  BarChart3,
  Globe,
  Building2,
  Settings,
  Sparkles,
  ExternalLink,
  Shield,
  LogOut,
  ChevronRight,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Users,
  Wallet,
  Activity,
  FileText,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { calculateTrialStatus, formatPlanName, getPlanLocationLimit } from '../../lib/trialHelper';
import { PlanUpgradeModal } from '../dashboard/PlanUpgradeModal';

export interface SidebarProps {
  isAdmin?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isAdmin = false, onCloseMobile }) => {
  const { user, currentBusiness, userBusinesses = [], switchBusiness, logout } = useAuth();
  const location = useLocation();
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

  const planLimit = getPlanLocationLimit(currentBusiness?.plan);
  const canAddBusiness = userBusinesses.length < planLimit;
  const trialStatus = calculateTrialStatus(currentBusiness);

  const businessNavItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, exact: true },
    { label: 'Feedback & Reviews', path: '/dashboard/feedback', icon: MessageSquare },
    { label: 'Analytics & Trends', path: '/dashboard/analytics', icon: BarChart3 },
    { label: 'Public Review Page', path: '/dashboard/review-page', icon: Globe },
    { label: 'Business Profile', path: '/dashboard/profile', icon: Building2 },
    { label: 'Settings', path: '/dashboard/settings', icon: Settings },
  ];

  const adminNavItems = [
    { label: 'Admin Overview', path: '/admin', icon: LayoutDashboard, exact: true },
    { label: 'Shops & Subscriptions', path: '/admin/shops', icon: Building2 },
    { label: 'Partners & Referrals', path: '/admin/partners', icon: Users },
    { label: 'UPI Payouts', path: '/admin/payouts', icon: Wallet },
    { label: 'Blogs CMS', path: '/admin/blogs', icon: FileText },
    { label: 'Webhook Logs', path: '/admin/logs', icon: Activity },
    { label: 'All Feedback Stream', path: '/admin/feedback', icon: MessageSquare },
    { label: 'System Settings', path: '/admin/settings', icon: Settings },
  ];

  const navItems = isAdmin ? adminNavItems : businessNavItems;

  const publicReviewUrl = currentBusiness ? `/r/${currentBusiness.slug}` : '/r/solita-solutions';

  return (
    <aside id="app-sidebar" className="w-64 bg-slate-900 text-slate-300 flex flex-col h-full shrink-0 select-none border-r border-slate-800">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm shadow-indigo-500/30 group-hover:scale-105 transition-transform">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-bold text-white tracking-tight leading-none">
              Zellon<span className="text-indigo-400">AI</span>
            </span>
            <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase mt-0.5">
              {isAdmin ? 'System Admin' : 'Business Portal'}
            </span>
          </div>
        </Link>
      </div>

      {/* Business Switcher */}
      {!isAdmin && currentBusiness && (
        <div className="mx-3 mt-3 space-y-1">
          <div className="px-3 pb-1 pt-1 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Businesses
            </span>
            {canAddBusiness ? (
              <Link 
                to="/dashboard/add-business"
                onClick={onCloseMobile}
                className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-0.5"
                title="Add Business"
              >
                <Plus className="w-3 h-3" /> Add
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setUpgradeModalOpen(true)}
                className="text-[10px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-0.5 cursor-pointer"
                title="Upgrade plan to add multiple business locations"
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            )}
          </div>
          
          <div className="space-y-1 max-h-[160px] overflow-y-auto pr-1">
            {userBusinesses.map(biz => {
              const isActive = biz.id === currentBusiness.id;
              return (
                <button
                  key={biz.id}
                  onClick={() => switchBusiness(biz.id)}
                  className={`w-full text-left px-3 py-2 rounded-xl border flex flex-col transition-colors ${
                    isActive 
                      ? 'bg-slate-800/80 border-slate-700/60' 
                      : 'bg-transparent border-transparent hover:bg-slate-800/40 hover:border-slate-700/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-xs font-bold text-white truncate pr-2">{biz.businessName || biz.name}</span>
                    {isActive ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    ) : (
                      <div className="w-3.5 h-3.5 rounded-full border border-slate-600 shrink-0" />
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 truncate">{formatPlanName(biz.plan)}</span>
                </button>
              );
            })}
          </div>

          {/* Dynamic 14-Day Free Trial Countdown Widget */}
          {trialStatus.isTrial && (
            <div className="mt-2.5 p-2.5 rounded-xl bg-indigo-950/70 border border-indigo-500/30 text-indigo-200">
              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                <span className="flex items-center gap-1 text-indigo-300">
                  <Clock className="w-3 h-3 text-indigo-400" />
                  <span>Day {trialStatus.dayNumber} of 14</span>
                </span>
                <span className="text-[10px] bg-indigo-500/30 px-1.5 py-0.5 rounded text-white font-mono font-bold">
                  {trialStatus.daysRemaining}d left
                </span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden my-1.5">
                <div
                  className="bg-gradient-to-r from-indigo-500 to-emerald-400 h-full transition-all duration-300"
                  style={{ width: `${Math.max(8, trialStatus.progressPercent)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>Free Trial (₹99/mo)</span>
                <button
                  type="button"
                  onClick={() => setUpgradeModalOpen(true)}
                  className="text-indigo-300 hover:text-white font-semibold underline cursor-pointer"
                >
                  Activate Plan
                </button>
              </div>
            </div>
          )}

          {/* Trial Expired Alert Widget */}
          {trialStatus.isExpired && (
            <div className="mt-2.5 p-2.5 rounded-xl bg-amber-950/70 border border-amber-500/40 text-amber-200">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 mb-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>14-Day Trial Expired</span>
              </div>
              <p className="text-[10px] text-slate-300 leading-tight mb-2">
                Subscribe to ₹99/mo Starter Plan to keep your public review portal active.
              </p>
              <button
                type="button"
                onClick={() => setUpgradeModalOpen(true)}
                className="block text-center w-full py-1.5 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
              >
                Activate ₹99/mo →
              </button>
            </div>
          )}

          {/* Active Paid Subscription Widget */}
          {trialStatus.isActiveSubscription && (
            <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-[11px] flex items-center justify-between font-medium">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span>Subscription Active</span>
              </span>
              <span className="text-[10px] text-emerald-400 font-semibold">{formatPlanName(currentBusiness?.plan)}</span>
            </div>
          )}

          <div className="px-3 pt-2 text-[10px] text-slate-400 flex justify-between items-center">
            <span>{userBusinesses.length} / {planLimit} location{planLimit > 1 ? 's' : ''}</span>
            <button
              type="button"
              onClick={() => setUpgradeModalOpen(true)}
              className="text-indigo-400 hover:text-indigo-300 font-semibold underline cursor-pointer transition-colors"
            >
              Upgrade
            </button>
          </div>

          <div className="px-3 mt-2 pt-2 border-t border-slate-800 flex items-center justify-between">
            <Link
              to={publicReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-slate-300 hover:text-white flex items-center gap-1 font-medium transition-colors"
            >
              <span>View Review URL</span>
              <ExternalLink className="w-3 h-3 text-indigo-400" />
            </Link>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <div className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {isAdmin ? 'Administration' : 'Menu'}
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? location.pathname === item.path
            : location.pathname.startsWith(item.path);

          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onCloseMobile}
              id={`sidebar-link-${item.label.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white font-semibold shadow-sm shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {isActive && <ChevronRight className="w-4 h-4 text-indigo-200 opacity-60" />}
            </NavLink>
          );
        })}
      </div>

      {/* Portal Switcher & User Footer */}
      <div className="p-3 border-t border-slate-800 space-y-2">
        {/* Quick link to switch between Business and Admin */}
        <div className="px-1 py-1">
          {isAdmin && (
            <Link
              to="/dashboard"
              className="w-full flex items-center justify-between p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                <span>Go to Business Dashboard</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {/* User profile footer */}
        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-800/40">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-indigo-500/20 text-indigo-400 font-bold text-xs flex items-center justify-center shrink-0 border border-indigo-500/30">
              {user ? user.name.charAt(0) : 'U'}
            </div>
            <div className="flex flex-col truncate">
              <span className="text-xs font-semibold text-white truncate">{user?.name || 'Loading...'}</span>
              <span className="text-[10px] text-slate-400 truncate">{user?.email || ''}</span>
            </div>
          </div>
          <button
            id="sidebar-logout-btn"
            onClick={logout}
            title="Log out"
            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Plan Upgrade & Multi-Location Unlock Modal */}
      <PlanUpgradeModal
        isOpen={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        currentBusiness={currentBusiness}
      />
    </aside>
  );
};
