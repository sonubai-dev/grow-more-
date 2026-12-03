import crypto from 'node:crypto';
import {
  buildPartnerReferralLink,
  buildPartnerWhatsAppShareUrl,
  computeAvailableBalance,
  generatePartnerReferralCode,
  isValidUpiId,
  MIN_PAYOUT_AMOUNT_INR,
  normalizeReferralCode,
  PARTNER_COMMISSION_INR,
} from '../src/services/partnerService';
import { captureReferralFromUrl, getCapturedReferral } from '../src/lib/referralTracker';
import {
  buildPartnerEarnedEmailContent,
  verifyRazorpayWebhookSignature,
} from '../api/razorpay/webhook';
import { buildAdminPayoutRequestEmailContent } from '../api/partner/payout-notify';

function assert(condition: boolean, label: string) {
  if (!condition) {
    console.error(`✗ FAIL: ${label}`);
    process.exitCode = 1;
  } else {
    console.log(`✓ PASS: ${label}`);
  }
}

async function main() {
  console.log('--- Testing ZellonAI Partner Program Logic ---');

  assert(PARTNER_COMMISSION_INR === 50, 'Partner commission constant is ₹50');
  assert(MIN_PAYOUT_AMOUNT_INR === 200, 'Minimum payout threshold is ₹200');

  assert(
    normalizeReferralCode(' rahul@50! ') === 'RAHUL50',
    'normalizeReferralCode trims, uppercases, and removes invalid characters'
  );

  const generated = generatePartnerReferralCode('Rahul Kumar');
  assert(/^RAHULK\d{4}$/.test(generated), `generatePartnerReferralCode produces valid code (${generated})`);

  assert(
    buildPartnerReferralLink('rahul50') === 'https://zellonai.online/?ref=RAHUL50',
    'Referral link uses canonical ?ref=PARTNER_CODE format'
  );

  const waUrl = buildPartnerWhatsAppShareUrl('RAHUL50', 'Rahul');
  assert(
    waUrl.startsWith('https://wa.me/?text=') && waUrl.includes(encodeURIComponent('https://zellonai.online/?ref=RAHUL50')),
    'WhatsApp share link embeds encoded referral URL'
  );

  // UPI validation tests
  assert(isValidUpiId('rahul@okicici') === true, 'Valid UPI ID accepted');
  assert(isValidUpiId('9876543210@ybl') === true, 'Numeric mobile UPI ID accepted');
  assert(isValidUpiId('invalid-upi') === false, 'Invalid UPI ID without @ rejected');
  assert(isValidUpiId('a@b') === false, 'Too short UPI ID rejected');

  // Commission & balance math tests
  // 0 paid shops -> ₹0 earned, ₹0 available (button disabled)
  assert(computeAvailableBalance(0, []) === 0, 'Free signups alone give ₹0 available balance');

  // 3 paid shops -> ₹150 (< ₹200 threshold)
  const balanceThreePaid = computeAvailableBalance(150, []);
  assert(
    balanceThreePaid === 150 && balanceThreePaid < MIN_PAYOUT_AMOUNT_INR,
    '3 paid shops = ₹150 (< ₹200 payout threshold)'
  );

  // 4 paid shops -> ₹200 (>= ₹200 threshold unlocked!)
  const balanceFourPaid = computeAvailableBalance(200, []);
  assert(
    balanceFourPaid === 200 && balanceFourPaid >= MIN_PAYOUT_AMOUNT_INR,
    '4 paid shops = ₹200 (meets ₹200 payout threshold)'
  );

  // After requesting ₹200 payout (status pending), available balance drops to ₹0
  const balanceAfterRequest = computeAvailableBalance(200, [{ amount: 200, status: 'pending' }]);
  assert(balanceAfterRequest === 0, 'Pending ₹200 payout deducts available balance to ₹0');

  // After earning another ₹50 while ₹200 paid, available balance is ₹50
  const balanceAfterPaidAndNew = computeAvailableBalance(250, [{ amount: 200, status: 'paid' }]);
  assert(balanceAfterPaidAndNew === 50, 'Paid ₹200 + 1 new ₹50 = ₹50 available');

  // Mock browser window/storage/cookie to test ?ref=CODE capture & persistence
  const store: Record<string, string> = {};
  let cookieJar = '';
  (globalThis as any).window = {
    location: { search: '?ref=CAMPUS50', protocol: 'https:' },
  };
  (globalThis as any).sessionStorage = {
    getItem: (k: string) => store[`s_${k}`] || null,
    setItem: (k: string, v: string) => {
      store[`s_${k}`] = v;
    },
  };
  (globalThis as any).localStorage = {
    getItem: (k: string) => store[`l_${k}`] || null,
    setItem: (k: string, v: string) => {
      store[`l_${k}`] = v;
    },
  };
  (globalThis as any).document = {
    get cookie() {
      return cookieJar;
    },
    set cookie(val: string) {
      cookieJar = val.split(';')[0];
    },
  };

  const captured = captureReferralFromUrl('?ref=CAMPUS50');
  assert(captured === 'CAMPUS50', 'Captures ?ref=CAMPUS50 from URL');
  assert(store['l_zellonai_referral_source'] === 'CAMPUS50', 'Persists ref in localStorage');
  assert(cookieJar === 'zellonai_ref=CAMPUS50', 'Persists ref in zellonai_ref cookie');

  // Simulate new tab where sessionStorage & localStorage cleared, cookie remains
  delete store['s_zellonai_referral_source'];
  delete store['l_zellonai_referral_source'];
  assert(getCapturedReferral() === 'CAMPUS50', 'Recovers referral code from cookie fallback');

  // Webhook HMAC-SHA256 signature verification tests
  const testSecret = 'whsec_test_secret_123';
  const rawBody = JSON.stringify({ event: 'subscription.activated', payload: {} });
  const validSig = crypto.createHmac('sha256', testSecret).update(rawBody).digest('hex');

  assert(
    verifyRazorpayWebhookSignature(rawBody, validSig, testSecret) === true,
    'Valid Razorpay webhook signature verifies cleanly'
  );
  assert(
    verifyRazorpayWebhookSignature(rawBody, 'forged_sig', testSecret) === false,
    'Forged/different-length signature safely rejected'
  );
  assert(
    verifyRazorpayWebhookSignature(rawBody, undefined, testSecret) === false,
    'Missing signature header strictly rejected'
  );

  // Partner ₹50 commission email template tests
  const partnerEmail = buildPartnerEarnedEmailContent({
    partnerName: 'Rahul',
    shopName: 'Solita <Cafe>',
    commissionAmount: 50,
    availableBalance: 200,
    totalEarned: 200,
    partnerDashboardUrl: 'https://zellonai.online/partner',
  });
  assert(
    partnerEmail.subject === '🎉 You just earned ₹50 on ZellonAI!',
    'Partner commission email subject matches spec'
  );
  assert(
    partnerEmail.html.includes('Solita &lt;Cafe&gt;') &&
      partnerEmail.html.includes('₹200') &&
      partnerEmail.html.includes('https://zellonai.online/partner'),
    'Partner commission email includes escaped shop name, updated balance, and /partner link'
  );

  // Admin payout notification email template tests
  const adminEmail = buildAdminPayoutRequestEmailContent({
    partnerName: 'Rahul Sharma',
    partnerEmail: 'rahul@gmail.com',
    referralCode: 'RAHUL50',
    upiId: 'rahul@okicici',
    amount: 200,
    payoutRequestId: 'payout_123',
  });
  assert(
    adminEmail.subject.includes('₹200') &&
      adminEmail.subject.includes('Rahul Sharma') &&
      adminEmail.subject.includes('rahul@okicici') &&
      adminEmail.html.includes('rahul@okicici') &&
      adminEmail.html.includes('₹200'),
    'Admin payout email includes partner name, UPI ID, and requested amount'
  );

  console.log('--- ALL PARTNER PROGRAM TESTS COMPLETED ---');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
