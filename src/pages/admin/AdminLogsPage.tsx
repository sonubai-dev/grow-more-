import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  RefreshCw,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  adminApiService,
  AdminAuditLogRow,
  AdminForbiddenError,
  AdminWebhookLogRow,
} from '../../services/adminApiService';
import { useToast } from '../../context/ToastContext';

type LogStatusFilter = 'all' | 'success' | 'failed';

export const AdminLogsPage: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [webhookLogs, setWebhookLogs] = useState<AdminWebhookLogRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<LogStatusFilter>('all');
  const [activeTab, setActiveTab] = useState<'webhooks' | 'audit'>('webhooks');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await adminApiService.getLogs(statusFilter);
      setWebhookLogs(res.webhookLogs || []);
      setAuditLogs(res.auditLogs || []);
    } catch (err: any) {
      if (err instanceof AdminForbiddenError) {
        navigate('/', { replace: true });
        return;
      }
      const msg = err?.message || 'Failed to load Razorpay webhook logs.';
      setErrorMsg(msg);
      addToast('error', msg);
    } finally {
      setLoading(false);
    }
  }, [addToast, navigate, statusFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div id="admin-logs-page" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Razorpay Webhook & Audit Logs
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Verify every Razorpay payment, subscription activation, partner commission trigger, and admin override.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
          onClick={loadLogs}
          isLoading={loading}
        >
          Refresh Logs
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
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('webhooks')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'webhooks'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Razorpay Webhooks ({webhookLogs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('audit')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'audit'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Admin Audit Trail ({auditLogs.length})
            </button>
          </div>

          {activeTab === 'webhooks' && (
            <div className="flex items-center gap-2">
              {(['all', 'success', 'failed'] as LogStatusFilter[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>

      {activeTab === 'webhooks' ? (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Timestamp</th>
                  <th className="py-3.5 px-4">Event Type</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Error Message</th>
                  <th className="py-3.5 px-4 text-right">Payload</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Loading webhook logs...
                    </td>
                  </tr>
                ) : webhookLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      No Razorpay webhook events logged yet.
                    </td>
                  </tr>
                ) : (
                  webhookLogs.map((log) => {
                    const isExpanded = expandedId === log.id;
                    return (
                      <React.Fragment key={log.id}>
                        <tr className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                            {new Date(log.created_at).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-slate-800">
                              <Activity className="w-3.5 h-3.5 text-indigo-500" />
                              {log.event_type}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <Badge
                              variant={log.status === 'success' ? 'success' : 'danger'}
                              size="sm"
                            >
                              {log.status.toUpperCase()}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-rose-600 max-w-xs truncate">
                            {log.error_message || <span className="text-slate-400">—</span>}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              rightIcon={
                                isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )
                              }
                              onClick={() => setExpandedId(isExpanded ? null : log.id)}
                            >
                              {isExpanded ? 'Hide JSON' : 'Inspect JSON'}
                            </Button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-slate-950 text-slate-100">
                            <td colSpan={5} className="p-4">
                              <pre className="text-xs font-mono overflow-x-auto max-h-80 leading-relaxed">
                                {JSON.stringify(log.payload || {}, null, 2)}
                              </pre>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Timestamp</th>
                  <th className="py-3.5 px-4">Admin</th>
                  <th className="py-3.5 px-4">Action</th>
                  <th className="py-3.5 px-4">Target</th>
                  <th className="py-3.5 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Loading audit logs...
                    </td>
                  </tr>
                ) : auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      No admin actions recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(row.created_at).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-800 font-medium">
                        {row.admin_email}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant="info" size="sm">
                          <ShieldCheck className="w-3 h-3 mr-1 inline" />
                          {row.action}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-slate-600">
                        {row.target_type}:{row.target_id}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-slate-500 max-w-md truncate">
                        {row.details ? JSON.stringify(row.details) : '—'}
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
