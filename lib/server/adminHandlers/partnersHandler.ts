import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  escapeHtml,
  logAdminAuditEvent,
  sendServerResendEmail,
  VerifiedAdminContext,
} from '../adminAuth.js';

export async function handleAdminPartners(
  req: VercelRequest,
  res: VercelResponse,
  admin: VerifiedAdminContext
) {
  const { adminClient } = admin;

  if (req.method === 'GET') {
    try {
      const [partnersRes, referralsRes, payoutsRes] = await Promise.all([
        adminClient
          .from('partners')
          .select('*')
          .order('created_at', { ascending: false }),
        adminClient
          .from('referrals')
          .select('*')
          .order('created_at', { ascending: false }),
        adminClient.from('payout_requests').select('partner_id, amount, status'),
      ]);

      if (partnersRes.error && partnersRes.error.code !== 'PGRST205') {
        throw new Error(partnersRes.error.message);
      }

      const rawPartners = partnersRes.data || [];
      const rawReferrals = referralsRes.data || [];
      const rawPayouts = payoutsRes.data || [];

      const partnerMap = new Map<string, any>();
      rawPartners.forEach((p: any) => partnerMap.set(p.id, p));

      const statsByPartner = new Map<string, { signups: number; paid: number; committed: number }>();
      rawReferrals.forEach((r: any) => {
        const cur = statsByPartner.get(r.partner_id) || { signups: 0, paid: 0, committed: 0 };
        cur.signups++;
        if (r.status === 'subscribed_paid') cur.paid++;
        statsByPartner.set(r.partner_id, cur);
      });

      rawPayouts.forEach((p: any) => {
        if (p.status === 'pending' || p.status === 'paid') {
          const cur = statsByPartner.get(p.partner_id) || { signups: 0, paid: 0, committed: 0 };
          cur.committed += Number(p.amount || 0);
          statsByPartner.set(p.partner_id, cur);
        }
      });

      const partners = rawPartners.map((p: any) => {
        const s = statsByPartner.get(p.id) || { signups: 0, paid: 0, committed: 0 };
        const totalEarned = Number(p.total_earned || 0);
        const pendingBalance = Math.max(0, Number(p.pending_payout ?? totalEarned - s.committed));
        return {
          id: p.id,
          userId: p.user_id,
          fullName: p.full_name || '',
          email: p.email || '',
          referralCode: p.referral_code,
          upiId: p.upi_id || null,
          totalSignups: s.signups,
          paidConversions: s.paid,
          totalEarned,
          pendingBalance,
          createdAt: p.created_at,
        };
      });

      const referrals = rawReferrals.map((r: any) => {
        const partner = partnerMap.get(r.partner_id);
        return {
          id: r.id,
          partnerId: r.partner_id,
          partnerName: partner?.full_name || '',
          partnerEmail: partner?.email || '',
          partnerCode: partner?.referral_code || '',
          referredBusinessId: r.referred_business_id || null,
          referredBusinessName: r.referred_business_name || 'New Business',
          status: r.status,
          commissionAmount: Number(r.commission_amount ?? 50),
          totalCommissionEarned: Number(
            r.total_commission_earned ?? (r.status === 'subscribed_paid' ? r.commission_amount ?? 50 : 0)
          ),
          rewardedMonthsCount: Number(
            r.rewarded_months_count ?? (r.status === 'subscribed_paid' ? 1 : 0)
          ),
          lastPlan: r.last_plan || null,
          creditedAt: r.credited_at || null,
          createdAt: r.created_at,
        };
      });

      return res.status(200).json({ partners, referrals });
    } catch (err: any) {
      console.error('[Admin Partners GET Error]:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to load partners & referrals.' });
    }
  }

  if (req.method === 'POST') {
    const { referralId, action } = req.body || {};
    if (!referralId || !['approve', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'Valid referralId and action (approve | reject) are required.' });
    }

    try {
      const { data: updatedReferral, error: rpcErr } = await adminClient.rpc(
        'admin_verify_and_credit_referral',
        {
          p_referral_id: referralId,
          p_action: action,
        }
      );

      if (rpcErr) {
        return res.status(400).json({ error: rpcErr.message });
      }

      await logAdminAuditEvent({
        adminClient,
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: action === 'approve' ? 'approve_referral' : 'reject_referral',
        targetType: 'referral',
        targetId: referralId,
        details: {
          partnerId: updatedReferral?.partner_id,
          status: updatedReferral?.status,
          commissionAmount: updatedReferral?.commission_amount,
        },
      });

      if (action === 'approve' && updatedReferral?.partner_id) {
        const { data: partnerRow } = await adminClient
          .from('partners')
          .select('email, full_name, total_earned, pending_payout')
          .eq('id', updatedReferral.partner_id)
          .maybeSingle();

        if (partnerRow?.email) {
          const appUrl = (process.env.APP_URL || 'https://zellonai.online').replace(/\/+$/, '');
          const earnedAmt = Number(updatedReferral.commission_amount ?? 50);
          const earnedStr = Number.isInteger(earnedAmt) ? `${earnedAmt}` : earnedAmt.toFixed(2);
          const monthNum = Number(updatedReferral.rewarded_months_count || 1);
          await sendServerResendEmail({
            to: partnerRow.email,
            subject: `🎉 You just earned ₹${earnedStr} on ZellonAI!`,
            html: `
              <div style="font-family: sans-serif; max-width: 560px; margin: 20px auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 14px;">
                <h2 style="color: #059669; margin-top: 0;">🎉 ₹${earnedStr} Commission Credited (Month ${monthNum}/5)!</h2>
                <p>Hi ${escapeHtml(partnerRow.full_name || 'Partner')},</p>
                <p>Your referral for <strong>${escapeHtml(updatedReferral.referred_business_name || 'a shop')}</strong> has been verified (Month ${monthNum} of 5) and credited with <strong>₹${earnedStr}</strong>.</p>
                <p><strong>Updated Balance:</strong> ₹${partnerRow.pending_payout} (Total Earned: ₹${partnerRow.total_earned})</p>
                <p style="margin-top: 20px;"><a href="${appUrl}/partner" style="background: #4f46e5; color: #fff; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">View Partner Dashboard →</a></p>
              </div>
            `,
            contextLabel: 'Admin Referral Approval Email',
          });
        }
      }

      return res.status(200).json({ success: true, referral: updatedReferral });
    } catch (err: any) {
      console.error('[Admin Partners POST Error]:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to update referral.' });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
