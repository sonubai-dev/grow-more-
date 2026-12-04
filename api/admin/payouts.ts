import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  escapeHtml,
  logAdminAuditEvent,
  requireSuperAdmin,
  sendServerResendEmail,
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
      const [payoutsRes, partnersRes] = await Promise.all([
        adminClient
          .from('payout_requests')
          .select('*')
          .order('created_at', { ascending: false }),
        adminClient.from('partners').select('id, full_name, email, referral_code'),
      ]);

      if (payoutsRes.error && payoutsRes.error.code !== 'PGRST205') {
        throw new Error(payoutsRes.error.message);
      }

      const partnerMap = new Map<string, any>();
      (partnersRes.data || []).forEach((p: any) => partnerMap.set(p.id, p));

      const payouts = (payoutsRes.data || []).map((row: any) => {
        const partner = partnerMap.get(row.partner_id);
        return {
          id: row.id,
          partnerId: row.partner_id,
          partnerName: partner?.full_name || 'Partner',
          partnerEmail: partner?.email || '',
          referralCode: partner?.referral_code || '',
          upiId: row.upi_id,
          amount: Number(row.amount || 0),
          status: row.status,
          utrNumber: row.utr_number || null,
          createdAt: row.created_at,
          paidAt: row.paid_at || null,
        };
      });

      return res.status(200).json({ payouts });
    } catch (err: any) {
      console.error('[Admin Payouts GET Error]:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to load payout requests.' });
    }
  }

  if (req.method === 'POST') {
    const { payoutRequestId, utrNumber } = req.body || {};
    const cleanUtr = typeof utrNumber === 'string' ? utrNumber.trim() : '';

    if (!payoutRequestId || cleanUtr.length < 4) {
      return res.status(400).json({
        error: 'Valid payoutRequestId and UPI Transaction ID / UTR number (min 4 chars) are required.',
      });
    }

    try {
      const { data: rpcRows, error: rpcErr } = await adminClient.rpc('admin_mark_payout_paid', {
        p_payout_id: payoutRequestId,
        p_utr_number: cleanUtr,
      });

      if (rpcErr) {
        return res.status(400).json({ error: rpcErr.message });
      }

      const settled = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
      if (!settled) {
        return res.status(404).json({ error: 'Payout request not found.' });
      }

      await logAdminAuditEvent({
        adminClient,
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: 'mark_payout_paid',
        targetType: 'payout_request',
        targetId: payoutRequestId,
        details: {
          partnerId: settled.partner_id,
          amount: settled.amount,
          upiId: settled.upi_id,
          utrNumber: settled.utr_number,
        },
      });

      let emailSent = false;
      if (settled.partner_email) {
        const appUrl = (process.env.APP_URL || 'https://zellonai.online').replace(/\/+$/, '');
        const emailResult = await sendServerResendEmail({
          to: settled.partner_email,
          subject: `✅ Payout Sent: ₹${settled.amount} Credited to ${settled.upi_id}`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 24px auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
              <div style="background: linear-gradient(135deg, #059669 0%, #10b981 100%); padding: 26px 24px; text-align: center; color: #fff;">
                <h1 style="margin: 0; font-size: 21px; font-weight: 800;">✅ UPI Payout Completed!</h1>
                <p style="margin: 6px 0 0; font-size: 13px; color: #d1fae5;">ZellonAI Partner Payout Confirmation</p>
              </div>
              <div style="padding: 26px 24px; color: #1e293b;">
                <p style="margin: 0 0 12px; font-size: 15px;">Hi <strong>${escapeHtml(settled.partner_name || 'Partner')}</strong>,</p>
                <p style="margin: 0 0 18px; font-size: 14px; color: #475569; line-height: 1.6;">
                  Your partner payout of <strong>₹${settled.amount}</strong> has been transferred via UPI.
                </p>
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
                  <div style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px;">
                    <span style="color: #64748b;">Amount Paid</span>
                    <strong style="color: #059669;">₹${settled.amount}</strong>
                  </div>
                  <div style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px;">
                    <span style="color: #64748b;">UPI ID</span>
                    <strong style="font-family: monospace;">${escapeHtml(settled.upi_id)}</strong>
                  </div>
                  <div style="display: flex; justify-content: space-between; padding: 6px 0; font-size: 14px;">
                    <span style="color: #64748b;">UTR / Transaction ID</span>
                    <strong style="font-family: monospace; color: #4f46e5;">${escapeHtml(settled.utr_number)}</strong>
                  </div>
                </div>
                <div style="text-align: center;">
                  <a href="${appUrl}/partner" style="display: inline-block; background: #4f46e5; color: #fff; padding: 12px 24px; border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 14px;">
                    View Partner Dashboard →
                  </a>
                </div>
              </div>
            </div>
          `,
          contextLabel: 'Admin Payout Paid Confirmation',
        });
        emailSent = emailResult.success;
      }

      return res.status(200).json({
        success: true,
        payout: settled,
        emailSent,
      });
    } catch (err: any) {
      console.error('[Admin Payouts POST Error]:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to mark payout as paid.' });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
