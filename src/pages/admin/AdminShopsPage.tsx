import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  ExternalLink,
  Search,
  RefreshCw,
  SlidersHorizontal,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import {
  adminApiService,
  AdminForbiddenError,
  AdminShopRow,
} from '../../services/adminApiService';
import { useToast } from '../../context/ToastContext';

type ShopFilter = 'all' | 'free' | 'paid' | 'expired';

export const AdminShopsPage: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [shops, setShops] = useState<AdminShopRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<ShopFilter>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Override Modal State
  const [selectedShop, setSelectedShop] = useState<AdminShopRow | null>(null);
  const [overrideAction, setOverrideAction] = useState<
    'activate_pro' | 'activate_starter' | 'deactivate'
  >('activate_pro');
  const [overrideReason, setOverrideReason] = useState('');
  const [savingOverride, setSavingOverride] = useState(false);

  const loadShops = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await adminApiService.getShops();
      setShops(res.shops || []);
    } catch (err: any) {
      if (err instanceof AdminForbiddenError) {
        navigate('/', { replace: true });
        return;
      }
      const msg = err?.message || 'Failed to load shops list.';
      setErrorMsg(msg);
      addToast('error', msg);
    } finally {
      setLoading(false);
    }
  }, [addToast, navigate]);

  useEffect(() => {
    loadShops();
  }, [loadShops]);

  const counts = useMemo(() => {
    return {
      all: shops.length,
      free: shops.filter((s) => s.filterCategory === 'free').length,
      paid: shops.filter((s) => s.filterCategory === 'paid').length,
      expired: shops.filter((s) => s.filterCategory === 'expired').length,
    };
  }, [shops]);

  const filteredShops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shops.filter((s) => {
      if (filter !== 'all' && s.filterCategory !== filter) return false;
      if (!q) return true;
      return (
        s.businessName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        (s.subscriptionId || '').toLowerCase().includes(q) ||
        (s.referredBy || '').toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q)
      );
    });
  }, [shops, filter, searchQuery]);

  const openOverrideModal = (shop: AdminShopRow) => {
    setSelectedShop(shop);
    setOverrideAction(shop.filterCategory === 'paid' ? 'deactivate' : 'activate_pro');
    setOverrideReason('');
  };

  const handleOverrideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShop) return;
    setSavingOverride(true);
    try {
      await adminApiService.overrideShopPlan({
        businessId: selectedShop.id,
        action: overrideAction,
        reason: overrideReason.trim() || undefined,
      });
      addToast('success', `Plan updated for ${selectedShop.businessName}`);
      setSelectedShop(null);
      await loadShops();
    } catch (err: any) {
      if (err instanceof AdminForbiddenError) {
        navigate('/', { replace: true });
        return;
      }
      addToast('error', err?.message || 'Failed to override shop plan.');
    } finally {
      setSavingOverride(false);
    }
  };

  return (
    <div id="admin-shops-page" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Shops & Subscriptions
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Inspect every registered shop, check Subscription IDs, open public QR pages, or override plans.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
          onClick={loadShops}
          isLoading={loading}
        >
          Refresh
        </Button>
      </div>

      {errorMsg && (
        <Card className="border-rose-200 bg-rose-50/70">
          <div className="flex items-start gap-2.5 text-sm text-rose-800">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        </Card>
      )}

      <Card padding="sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="w-full lg:max-w-sm">
            <Input
              id="admin-shops-search"
              placeholder="Search shop name, email, phone, Subscription ID, referral..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'free', label: `Free / Trial (${counts.free})` },
                { id: 'paid', label: `Paid Active (${counts.paid})` },
                { id: 'expired', label: `Expired / Suspended (${counts.expired})` },
              ] as Array<{ id: ShopFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Shop & Slug</th>
                <th className="py-3.5 px-4">Owner Contact</th>
                <th className="py-3.5 px-4">Plan & Status</th>
                <th className="py-3.5 px-4">Subscription ID</th>
                <th className="py-3.5 px-4">Referred By</th>
                <th className="py-3.5 px-4">Reviews</th>
                <th className="py-3.5 px-4">Created</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    Loading shops from database...
                  </td>
                </tr>
              ) : filteredShops.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No shops match your current filter.
                  </td>
                </tr>
              ) : (
                filteredShops.map((shop) => (
                  <tr key={shop.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <Building2 className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">{shop.businessName}</div>
                          <div className="text-xs text-slate-400 font-mono">/r/{shop.slug}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-slate-800">{shop.email || '—'}</div>
                      <div className="text-xs text-slate-500">{shop.phone || 'No phone'}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge
                          variant={
                            shop.filterCategory === 'paid'
                              ? 'success'
                              : shop.filterCategory === 'expired'
                              ? 'danger'
                              : 'warning'
                          }
                          size="sm"
                        >
                          {shop.plan.toUpperCase()} • {shop.status.toUpperCase()}
                        </Badge>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                      {shop.subscriptionId || <span className="text-slate-400">—</span>}
                    </td>

                    <td className="py-3.5 px-4">
                      {shop.referredBy ? (
                        <Badge variant="info" size="sm">
                          {shop.referredBy}
                        </Badge>
                      ) : (
                        <span className="text-xs text-slate-400">Organic</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 font-semibold text-slate-800">
                      {shop.totalReviews}
                    </td>

                    <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {shop.createdAt
                        ? new Date(shop.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {shop.slug && (
                          <a
                            href={`/r/${shop.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            View QR
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                          onClick={() => openOverrideModal(shop)}
                        >
                          Override Plan
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Manual Plan Override Modal */}
      <Modal
        isOpen={!!selectedShop}
        onClose={() => !savingOverride && setSelectedShop(null)}
        title="Manual Plan Override"
        description={
          selectedShop
            ? `Override subscription status for ${selectedShop.businessName} (logged in audit trail).`
            : ''
        }
        maxWidth="md"
      >
        {selectedShop && (
          <form onSubmit={handleOverrideSubmit} className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
              <div>
                <strong>Current Plan:</strong> {selectedShop.plan.toUpperCase()} ({selectedShop.status})
              </div>
              <div>
                <strong>Owner:</strong> {selectedShop.email || selectedShop.phone || 'Unknown'}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 block">
                Select Override Action
              </label>

              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      value: 'activate_pro',
                      title: 'Activate Pro / Growth Plan (₹499/mo)',
                      desc: 'Unlocks low-rating email alerts & unlimited multi-location features.',
                    },
                    {
                      value: 'activate_starter',
                      title: 'Activate Starter Plan (₹99/mo)',
                      desc: 'Activates standard QR & review routing without ₹499 alerts.',
                    },
                    {
                      value: 'deactivate',
                      title: 'Deactivate / Suspend Shop',
                      desc: 'Sets status=suspended and is_active=false.',
                    },
                  ] as const
                ).map((option) => (
                  <label
                    key={option.value}
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      overrideAction === option.value
                        ? 'border-indigo-500 bg-indigo-50/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="overrideAction"
                      value={option.value}
                      checked={overrideAction === option.value}
                      onChange={() => setOverrideAction(option.value)}
                      className="mt-1"
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{option.title}</p>
                      <p className="text-xs text-slate-500">{option.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <Input
              label="Audit Reason (Optional)"
              placeholder="e.g. Manual UPI payment verified / Support escalation"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedShop(null)}
                disabled={savingOverride}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={overrideAction === 'deactivate' ? 'danger' : 'primary'}
                isLoading={savingOverride}
                leftIcon={<ShieldCheck className="w-4 h-4" />}
              >
                Apply Override
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
