import assert from 'node:assert/strict';
import {
  escapeHtml,
  estimatePlanMrrInr,
  getAllowedAdminEmailsFromEnv,
  isBusinessPaidActive,
  isEmailInAdminAllowlist,
  requireSuperAdmin,
} from '../lib/server/adminAuth';

let passed = 0;
function test(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed++;
      console.log(`PASS: ${name}`);
    })
    .catch((err) => {
      console.error(`FAIL: ${name}`);
      console.error(err);
      process.exitCode = 1;
    });
}

function createMockRes() {
  const state: { statusCode: number; body: any; headers: Record<string, string> } = {
    statusCode: 200,
    body: null,
    headers: {},
  };
  const res: any = {
    setHeader(k: string, v: string) {
      state.headers[k] = v;
    },
    status(code: number) {
      state.statusCode = code;
      return res;
    },
    json(payload: any) {
      state.body = payload;
      return res;
    },
    end() {
      return res;
    },
  };
  return { res, state };
}

async function run() {
  await test('getAllowedAdminEmailsFromEnv parses and normalizes multiple env vars', () => {
    const emails = getAllowedAdminEmailsFromEnv({
      ADMIN_EMAIL: ' Owner@ZellonAI.online ',
      ADMIN_EMAILS: 'ops@zellonai.online, owner@zellonai.online',
      VITE_ADMIN_EMAILS: 'support@zellonai.online',
    });
    assert.deepEqual(emails, [
      'owner@zellonai.online',
      'ops@zellonai.online',
      'support@zellonai.online',
    ]);
  });

  await test('isEmailInAdminAllowlist validates exact case-insensitive matches only', () => {
    const env = { ADMIN_EMAIL: 'admin@zellonai.online' };
    assert.equal(isEmailInAdminAllowlist('Admin@ZellonAI.online ', env), true);
    assert.equal(isEmailInAdminAllowlist('random-shop@gmail.com', env), false);
    assert.equal(isEmailInAdminAllowlist('', env), false);
    assert.equal(isEmailInAdminAllowlist(undefined, env), false);
  });

  await test('estimatePlanMrrInr maps starter, growth/499, and enterprise accurately', () => {
    assert.equal(estimatePlanMrrInr('starter'), 99);
    assert.equal(estimatePlanMrrInr('growth'), 499);
    assert.equal(estimatePlanMrrInr('499_premium'), 499);
    assert.equal(estimatePlanMrrInr('enterprise'), 1499);
    assert.equal(estimatePlanMrrInr(null), 99);
  });

  await test('isBusinessPaidActive separates paid active from free trial and suspended shops', () => {
    assert.equal(isBusinessPaidActive({ status: 'active', is_active: true }), true);
    assert.equal(isBusinessPaidActive({ status: 'subscribed', is_active: true }), true);
    assert.equal(isBusinessPaidActive({ status: 'trial', is_active: true }), false);
    assert.equal(isBusinessPaidActive({ status: 'active', is_active: false }), false);
    assert.equal(isBusinessPaidActive({ status: 'suspended', is_active: true }), false);
  });

  await test('escapeHtml prevents HTML injection in admin/partner emails', () => {
    assert.equal(
      escapeHtml('<script>alert("xss")</script> & Shop\'s'),
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; Shop&#39;s'
    );
  });

  await test('requireSuperAdmin returns 500 when SUPABASE_SERVICE_ROLE_KEY is missing', async () => {
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    try {
      const { res, state } = createMockRes();
      const ctx = await requireSuperAdmin({ headers: {} } as any, res);
      assert.equal(ctx, null);
      assert.equal(state.statusCode, 500);
      assert.match(String(state.body?.error), /SUPABASE_SERVICE_ROLE_KEY/i);
    } finally {
      if (prevKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
    }
  });

  await test('requireSuperAdmin returns 401 when Bearer token is absent or malformed', async () => {
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'dummy-service-role-key-for-test';
    try {
      const { res: res1, state: state1 } = createMockRes();
      const ctx1 = await requireSuperAdmin({ headers: {} } as any, res1);
      assert.equal(ctx1, null);
      assert.equal(state1.statusCode, 401);

      const { res: res2, state: state2 } = createMockRes();
      const ctx2 = await requireSuperAdmin(
        { headers: { authorization: 'Basic abc123' } } as any,
        res2
      );
      assert.equal(ctx2, null);
      assert.equal(state2.statusCode, 401);
    } finally {
      if (prevKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      else process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
    }
  });

  console.log(`\nSuper Admin Tests Passed: ${passed}`);
}

run();
