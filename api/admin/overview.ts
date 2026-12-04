import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  estimatePlanMrrInr,
  isBusinessPaidActive,
  requireSuperAdmin,
  setAdminCorsHeaders,
} from '../../lib/server/adminAuth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!setAdminCorsHeaders(res, 'GET,OPTIONS', req)) return;
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method Not Allowed' });

  const admin = await requireSuperAdmin(req, res);
  if (!admin) return;

  if (req.query.verifyOnly === '1') {
    return res.status(200).json({
      authorized: true,
      email: admin.email,
      userId: admin.userId,
    });
  }

  try {
    const { adminClient } = admin;

    const [
      businessesRes,
      feedbackCountRes,
      clicksCountRes,
      partnersRes,
      payoutsRes,
    ] = await Promise.all([
      adminClient
        .from('businesses')
        .select('id, business_name, email, plan, status, is_active, subscription_id, referred_by, created_at')
        .order('created_at', { ascending: false }),
      adminClient.from('feedback').select('id', { count: 'exact', head: true }),
      adminClient.from('review_clicks').select('id', { count: 'exact', head: true }),
      adminClient.from('partners').select('id, full_name, email, referral_code, created_at'),
      adminClient
        .from('payout_requests')
        .select('id, partner_id, amount, upi_id, status, created_at, paid_at')
        .order('created_at', { ascending: false }),
    ]);

    if (businessesRes.error) throw new Error(businessesRes.error.message);

    const businesses = businessesRes.data || [];
    const partners = partnersRes.data || [];
    const payouts = payoutsRes.data || [];

    const partnerMap = new Map<string, any>();
    partners.forEach((p: any) => partnerMap.set(p.id, p));

    let paidShopsCount = 0;
    let freeShopsCount = 0;
    let estimatedMrrInr = 0;

    for (const biz of businesses) {
      if (isBusinessPaidActive(biz)) {
        paidShopsCount++;
        estimatedMrrInr += estimatePlanMrrInr(biz.plan);
      } else {
        freeShopsCount++;
      }
    }

    const pendingPayouts = payouts.filter((p: any) => p.status === 'pending');
    const pendingPayoutAmountInr = pendingPayouts.reduce(
      (sum: number, p: any) => sum + Number(p.amount || 0),
      0
    );

    const recentActivity: Array<{
      id: string;
      type: 'shop_signup' | 'paid_subscription' | 'payout_request';
      title: string;
      subtitle: string;
      amount?: number;
      createdAt: string;
    }> = [];

    businesses.slice(0, 8).forEach((biz: any) => {
      const paid = isBusinessPaidActive(biz);
      recentActivity.push({
        id: `biz_${biz.id}`,
        type: paid ? 'paid_subscription' : 'shop_signup',
        title: paid
          ? `${biz.business_name} — Paid Plan Active (${String(biz.plan || 'starter').toUpperCase()})`
          : `${biz.business_name} — New Shop Signup`,
        subtitle: biz.referred_by
          ? `${biz.email} • Referred by ${biz.referred_by}`
          : biz.email || 'No email',
        amount: paid ? estimatePlanMrrInr(biz.plan) : undefined,
        createdAt: biz.created_at,
      });
    });

    payouts.slice(0, 6).forEach((p: any) => {
      const partner = partnerMap.get(p.partner_id);
      recentActivity.push({
        id: `pay_${p.id}`,
        type: 'payout_request',
        title: `Payout Request (₹${p.amount}) — ${partner?.full_name || partner?.email || 'Partner'}`,
        subtitle: `UPI: ${p.upi_id} • Status: ${String(p.status).toUpperCase()}`,
        amount: Number(p.amount || 0),
        createdAt: p.created_at,
      });
    });

    recentActivity.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const totalReviews = feedbackCountRes.count || 0;
    const totalGoogleClicks = clicksCountRes.count || 0;

    return res.status(200).json({
      authorized: true,
      kpis: {
        totalShops: businesses.length,
        freeShopsCount,
        paidShopsCount,
        activePaidSubscriptions: paidShopsCount,
        estimatedMrrInr,
        totalReviews,
        totalQrScans: totalReviews + totalGoogleClicks,
        totalPartners: partners.length,
        pendingPayoutAmountInr,
        pendingPayoutCount: pendingPayouts.length,
      },
      recentActivity: recentActivity.slice(0, 12),
    });
  } catch (err: any) {
    console.error('[Admin Overview API Error]:', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Failed to load admin overview.' });
  }
}
