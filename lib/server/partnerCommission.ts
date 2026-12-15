export const MAX_RECURRING_COMMISSION_MONTHS = 5;
export const STARTER_FIXED_COMMISSION_INR = 50;
export const GROWTH_REVENUE_SHARE_RATE = 0.5;

export function normalizePlanName(plan?: string | null, amountPaidInr?: number | null): string {
  const raw = String(plan || '').trim().toLowerCase();
  if (raw.includes('enterprise')) return 'enterprise';
  if (raw.includes('growth') || raw.includes('499')) return 'growth';
  if (typeof amountPaidInr === 'number' && amountPaidInr >= 400) return 'growth';
  return 'starter';
}

/**
 * Computes partner commission per billing cycle:
 * - ₹99 Starter plan -> ₹50 flat
 * - ₹499 Growth (or any paid amount >= ₹400) -> 50% revenue share (e.g. ₹249.50 for ₹499)
 */
export function calculateRecurringPartnerCommission(
  plan?: string | null,
  amountPaidInr?: number | null
): number {
  const cleanPaid =
    typeof amountPaidInr === 'number' && Number.isFinite(amountPaidInr) && amountPaidInr > 0
      ? Number(amountPaidInr.toFixed(2))
      : null;

  if (cleanPaid !== null && cleanPaid >= 400) {
    return Number((cleanPaid * GROWTH_REVENUE_SHARE_RATE).toFixed(2));
  }

  const normalized = normalizePlanName(plan, cleanPaid);
  if (normalized === 'growth' || normalized === 'enterprise') {
    const base = cleanPaid ?? (normalized === 'enterprise' ? 1499 : 499);
    return Number((base * GROWTH_REVENUE_SHARE_RATE).toFixed(2));
  }

  return STARTER_FIXED_COMMISSION_INR;
}

/**
 * Extracts actual payment amount in INR from Razorpay webhook payload (Razorpay amounts are in paise).
 */
export function extractRazorpayPaymentAmountInr(
  payload: any,
  fallbackPlan?: string | null
): number {
  const paymentPaise = Number(payload?.payment?.entity?.amount ?? 0);
  if (Number.isFinite(paymentPaise) && paymentPaise > 0) {
    return Number((paymentPaise / 100).toFixed(2));
  }

  const invoicePaise = Number(
    payload?.invoice?.entity?.amount_paid ?? payload?.invoice?.entity?.amount ?? 0
  );
  if (Number.isFinite(invoicePaise) && invoicePaise > 0) {
    return Number((invoicePaise / 100).toFixed(2));
  }

  const orderPaise = Number(payload?.order?.entity?.amount ?? 0);
  if (Number.isFinite(orderPaise) && orderPaise > 0) {
    return Number((orderPaise / 100).toFixed(2));
  }

  return normalizePlanName(fallbackPlan) === 'growth' ? 499 : 99;
}

/**
 * Razorpay UPI AutoPay verification auth charges a refundable ₹1–₹5 token (100–500 paise)
 * during free trial mandate creation. These must NOT unlock paid partner commission.
 */
export function isMandateVerificationCharge(eventType: string, payload: any): boolean {
  const paymentPaise = Number(payload?.payment?.entity?.amount ?? 0);
  if (Number.isFinite(paymentPaise) && paymentPaise > 0 && paymentPaise < 5000) {
    return true;
  }

  if (eventType === 'subscription.authenticated') {
    const paidCount = Number(payload?.subscription?.entity?.paid_count ?? 0);
    if (!paymentPaise && paidCount === 0) {
      return true;
    }
  }

  return false;
}

/**
 * Derives a deterministic, unique Razorpay billing event identifier so duplicate
 * webhook deliveries for the same invoice/charge never credit commission twice.
 */
export function extractRazorpayUniquePaymentId(
  eventType: string,
  payload: any
): string | null {
  const paymentId = payload?.payment?.entity?.id;
  if (typeof paymentId === 'string' && paymentId.trim()) {
    return paymentId.trim();
  }

  const invoiceId = payload?.invoice?.entity?.id;
  if (typeof invoiceId === 'string' && invoiceId.trim()) {
    return invoiceId.trim();
  }

  const orderId = payload?.order?.entity?.id;
  if (typeof orderId === 'string' && orderId.trim()) {
    return orderId.trim();
  }

  const subEntity = payload?.subscription?.entity;
  if (subEntity?.id) {
    const cycleCount = Number(subEntity.paid_count || 1);
    return `${String(subEntity.id).trim()}_cycle_${cycleCount}`;
  }

  if (payload?.id) {
    return `${eventType}_${String(payload.id).trim()}`;
  }

  return null;
}

export function formatInrAmount(amount: number): string {
  const num = Number(amount || 0);
  return Number.isInteger(num) ? `${num}` : num.toFixed(2);
}
