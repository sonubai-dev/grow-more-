import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  isBusinessPaidActive,
  logAdminAuditEvent,
  requireSuperAdmin,
  setAdminCorsHeaders,
} from '../../lib/server/adminAuth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!setAdminCorsHeaders(res, 'GET,POST,OPTIONS', req)) return;
  if (req.method === 'OPTIONS') return res.status(200).end();

  const admin = await requireSuperAdmin(req, res);
  if (!admin) return;

  const { adminClient } = admin;

  if (req.method === 'GET') {
    try {
      const [bizRes, fbRes] = await Promise.all([
        adminClient
          .from('businesses')
          .select('*')
          .order('created_at', { ascending: false }),
        adminClient.from('feedback').select('business_id'),
      ]);

      if (bizRes.error) throw new Error(bizRes.error.message);

      const reviewCounts = new Map<string, number>();
      (fbRes.data || []).forEach((row: any) => {
        if (row.business_id) {
          reviewCounts.set(row.business_id, (reviewCounts.get(row.business_id) || 0) + 1);
        }
      });

      const now = Date.now();
      const TRIAL_MS = 14 * 24 * 60 * 60 * 1000;

      const shops = (bizRes.data || []).map((row: any) => {
        const createdMs = row.created_at ? new Date(row.created_at).getTime() : now;
        const trialEndsAt = row.trial_ends_at || new Date(createdMs + TRIAL_MS).toISOString();
        const trialEndsMs = new Date(trialEndsAt).getTime();
        const paidActive = isBusinessPaidActive(row);
        const rawStatus = String(row.status || 'trial').toLowerCase();

        let filterCategory: 'paid' | 'free' | 'expired' = 'free';
        if (paidActive) {
          filterCategory = 'paid';
        } else if (
          rawStatus === 'suspended' ||
          rawStatus === 'cancelled' ||
          row.is_active === false ||
          (!isNaN(trialEndsMs) && trialEndsMs < now)
        ) {
          filterCategory = 'expired';
        }

        return {
          id: row.id,
          businessName: row.business_name || 'Unnamed Shop',
          ownerName: row.owner_name || '',
          email: row.email || '',
          phone: row.phone || '',
          slug: row.slug || '',
          plan: row.plan || 'starter',
          status: row.status || 'trial',
          isActive: row.is_active !== false,
          subscriptionId: row.subscription_id || null,
          referredBy: row.referred_by || null,
          totalReviews: reviewCounts.get(row.id) || 0,
          filterCategory,
          trialEndsAt,
          createdAt: row.created_at,
        };
      });

      return res.status(200).json({ shops });
    } catch (err: any) {
      console.error('[Admin Shops GET Error]:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to fetch shops.' });
    }
  }

  if (req.method === 'POST') {
    const { businessId, action, plan, reason } = req.body || {};
    if (!businessId || typeof businessId !== 'string') {
      return res.status(400).json({ error: 'Missing required businessId.' });
    }

    const validActions = new Set(['activate_pro', 'activate_starter', 'deactivate']);
    if (!validActions.has(action)) {
      return res.status(400).json({ error: 'Invalid manual override action.' });
    }

    try {
      let updatePayload: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };

      if (action === 'activate_pro') {
        updatePayload = {
          ...updatePayload,
          plan: plan === 'enterprise' ? 'enterprise' : 'growth',
          status: 'active',
          is_active: true,
        };
      } else if (action === 'activate_starter') {
        updatePayload = {
          ...updatePayload,
          plan: 'starter',
          status: 'active',
          is_active: true,
        };
      } else {
        updatePayload = {
          ...updatePayload,
          status: 'suspended',
          is_active: false,
        };
      }

      const { data: updated, error } = await adminClient
        .from('businesses')
        .update(updatePayload)
        .eq('id', businessId)
        .select('*')
        .single();

      if (error) throw new Error(error.message);

      await logAdminAuditEvent({
        adminClient,
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: 'manual_plan_override',
        targetType: 'business',
        targetId: businessId,
        details: {
          overrideAction: action,
          newPlan: updated.plan,
          newStatus: updated.status,
          isActive: updated.is_active,
          reason: typeof reason === 'string' ? reason.trim() : '',
        },
      });

      return res.status(200).json({ success: true, shop: updated });
    } catch (err: any) {
      console.error('[Admin Shops POST Error]:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to apply manual override.' });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
