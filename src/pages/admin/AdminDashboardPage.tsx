import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  CreditCard,
  QrCode,
  Users,
  Wallet,
  RefreshCw,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Activity,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { DashboardCard } from '../../components/ui/DashboardCard';
import {
  adminApiService,
  AdminForbiddenError,
  AdminOverviewResponse,
} from '../../services/adminApiService';
import { useToast } from '../../context/ToastContext';

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadOverview = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      try {
        const data = await adminApiService.getOverview();
        setOverview(data);
      } catch (err: any) {
        if (err instanceof AdminForbiddenError) {
          navigate('/', { replace: true });
          return;
        }
        const msg = err?.message || 'Failed to load admin overview metrics.';
        setErrorMsg(msg);
        addToast('error', msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [addToast, navigate]
  );

  useEffect(() => {
    loadOverview(false);
  }, [loadOverview]);

  const kpis = overview?.kpis;
  const recentActivity = overview?.recentActivity || [];

  return (
    <div id="admin-overview-page" className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-full mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Backend Verified Super Admin
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Platform Overview
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Live platform revenue, shop subscriptions, QR traffic, and student partner payouts.
          </p>
        </div>

        <Button
          id="admin-refresh-btn"
          variant="outline"
          size="sm"
          leftIcon={<RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />}
          onClick={() => loadOverview(true)}
          isLoading={refreshing}
        >
          Refresh Metrics
        </Button>
      </div>

      {errorMsg && (
        <Card className="border-rose-200 bg-rose-50/70">
          <div className="flex items-start gap-3 text-rose-800 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
            <div>
              <p className="font-semibold">Could not load Super Admin metrics</p>
              <p className="text-rose-700 mt-0.5">{errorMsg}</p>
            </div>
          </div>
        </Card>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <DashboardCard
          id="kpi-total-shops"
          title="Registered Shops"
          value={loading ? '...' : kpis?.totalShops ?? 0}
          subtitle={
            kpis
              ? `${kpis.freeShopsCount} Free / Trial • ${kpis.paidShopsCount} Paid`
              : 'Loading breakdown...'
          }
          icon={<Building2 className="w-5 h-5" />}
          iconBgColor="bg-indigo-50 text-indigo-600"
        />

        <DashboardCard
          id="kpi-active-mrr"
          title="Estimated MRR"
          value={loading ? '...' : `₹${(kpis?.estimatedMrrInr ?? 0).toLocaleString('en-IN')}`}
          subtitle={
            kpis
              ? `${kpis.activePaidSubscriptions} Active Paid Plans`
              : 'Calculating MRR...'
          }
          icon={<CreditCard className="w-5 h-5" />}
          iconBgColor="bg-emerald-50 text-emerald-600"
        />

        <DashboardCard
          id="kpi-qr-scans"
          title="Reviews & QR Scans"
          value={loading ? '...' : (kpis?.totalQrScans ?? 0).toLocaleString('en-IN')}
          subtitle={
            kpis ? `${kpis.totalReviews.toLocaleString('en-IN')} Feedback Entries` : 'Loading...'
          }
          icon={<QrCode className="w-5 h-5" />}
          iconBgColor="bg-sky-50 text-sky-600"
        />

        <DashboardCard
          id="kpi-total-partners"
          title="Student Partners"
          value={loading ? '...' : kpis?.totalPartners ?? 0}
          subtitle="Active Referral Affiliates"
          icon={<Users className="w-5 h-5" />}
          iconBgColor="bg-amber-50 text-amber-600"
        />

        <DashboardCard
          id="kpi-pending-payouts"
          title="Pending Payouts"
          value={
            loading ? '...' : `₹${(kpis?.pendingPayoutAmountInr ?? 0).toLocaleString('en-IN')}`
          }
          subtitle={
            kpis
              ? `${kpis.pendingPayoutCount} Request${kpis.pendingPayoutCount === 1 ? '' : 's'} Waiting`
              : 'Loading...'
          }
          icon={<Wallet className="w-5 h-5" />}
          iconBgColor="bg-rose-50 text-rose-600"
        />
      </div>

      {/* Quick Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/admin/shops" className="group">
          <Card className="h-full hover:border-indigo-300 transition-colors">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
            </div>
            <h3 className="font-semibold text-slate-900 mt-3">Manage Shops & Plans</h3>
            <p className="text-xs text-slate-500 mt-1">
              Search shops, inspect Subscription IDs, or manually override plans.
            </p>
          </Card>
        </Link>

        <Link to="/admin/partners" className="group">
          <Card className="h-full hover:border-indigo-300 transition-colors">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
            </div>
            <h3 className="font-semibold text-slate-900 mt-3">Verify Referrals</h3>
            <p className="text-xs text-slate-500 mt-1">
              Audit student referrals and approve ₹50 commission or reject fraud.
            </p>
          </Card>
        </Link>

        <Link to="/admin/payouts" className="group">
          <Card className="h-full hover:border-indigo-300 transition-colors">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
            </div>
            <h3 className="font-semibold text-slate-900 mt-3">Settle UPI Payouts</h3>
            <p className="text-xs text-slate-500 mt-1">
              Copy partner UPI IDs, enter UTR numbers, and send payout emails.
            </p>
          </Card>
        </Link>

        <Link to="/admin/logs" className="group">
          <Card className="h-full hover:border-indigo-300 transition-colors">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <Activity className="w-5 h-5" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
            </div>
            <h3 className="font-semibold text-slate-900 mt-3">Payment Webhook Logs</h3>
            <p className="text-xs text-slate-500 mt-1">
              Inspect incoming payment gateway payloads, signature checks, and errors.
            </p>
          </Card>
        </Link>
      </div>

      {/* Recent Activity Feed */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Platform Activity</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest shop signups, paid subscription activations, and partner payout requests
            </p>
          </div>
          <Badge variant="default">{recentActivity.length} Events</Badge>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Loading live platform activity...
          </div>
        ) : recentActivity.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No recent platform activity recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentActivity.map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      item.type === 'paid_subscription'
                        ? 'bg-emerald-50 text-emerald-600'
                        : item.type === 'payout_request'
                        ? 'bg-amber-50 text-amber-600'
                        : 'bg-indigo-50 text-indigo-600'
                    }`}
                  >
                    {item.type === 'paid_subscription' ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : item.type === 'payout_request' ? (
                      <Wallet className="w-4 h-4" />
                    ) : (
                      <Building2 className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{item.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 pl-12 sm:pl-0 shrink-0">
                  {typeof item.amount === 'number' && (
                    <Badge
                      variant={item.type === 'paid_subscription' ? 'success' : 'warning'}
                      size="sm"
                    >
                      ₹{item.amount.toLocaleString('en-IN')}
                    </Badge>
                  )}
                  <span className="text-xs text-slate-400 flex items-center gap-1 whitespace-nowrap">
                    <Clock className="w-3 h-3" />
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '—'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
