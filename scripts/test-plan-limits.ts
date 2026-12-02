import {
  calculateTrialStatus,
  formatEmailPlanLabel,
  formatPlanName,
  getPlanLocationLimit,
  hasActiveSubscription,
  hasLowRatingEmailAlerts,
} from '../src/lib/trialHelper';
import {
  sendNegativeReviewAlert,
  sendSubscriptionSuccessEmail,
  sendWelcomeEmail,
} from '../src/services/emailService';

function assertPass(condition: boolean, label: string) {
  if (!condition) {
    console.error(`${label}: ✗ FAIL`);
    process.exitCode = 1;
  } else {
    console.log(`${label}: ✓ PASS`);
  }
}

async function main() {
  console.log('--- Testing Plan & Trial Helper Logic ---');

  // Test 1: Real production business Solita with plan: 'starter' and status: 'active'
  const solitaBiz: any = {
    id: 'c4654b8b-a03d-4578-ab44-0fba4576963d',
    name: 'Solita',
    plan: 'starter',
    status: 'active',
    created_at: '2026-11-20T05:14:13.171261Z',
  };

  const solitaStatus = calculateTrialStatus(solitaBiz);
  assertPass(hasActiveSubscription(solitaBiz) === true, 'Test 1 - Solita hasActiveSubscription');
  assertPass(solitaStatus.isActiveSubscription === true, 'Test 1 - Solita isActiveSubscription');
  assertPass(solitaStatus.isTrial === false, 'Test 1 - Solita isTrial (false for active paid account)');
  assertPass(formatPlanName(solitaBiz.plan) === 'Starter (₹99)', 'Test 1 - Solita formatPlanName');
  assertPass(hasLowRatingEmailAlerts(solitaBiz) === false, 'Test 1 - Solita (₹99 Starter) disables low-rating email alerts');

  // Test 2: Fresh signup in 14-day free trial (status: 'trial')
  const newSignupBiz: any = {
    id: 'biz_new',
    name: 'New Shop',
    plan: 'starter',
    status: 'trial',
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), // Day 3 of 14
  };
  const trialStatus = calculateTrialStatus(newSignupBiz);
  assertPass(trialStatus.isTrial === true, 'Test 2 - Trial User isTrial');
  assertPass(trialStatus.isActiveSubscription === false, 'Test 2 - Trial User isActiveSubscription');
  assertPass(hasLowRatingEmailAlerts(newSignupBiz) === false, 'Test 2 - Trial User disables low-rating email alerts');
  assertPass(hasLowRatingEmailAlerts({ ...newSignupBiz, plan: 'growth' }) === false, 'Test 2 - Unpurchased Growth trial disables low-rating email alerts');
  console.log(`Test 2 - Countdown: Day ${trialStatus.dayNumber} of 14, ${trialStatus.daysRemaining} days left`);

  // Test 3: Growth plan with active subscription
  const growthBiz: any = {
    id: 'biz_growth',
    name: 'Growth Biz',
    plan: 'growth',
    status: 'active',
  };
  const growthStatus = calculateTrialStatus(growthBiz);
  assertPass(growthStatus.isActiveSubscription === true, 'Test 3 - Growth isActiveSubscription');
  assertPass(formatPlanName(growthBiz.plan) === 'Growth (₹499)', 'Test 3 - Growth formatPlanName');
  assertPass(getPlanLocationLimit(growthBiz.plan) === 3, 'Test 3 - Growth location limit (Max 3)');
  assertPass(hasLowRatingEmailAlerts(growthBiz) === true, 'Test 3 - Growth (₹499 Active) enables low-rating email alerts');
  assertPass(hasLowRatingEmailAlerts({ ...growthBiz, status: 'cancelled' }) === false, 'Test 3 - Cancelled Growth disables low-rating email alerts');

  // Test 4: Enterprise plan & email labels
  assertPass(formatPlanName('enterprise') === 'Enterprise (Coming Soon)', 'Test 4 - Enterprise Coming Soon format');
  assertPass(formatEmailPlanLabel('starter') === 'Starter (₹99)', 'Test 4 - Email label for Starter');
  assertPass(formatEmailPlanLabel('growth') === 'Growth (₹499)', 'Test 4 - Email label for Growth');
  assertPass(formatEmailPlanLabel('enterprise') === 'Enterprise Plan', 'Test 4 - Email label for Enterprise');

  // Test 5: Email service plan gating & subject labels (mocking global fetch)
  const sentPayloads: Array<{ url: string; body: any }> = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (url: any, init?: any) => {
    const body = init?.body ? JSON.parse(init.body) : {};
    sentPayloads.push({ url: String(url), body });
    return {
      ok: true,
      status: 200,
      json: async () => ({ id: `mock_${sentPayloads.length}` }),
    } as any;
  }) as any;

  try {
    // Starter ₹99 must NOT dispatch negative review alert email
    const starterAlertRes = await sendNegativeReviewAlert({
      to: 'help.solita@gmail.com',
      businessName: 'Solita',
      rating: 3,
      comment: 'Slow service',
      plan: 'starter',
      status: 'active',
    });
    assertPass(starterAlertRes.success === false && sentPayloads.length === 0, 'Test 5a - Starter (₹99) blocks sendNegativeReviewAlert (0 emails)');

    // Trial status must NOT dispatch negative review alert email
    const trialAlertRes = await sendNegativeReviewAlert({
      to: 'help.solita@gmail.com',
      businessName: 'Solita',
      rating: 2,
      comment: 'Wait time',
      plan: 'growth',
      status: 'trial',
    });
    assertPass(trialAlertRes.success === false && sentPayloads.length === 0, 'Test 5b - Trial status blocks sendNegativeReviewAlert (0 emails)');

    // Active Growth ₹499 sends exactly 1 email with dynamic [Growth (₹499)] label
    const growthAlertRes = await sendNegativeReviewAlert({
      to: 'owner@growth.com',
      businessName: 'Growth Dental',
      rating: 3,
      comment: 'Long wait',
      plan: 'growth',
      status: 'active',
    });
    assertPass(
      growthAlertRes.success === true &&
        sentPayloads.length === 1 &&
        sentPayloads[0].body.subject.includes('[Growth (₹499)]') &&
        !sentPayloads[0].body.subject.includes('[499 Premium Plan]'),
      'Test 5c - Active Growth (₹499) sends 1 email with [Growth (₹499)] label'
    );

    // Welcome email (allowed on ₹99 signup) should not falsely claim instant low-rating emails
    await sendWelcomeEmail({
      to: 'help.solita@gmail.com',
      ownerName: 'Sonu',
      businessName: 'Solita',
      slug: 'solita',
    });
    assertPass(
      sentPayloads.length === 2 &&
        !sentPayloads[1].body.html.includes('emailed instantly to you'),
      'Test 5d - Welcome email sent cleanly without false alert promise'
    );

    // Payment confirmation emails preserve Starter (₹99) & Growth (₹499) names
    await sendSubscriptionSuccessEmail({
      to: 'help.solita@gmail.com',
      ownerName: 'Sonu',
      planName: 'starter',
      amount: '₹99 / month',
      businessName: 'Solita',
    });
    assertPass(
      sentPayloads.length === 3 &&
        sentPayloads[2].body.subject.includes('Starter (₹99)'),
      'Test 5e - Payment confirmation shows Starter (₹99)'
    );

    await sendSubscriptionSuccessEmail({
      to: 'owner@growth.com',
      ownerName: 'Owner',
      planName: 'growth',
      amount: '₹499 / month',
      businessName: 'Growth Dental',
    });
    assertPass(
      sentPayloads.length === 4 &&
        sentPayloads[3].body.subject.includes('Growth (₹499)'),
      'Test 5f - Payment confirmation shows Growth (₹499)'
    );
  } finally {
    globalThis.fetch = origFetch;
  }

  console.log('--- ALL UNIT TESTS COMPLETED SUCCESSFULLY ---');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
