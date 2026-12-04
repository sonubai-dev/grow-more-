import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireSuperAdmin, setAdminCorsHeaders } from '../../lib/server/adminAuth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!setAdminCorsHeaders(res, 'GET,OPTIONS', req)) return;
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method Not Allowed' });

  const admin = await requireSuperAdmin(req, res);
  if (!admin) return;

  try {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.toLowerCase() : 'all';

    let webhookQuery = admin.adminClient
      .from('webhook_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (statusFilter === 'success' || statusFilter === 'failed') {
      webhookQuery = webhookQuery.eq('status', statusFilter);
    }

    const [webhookRes, auditRes] = await Promise.all([
      webhookQuery,
      admin.adminClient
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    if (webhookRes.error && webhookRes.error.code !== 'PGRST205') {
      throw new Error(webhookRes.error.message);
    }

    return res.status(200).json({
      webhookLogs: webhookRes.data || [],
      auditLogs: auditRes.data || [],
    });
  } catch (err: any) {
    console.error('[Admin Logs GET Error]:', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Failed to load webhook logs.' });
  }
}
