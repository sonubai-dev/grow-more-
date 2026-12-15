import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  IndianRupee,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import {
  adminApiService,
  AdminForbiddenError,
  AdminPartnerRow,
  AdminReferralRow,
} from '../../services/adminApiService';
import { useToast } from '../../context/ToastContext';

export const AdminPartnersPage: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [partners, setPartners] = useState<AdminPartnerRow[]>([]);
  const [referrals, setReferrals] = useState<AdminReferralRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'partners' | 'referrals'>('partners');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await adminApiService.getPartnersAndReferrals();
      setPartners(res.partners || []);
      setReferrals(res.referrals || []);
    } catch (err: any) {
      if (err instanceof AdminForbiddenError) {
        navigate('/', { replace: true });
        return;
      }
      const msg = err?.message || 'Failed to load partners and referrals.';
      setErrorMsg(msg);
      addToast('error', msg);
    } finally {
      setLoading(false);
    }
  }, [addToast, navigate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredPartners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return partners;
    return partners.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.referralCode.toLowerCase().includes(q) ||
        (p.upiId || '').toLowerCase().includes(q)
    );
  }, [partners, searchQuery]);

  const filteredReferrals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return referrals;
    return referrals.filter(
      (r) =>
        r.partnerName.toLowerCase().includes(q) ||
        r.partnerEmail.toLowerCase().includes(q) ||
        r.partnerCode.toLowerCase().includes(q) ||
        r.referredBusinessName.toLowerCase().includes(q) ||
        (r.referredBusinessId || '').toLowerCase().includes(q)
    );
  }, [referrals, searchQuery]);

  const handleReferralAction = async (
    referral: AdminReferralRow,
    action: 'approve' | 'reject'
  ) => {
    const confirmText =
      action === 'approve'
        ? `Approve & credit the next recurring cycle (${Math.min(5, (referral.rewardedMonthsCount || 0) + 1)}/5) to ${referral.partnerName || referral.partnerEmail || referral.partnerCode}?`
        : `Reject this referral (${referral.referredBusinessName})?`;

    if (!window.confirm(confirmText)) return;

    setProcessingId(referral.id);
    try {
      await adminApiService.verifyOrRejectReferral({
        referralId: referral.id,
        action,
      });
      addToast(
        'success',
        action === 'approve'
          ? 'Referral billing cycle approved and partner commission credited!'
          : 'Referral marked as rejected.'
      );
      await loadData();
    } catch (err: any) {
      if (err instanceof AdminForbiddenError) {
        navigate('/', { replace: true });
        return;
      }
      addToast('error', err?.message || 'Failed to process referral action.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div id="admin-partners-page" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Partners & Referrals Verification
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Audit student referral conversions, verify ₹50 commissions, or reject fraudulent signups.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
          onClick={loadData}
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="w-full sm:max-w-sm">
            <Input
              placeholder="Search partner, code, UPI ID, or referred shop..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('partners')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'partners'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Student Partners ({partners.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('referrals')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'referrals'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Referrals Audit ({referrals.length})
            </button>
          </div>
        </div>
      </Card>

      {activeTab === 'partners' ? (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Partner</th>
                  <th className="py-3.5 px-4">Referral Code</th>
                  <th className="py-3.5 px-4">UPI ID</th>
                  <th className="py-3.5 px-4">Signups</th>
                  <th className="py-3.5 px-4">Paid Conversions</th>
                  <th className="py-3.5 px-4">Total Earned</th>
                  <th className="py-3.5 px-4">Pending Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      Loading partners...
                    </td>
                  </tr>
                ) : filteredPartners.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      No partners found.
                    </td>
                  </tr>
                ) : (
                  filteredPartners.map((partner) => (
                    <tr key={partner.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                            <Users className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {partner.fullName || 'Student Partner'}
                            </div>
                            <div className="text-xs text-slate-500">{partner.email}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <Badge variant="info" size="sm">
                          {partner.referralCode}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                        {partner.upiId || <span className="text-slate-400">Not set</span>}
                      </td>

                      <td className="py-3.5 px-4 font-medium text-slate-800">
                        {partner.totalSignups}
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-emerald-700">
                        {partner.paidConversions}
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        ₹{partner.totalEarned.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3.5 px-4 font-bold text-indigo-700">
                        ₹{partner.pendingBalance.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Partner</th>
                  <th className="py-3.5 px-4">Referred Shop</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Commission</th>
                  <th className="py-3.5 px-4">Created Date</th>
                  <th className="py-3.5 px-4 text-right">Backend Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Loading referrals...
                    </td>
                  </tr>
                ) : filteredReferrals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No referrals found.
                    </td>
                  </tr>
                ) : (
                  filteredReferrals.map((ref) => (
                    <tr key={ref.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">
                          {ref.partnerName || ref.partnerEmail || 'Partner'}
                        </div>
                        <div className="text-xs text-slate-500 font-mono">
                          Code: {ref.partnerCode || '—'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{ref.referredBusinessName}</div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {ref.referredBusinessId || 'No business ID'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <Badge
                            variant={
                              ref.status === 'subscribed_paid'
                                ? 'success'
                                : ref.status === 'rejected'
                                ? 'danger'
                                : 'warning'
                            }
                            size="sm"
                          >
                            {ref.status === 'subscribed_paid'
                              ? `Paid • Month ${Math.min(5, ref.rewardedMonthsCount || 1)}/5`
                              : ref.status === 'rejected'
                              ? 'Rejected'
                              : 'Signed Up (0/5)'}
                          </Badge>
                          {ref.lastPlan && (
                            <div className="text-[11px] text-slate-500 capitalize">
                              Plan: {ref.lastPlan}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        <span className="inline-flex items-center">
                          <IndianRupee className="w-3.5 h-3.5 mr-0.5" />
                          {ref.totalCommissionEarned ?? ref.commissionAmount}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {ref.createdAt
                          ? new Date(ref.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {(ref.rewardedMonthsCount ?? (ref.status === 'subscribed_paid' ? 1 : 0)) < 5 &&
                            ref.status !== 'rejected' && (
                              <Button
                                size="sm"
                                variant="success"
                                leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                                isLoading={processingId === ref.id}
                                disabled={processingId !== null}
                                onClick={() => handleReferralAction(ref, 'approve')}
                              >
                                Credit Month{' '}
                                {(ref.rewardedMonthsCount ?? (ref.status === 'subscribed_paid' ? 1 : 0)) + 1}
                                /5
                              </Button>
                            )}

                          {ref.status === 'signed_up' && (
                            <Button
                              size="sm"
                              variant="danger"
                              leftIcon={<XCircle className="w-3.5 h-3.5" />}
                              isLoading={processingId === ref.id}
                              disabled={processingId !== null}
                              onClick={() => handleReferralAction(ref, 'reject')}
                            >
                              Reject
                            </Button>
                          )}

                          {(ref.rewardedMonthsCount ?? 0) >= 5 && (
                            <span className="text-xs font-medium text-emerald-700">
                              Completed (5/5)
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
