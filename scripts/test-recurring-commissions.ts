import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateRecurringPartnerCommission,
  extractRazorpayPaymentAmountInr,
  extractRazorpayUniquePaymentId,
  isMandateVerificationCharge,
  MAX_RECURRING_COMMISSION_MONTHS,
} from '../lib/server/partnerCommission';
import { buildPartnerEarnedEmailContent } from '../api/razorpay/webhook';
import {
  calculateCommissionForPlan,
  formatPartnerCurrency,
} from '../src/services/partnerService';

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

test('Case 1: Month 1 ₹99 Starter credits exact ₹50', () => {
  assert.equal(calculateRecurringPartnerCommission('starter', 99), 50);
  assert.equal(calculateCommissionForPlan('starter', 99), 50);
});

test('Case 2: Month 1 ₹499 Growth credits exact 50% revenue share (₹249.50)', () => {
  assert.equal(calculateRecurringPartnerCommission('growth', 499), 249.5);
  assert.equal(calculateRecurringPartnerCommission('starter', 499), 249.5);
  assert.equal(calculateCommissionForPlan('growth', 499), 249.5);
  assert.equal(formatPartnerCurrency(249.5), '249.50');
});

test('Case 3: Plan switch ₹99 (Month 1) -> ₹499 (Months 2-5) evaluates dynamically per billing cycle', () => {
  const cycles = [
    { month: 1, plan: 'starter', paid: 99 },
    { month: 2, plan: 'growth', paid: 499 },
    { month: 3, plan: 'growth', paid: 499 },
    { month: 4, plan: 'growth', paid: 499 },
    { month: 5, plan: 'growth', paid: 499 },
    { month: 6, plan: 'growth', paid: 499 }, // Capped!
  ];

  let totalEarned = 0;
  let rewardedMonths = 0;

  for (const cycle of cycles) {
    if (rewardedMonths >= MAX_RECURRING_COMMISSION_MONTHS) {
      continue;
    }
    rewardedMonths++;
    totalEarned = Number(
      (totalEarned + calculateRecurringPartnerCommission(cycle.plan, cycle.paid)).toFixed(2)
    );
  }

  assert.equal(rewardedMonths, 5);
  assert.equal(totalEarned, 50 + 249.5 * 4);
});

test('Case 4: Razorpay payload amount & UPI ₹5 AutoPay verification auth protection', () => {
  // ₹5 trial AutoPay mandate verification (500 paise) must be flagged & skipped
  assert.equal(
    isMandateVerificationCharge('payment.captured', { payment: { entity: { id: 'pay_auth', amount: 500 } } }),
    true
  );
  // ₹0 subscription.authenticated with paid_count=0 skipped
  assert.equal(
    isMandateVerificationCharge('subscription.authenticated', { subscription: { entity: { id: 'sub_1', paid_count: 0 } } }),
    true
  );
  // Real ₹99 (9900 paise) or ₹499 (49900 paise) charge allowed
  assert.equal(
    isMandateVerificationCharge('subscription.charged', { payment: { entity: { id: 'pay_99', amount: 9900 } } }),
    false
  );
  assert.equal(
    extractRazorpayPaymentAmountInr({ payment: { entity: { amount: 49900 } } }, 'growth'),
    499
  );
});

test('Case 5: Duplicate webhook events map deterministically to the same payment/invoice key', () => {
  const payKey1 = extractRazorpayUniquePaymentId('payment.captured', {
    payment: { entity: { id: 'pay_M2_XYZ' } },
    subscription: { entity: { id: 'sub_1', paid_count: 2 } },
  });
  const payKey2 = extractRazorpayUniquePaymentId('subscription.charged', {
    payment: { entity: { id: 'pay_M2_XYZ' } },
    subscription: { entity: { id: 'sub_1', paid_count: 2 } },
  });
  assert.equal(payKey1, 'pay_M2_XYZ');
  assert.equal(payKey1, payKey2);
});

test('Case 6: Recurring email template renders dynamic ₹249.50 amount & Month 2/5 progress', () => {
  const email = buildPartnerEarnedEmailContent({
    partnerName: 'Rahul',
    shopName: 'Urban Cafe',
    commissionAmount: 249.5,
    monthNumber: 2,
    plan: 'growth',
    availableBalance: 299.5,
    totalEarned: 299.5,
  });

  assert.equal(email.subject, '🎉 You just earned ₹249.50 on ZellonAI! (Month 2/5)');
  assert.ok(email.html.includes('Month 2 of 5'));
  assert.ok(email.html.includes('₹249.50'));
  assert.ok(email.html.includes('Growth Plan'));
});

test('Case 7: Migration 005 is strictly non-destructive & backfills legacy referrals cleanly', () => {
  const sql = fs.readFileSync(
    path.resolve('supabase/migrations/005_recurring_5month_partner_commissions.sql'),
    'utf8'
  );
  const lower = sql.toLowerCase();
  assert.equal(lower.includes('drop table'), false, 'Migration must NEVER drop tables');
  assert.equal(lower.includes('truncate '), false, 'Migration must NEVER truncate tables');
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS rewarded_months_count'));
  assert.ok(sql.includes('partner_commission_ledger'));
  assert.ok(sql.includes('idx_partner_ledger_rzp_event'));
  assert.ok(sql.includes('idx_partner_ledger_ref_month'));
  assert.ok(sql.includes("WHERE r.status = 'subscribed_paid'") && sql.includes('r.rewarded_months_count = 0'));
});

console.log(`\nRecurring 5-Month Partner Commission Tests Passed: ${passed}`);
