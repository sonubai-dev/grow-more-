import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  applyRestrictedCors,
  checkSlidingWindowRateLimit,
  isAllowedBrowserOrigin,
  isValidEmailAddress,
  resolveCanonicalPlanAmountInr,
  timingSafeHexEqual,
} from '../lib/server/security';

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

function collectFiles(dir: string, ext: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectFiles(full, ext));
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

test('Check 1: Zero server secret keys leaked inside src/', () => {
  const srcFiles = [
    ...collectFiles(path.resolve('src'), '.ts'),
    ...collectFiles(path.resolve('src'), '.tsx'),
  ];
  const forbidden = [
    'SUPABASE_SERVICE_ROLE_KEY',
    'RAZORPAY_KEY_SECRET',
    'RAZORPAY_WEBHOOK_SECRET',
    'RESEND_API_KEY',
  ];
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    for (const secretName of forbidden) {
      assert.equal(
        content.includes(secretName),
        false,
        `Forbidden secret reference ${secretName} found in ${file}`
      );
    }
  }
});

test('Check 2: No visible third-party provider brand text (Razorpay/Supabase/Firebase) in UI pages or components', () => {
  const uiFiles = [
    ...collectFiles(path.resolve('src/pages'), '.tsx'),
    ...collectFiles(path.resolve('src/components'), '.tsx'),
  ];
  const forbiddenUiCopy = /(razorpay checkout|razorpay id|razorpay sub|razorpay webhook|from supabase|in firebase|firebase storage|google cloud \/ firebase|supabase database setup)/i;
  for (const file of uiFiles) {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*(import\b|\/\/|\*)/.test(line)) continue;
      assert.equal(
        forbiddenUiCopy.test(line),
        false,
        `Visible vendor string found in UI at ${file}:${i + 1}: ${line.trim()}`
      );
    }
  }
});

test('Check 4: timingSafeHexEqual verifies signatures safely', () => {
  assert.equal(timingSafeHexEqual('abcdef123456', 'abcdef123456'), true);
  assert.equal(timingSafeHexEqual('abcdef123456', 'abcdef123457'), false);
  assert.equal(timingSafeHexEqual('short', 'longerstring'), false);
  assert.equal(timingSafeHexEqual('', ''), false);
});

test('Check 5/9: resolveCanonicalPlanAmountInr enforces canonical pricing', () => {
  assert.equal(resolveCanonicalPlanAmountInr('starter'), 99);
  assert.equal(resolveCanonicalPlanAmountInr('growth'), 499);
  assert.equal(resolveCanonicalPlanAmountInr('enterprise'), 1499);
  assert.equal(resolveCanonicalPlanAmountInr('unknown-tampered'), 99);
});

test('Check 6: isValidEmailAddress validates strict email syntax', () => {
  assert.equal(isValidEmailAddress('owner@zellonai.online'), true);
  assert.equal(isValidEmailAddress('bad email@zellonai.online'), false);
  assert.equal(isValidEmailAddress('attacker<script>@evil.com'), false);
  assert.equal(isValidEmailAddress(''), false);
});

test('Check 7a: isAllowedBrowserOrigin + applyRestrictedCors allow trusted origins and reject foreign origins', () => {
  assert.equal(isAllowedBrowserOrigin('https://zellonai.online'), true);
  assert.equal(isAllowedBrowserOrigin('https://www.zellonai.online'), true);
  assert.equal(isAllowedBrowserOrigin('https://zellonai-preview.vercel.app'), true);
  assert.equal(isAllowedBrowserOrigin('http://localhost:3002'), true);
  assert.equal(isAllowedBrowserOrigin('https://evil-phish.com'), false);

  let statusCode = 200;
  const headers: Record<string, string> = {};
  const mockRes: any = {
    setHeader: (k: string, v: string) => {
      headers[k] = v;
    },
    status: (c: number) => {
      statusCode = c;
      return mockRes;
    },
    json: () => mockRes,
  };

  const okAllowed = applyRestrictedCors(
    { headers: { origin: 'https://zellonai.online' } } as any,
    mockRes
  );
  assert.equal(okAllowed, true);
  assert.equal(headers['Access-Control-Allow-Origin'], 'https://zellonai.online');

  const okBlocked = applyRestrictedCors(
    { headers: { origin: 'https://evil-phish.com' } } as any,
    mockRes
  );
  assert.equal(okBlocked, false);
  assert.equal(statusCode, 403);
});

test('Check 7b: vercel.json configures mandatory HTTP security headers', () => {
  const cfg = JSON.parse(fs.readFileSync(path.resolve('vercel.json'), 'utf8'));
  const allHeaders = (cfg.headers || []).flatMap((h: any) => h.headers || []);
  const keys = new Set(allHeaders.map((h: any) => h.key));
  for (const required of [
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Permissions-Policy',
    'Strict-Transport-Security',
    'Cache-Control',
  ]) {
    assert.equal(keys.has(required), true, `Missing header ${required} in vercel.json`);
  }
});

test('Check 8: checkSlidingWindowRateLimit enforces request quota cleanly', () => {
  const key = `test_bucket_${Date.now()}`;
  assert.equal(checkSlidingWindowRateLimit(key, 2, 10_000).allowed, true);
  assert.equal(checkSlidingWindowRateLimit(key, 2, 10_000).allowed, true);
  const blocked = checkSlidingWindowRateLimit(key, 2, 10_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
});

test('Check 10: Vercel Hobby Serverless Function count stays <= 12 and uses explicit .js ESM imports', () => {
  const apiFns = collectFiles(path.resolve('api'), '.ts');
  assert.ok(apiFns.length <= 12, `Expected <= 12 serverless functions, found ${apiFns.length}`);

  const serverFiles = [...apiFns, ...collectFiles(path.resolve('lib'), '.ts')];
  const relativeImportRegex = /\bfrom\s+['"](\.[^'"]+)['"]/g;
  for (const file of serverFiles) {
    const content = fs.readFileSync(file, 'utf8');
    let match: RegExpExecArray | null;
    while ((match = relativeImportRegex.exec(content)) !== null) {
      const specifier = match[1];
      assert.equal(
        specifier.endsWith('.js') || specifier.endsWith('.mjs') || specifier.endsWith('.json'),
        true,
        `Relative ESM import "${specifier}" in ${file} must include explicit .js extension for Vercel Node ESM runtime`
      );
    }
  }
});

console.log(`\nSecurity Audit Tests Passed: ${passed}`);
