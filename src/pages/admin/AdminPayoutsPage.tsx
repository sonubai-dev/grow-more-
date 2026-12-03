import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wallet,
  Copy,
  Check,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Send,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import {
  adminApiService,
  AdminForbiddenError,
  AdminPayoutRow,
} from '../../services/adminApiService';
import { useToast } from '../../context/ToastContext';

type PayoutFilter = 'all' | 'pending' | 'paid';

export const AdminPayoutsPage: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [payouts, setPayouts] = useState<AdminPayoutRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<PayoutFilter>('pending');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Mark as Paid modal state
  const [selectedPayout, setSelectedPayout] = useState<AdminPayoutRow | null>(null);
  const [utrNumber, setUtrNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadPayouts = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await adminApiService.getPayouts();
      setPayouts(res.payouts || []);
    } catch (err: any) {
      if (err instanceof AdminForbiddenError) {
        navigate('/', { replace: true });
        return;
      }
      const msg = err?.message || 'Failed to load payout requests.';
      setErrorMsg(msg);
      addToast('error', msg);
    } finally {
      setLoading(false);
    }
  }, [addToast, navigate]);

  useEffect(() => {
    loadPayouts();
  }, [loadPayouts]);

  const counts = useMemo(() => {
    return {
      all: payouts.length,
      pending: payouts.filter((p) => p.status === 'pending').length,
      paid: payouts.filter((p) => p.status === 'paid').length,
    };
  }, [payouts]);

  const filteredPayouts = useMemo(() => {
    if (filter === 'all') return payouts;
    return payouts.filter((p) => p.status === filter);
  }, [payouts, filter]);

  const handleCopyUpi = async (row: AdminPayoutRow) => {
    try {
      await navigator.clipboard.writeText(row.upiId);
      setCopiedId(row.id);
      addToast('success', `Copied UPI ID: ${row.upiId}`);
      setTimeout(() => {
        setCopiedId((prev) => (prev === row.id ? null : prev));
      }, 2000);
    } catch {
      addToast('error', 'Unable to copy UPI ID automatically.');
    }
  };

  const handleMarkPaidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPayout) return;
    const cleanUtr = utrNumber.trim();
    if (cleanUtr.length < 4) {
      addToast('error', 'Please enter a valid UPI Transaction ID / UTR number (min 4 chars).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await adminApiService.markPayoutPaid({
        payoutRequestId: selectedPayout.id,
        utrNumber: cleanUtr,
      });
      addToast(
        'success',
        res.emailSent
          ? `Payout marked as Paid (UTR: ${cleanUtr}) and confirmation email sent!`
          : `Payout marked as Paid (UTR: ${cleanUtr}).`
      );
      setSelectedPayout(null);
      setUtrNumber('');
      await loadPayouts();
    } catch (err: any) {
      if (err instanceof AdminForbiddenError) {
        navigate('/', { replace: true });
        return;
      }
      addToast('error', err?.message || 'Failed to mark payout as paid.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="admin-payouts-page" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            UPI Payout Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Copy partner UPI IDs, transfer payouts manually, record UTR numbers, and send confirmation emails.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
          onClick={loadPayouts}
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
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'pending', label: `Pending (${counts.pending})` },
              { id: 'paid', label: `Paid (${counts.paid})` },
              { id: 'all', label: `All Requests (${counts.all})` },
            ] as Array<{ id: PayoutFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[880px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Partner</th>
                <th className="py-3.5 px-4">UPI ID</th>
                <th className="py-3.5 px-4">Requested Amount</th>
                <th className="py-3.5 px-4">Requested Date</th>
                <th className="py-3.5 px-4">Status / UTR</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Loading payout requests...
                  </td>
                </tr>
              ) : filteredPayouts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No {filter === 'all' ? '' : filter} payout requests found.
                  </td>
                </tr>
              ) : (
                filteredPayouts.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                          <Wallet className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">{row.partnerName}</div>
                          <div className="text-xs text-slate-500">
                            {row.partnerEmail || 'No email'}{' '}
                            {row.referralCode ? `• ${row.referralCode}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="inline-flex items-center gap-2 bg-slate-100 px-2.5 py-1 rounded-lg">
                        <span className="font-mono text-xs text-slate-800">{row.upiId}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyUpi(row)}
                          className="text-slate-500 hover:text-indigo-600 transition-colors cursor-pointer"
                          title="Copy UPI ID"
                        >
                          {copiedId === row.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      ₹{row.amount.toLocaleString('en-IN')}
                    </td>

                    <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {row.createdAt
                        ? new Date(row.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </td>

                    <td className="py-3.5 px-4">
                      {row.status === 'paid' ? (
                        <div>
                          <Badge variant="success" size="sm">
                            PAID
                          </Badge>
                          {row.utrNumber && (
                            <div className="text-[11px] font-mono text-slate-500 mt-1">
                              UTR: {row.utrNumber}
                            </div>
                          )}
                        </div>
                      ) : (
                        <Badge variant="warning" size="sm">
                          PENDING PAYMENT
                        </Badge>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {row.status === 'pending' ? (
                        <Button
                          size="sm"
                          variant="primary"
                          leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          onClick={() => {
                            setSelectedPayout(row);
                            setUtrNumber('');
                          }}
                        >
                          Mark as Paid
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {row.paidAt
                            ? `Paid ${new Date(row.paidAt).toLocaleDateString('en-IN')}`
                            : 'Settled'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Mark as Paid Modal */}
      <Modal
        isOpen={!!selectedPayout}
        onClose={() => !submitting && setSelectedPayout(null)}
        title="Confirm UPI Payout Settlement"
        description={
          selectedPayout
            ? `Record the UTR / UPI Transaction Reference for ${selectedPayout.partnerName}'s ₹${selectedPayout.amount} payout.`
            : ''
        }
        maxWidth="md"
      >
        {selectedPayout && (
          <form onSubmit={handleMarkPaidSubmit} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
              <div className="flex justify-between">
                <span>Partner:</span>
                <strong className="text-slate-900">{selectedPayout.partnerName}</strong>
              </div>
              <div className="flex justify-between">
                <span>UPI ID:</span>
                <strong className="font-mono text-slate-900">{selectedPayout.upiId}</strong>
              </div>
              <div className="flex justify-between">
                <span>Amount Paid:</span>
                <strong className="text-emerald-700 text-sm">
                  ₹{selectedPayout.amount.toLocaleString('en-IN')}
                </strong>
              </div>
            </div>

            <Input
              id="payout-utr-input"
              label="UPI Transaction ID / UTR Number"
              placeholder="e.g. 429188271904"
              value={utrNumber}
              onChange={(e) => setUtrNumber(e.target.value)}
              required
              helperText="We'll deduct this amount from pending_payout and email this UTR to the partner via Resend."
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedPayout(null)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="success"
                isLoading={submitting}
                leftIcon={<Send className="w-4 h-4" />}
              >
                Mark Paid & Email Partner
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
