import assert from 'node:assert/strict';
import { isChunkLoadError } from '../src/lib/lazyWithRetry';
import { safeParseJson } from '../src/lib/httpSafe';
import { resolveSafeExternalUrl } from '../src/lib/urlSafety';
import { toAppError } from '../src/lib/apiError';
import { getAuthErrorMessage } from '../src/services/authService';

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

async function run() {
  await test('1. isChunkLoadError detects Vite/Rollup stale deploy dynamic import failures', () => {
    assert.equal(
      isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /assets/Admin.js')),
      true
    );
    assert.equal(isChunkLoadError(new Error('ChunkLoadError: Loading chunk 42 failed')), true);
    assert.equal(isChunkLoadError(new Error('Normal validation error')), false);
  });

  await test('2. safeParseJson handles HTML 502 gateway pages and empty responses without throwing SyntaxError', async () => {
    const htmlRes = new Response('<html><body>502 Bad Gateway</body></html>', {
      status: 502,
      headers: { 'content-type': 'text/html' },
    });
    const parsedHtml = await safeParseJson(htmlRes);
    assert.equal(parsedHtml.ok, false);
    assert.equal(parsedHtml.status, 502);
    assert.equal(parsedHtml.data, null);
    assert.ok(parsedHtml.rawText.includes('502 Bad Gateway'));

    const jsonRes = new Response(JSON.stringify({ success: true, id: 'sub_123' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
    const parsedJson = await safeParseJson<{ success: boolean; id: string }>(jsonRes);
    assert.equal(parsedJson.ok, true);
    assert.equal(parsedJson.data?.id, 'sub_123');
  });

  await test('3. resolveSafeExternalUrl blocks dangerous schemes and normalizes bare domains', () => {
    assert.equal(
      resolveSafeExternalUrl('javascript:alert(1)', 'ChIJ123'),
      'https://search.google.com/local/writereview?placeid=ChIJ123'
    );
    assert.equal(
      resolveSafeExternalUrl('data:text/html,<h1>phish</h1>'),
      'https://search.google.com/local/writereview'
    );
    assert.equal(
      resolveSafeExternalUrl('g.page/r/CdE123/review'),
      'https://g.page/r/CdE123/review'
    );
    assert.equal(
      resolveSafeExternalUrl('https://search.google.com/local/writereview?placeid=XYZ'),
      'https://search.google.com/local/writereview?placeid=XYZ'
    );
  });

  await test('4. toAppError maps raw Postgres SQLSTATE, JWT expired, RLS, and offline errors safely', () => {
    const dupErr = toAppError({ code: '23505', message: 'duplicate key value violates unique constraint' });
    assert.equal(dupErr.code, 'CONFLICT');
    assert.equal(dupErr.message.includes('constraint'), false);

    const jwtErr = toAppError({ code: 'PGRST301', message: 'JWT expired' });
    assert.equal(jwtErr.code, 'UNAUTHORIZED');
    assert.match(jwtErr.userMessage, /session has expired/i);

    const rlsErr = toAppError({ code: '42501', message: 'new row violates row-level security policy' });
    assert.equal(rlsErr.code, 'FORBIDDEN');

    const netErr = toAppError(new TypeError('Failed to fetch'));
    assert.equal(netErr.code, 'NETWORK_ERROR');
  });

  await test('5. getAuthErrorMessage maps expired links, weak passwords, rate limits, and offline errors', () => {
    assert.match(getAuthErrorMessage({ message: 'Email link is invalid or token has expired' }), /expired/i);
    assert.match(getAuthErrorMessage({ message: 'Failed to fetch' }), /network/i);
    assert.match(getAuthErrorMessage({ message: 'Password should be at least 6 characters' }), /at least 6/i);
    assert.match(getAuthErrorMessage({ message: 'For security purposes rate limit exceeded' }), /Too many/i);
  });

  console.log(`\nProduction Resilience Tests Passed: ${passed}`);
}

run();
