import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { estimateReadTimeMinutes, slugifyBlogTitle } from '../src/services/blogService';
import { buildBlogPostingJsonLd, buildBreadcrumbJsonLd } from '../src/lib/seoHead';
import { resolveAdminRouteSegments } from '../api/admin';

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

test('1. slugifyBlogTitle normalizes punctuation, spaces, and case cleanly', () => {
  assert.equal(
    slugifyBlogTitle('How to Get More 5-Star Google Reviews (2026 Guide)!'),
    'how-to-get-more-5-star-google-reviews-2026-guide'
  );
  assert.equal(
    slugifyBlogTitle('Earn ₹50 Per Active Business: Partner Guide'),
    'earn-50-per-active-business-partner-guide'
  );
});

test('2. estimateReadTimeMinutes calculates at least 1 min per 200 words', () => {
  assert.equal(estimateReadTimeMinutes('short note'), 1);
  const sixHundredWords = Array.from({ length: 650 }, () => 'zellonai').join(' ');
  assert.equal(estimateReadTimeMinutes(sixHundredWords), 4);
});

test('3. JSON-LD BlogPosting & BreadcrumbList builders emit valid schema.org objects', () => {
  const articleSchema = buildBlogPostingJsonLd({
    title: 'UPI QR Review Strategy',
    description: 'Boost local Google Maps reviews',
    url: 'https://zellonai.online/blog/upi-qr-strategy',
    publishedAt: '2026-12-08T00:00:00Z',
    authorName: 'ZellonAI Team',
    category: 'Google SEO',
    tags: ['QR', 'SEO'],
  });
  assert.equal(articleSchema['@type'], 'BlogPosting');
  assert.equal(articleSchema.headline, 'UPI QR Review Strategy');
  assert.equal(articleSchema.publisher.name, 'ZellonAI (Solita Solutions)');

  const crumbs = buildBreadcrumbJsonLd([
    { name: 'Home', url: 'https://zellonai.online/' },
    { name: 'Blog', url: 'https://zellonai.online/blog' },
    { name: 'Article', url: 'https://zellonai.online/blog/upi-qr-strategy' },
  ]);
  assert.equal(crumbs['@type'], 'BreadcrumbList');
  assert.equal(crumbs.itemListElement.length, 3);
  assert.equal(crumbs.itemListElement[2].position, 3);
});

test('4. Consolidated api/admin router parses query.route and req.url segments cleanly', () => {
  assert.deepEqual(
    resolveAdminRouteSegments({ query: { route: 'blogs/abc-123' }, url: '/api/admin?route=blogs/abc-123' } as any),
    ['blogs', 'abc-123']
  );
  assert.deepEqual(
    resolveAdminRouteSegments({ query: {}, url: '/api/admin/overview?verifyOnly=1' } as any),
    ['overview']
  );
  assert.deepEqual(
    resolveAdminRouteSegments({ query: { route: ['blogs', 'xyz-999'] } } as any),
    ['blogs', 'xyz-999']
  );
});

test('5. vercel.json wires /sitemap.xml, /llms.txt, and /api/admin/* cleanly', () => {
  const cfg = JSON.parse(fs.readFileSync(path.resolve('vercel.json'), 'utf8'));
  const rewrites: Array<{ source: string; destination: string }> = cfg.rewrites || [];
  assert.equal(
    rewrites.some((r) => r.source === '/sitemap.xml' && r.destination === '/api/sitemap'),
    true
  );
  assert.equal(
    rewrites.some((r) => r.source === '/llms.txt' && r.destination === '/api/llms'),
    true
  );
  assert.equal(
    rewrites.some((r) => r.source === '/api/admin/(.*)' && r.destination === '/api/admin?route=$1'),
    true
  );
  assert.equal(fs.existsSync(path.resolve('public/sitemap.xml')), false, 'Static public/sitemap.xml must not shadow dynamic /api/sitemap');
});

test('6. Migration 004_blog_cms_seo.sql enforces public-read RLS and seeds all 5 blogs', () => {
  const sql = fs.readFileSync(
    path.resolve('supabase/migrations/004_blog_cms_seo.sql'),
    'utf8'
  );
  assert.ok(sql.includes('ENABLE ROW LEVEL SECURITY'));
  assert.ok(sql.includes('USING (is_published = true)'));
  assert.ok(sql.includes('REVOKE INSERT, UPDATE, DELETE ON public.blogs FROM anon, authenticated'));

  const expectedSlugs = [
    'how-to-get-more-5-star-google-reviews-for-your-shop-in-india-2026',
    'how-to-rank-1-on-google-maps-for-local-businesses-cafes-clinics',
    'why-every-indian-shop-needs-a-review-qr-code-next-to-upi-standee',
    'how-to-handle-negative-customer-feedback-before-it-hurts-google-rating',
    'earn-50-per-active-business-zellonai-student-freelancer-program',
  ];
  for (const slug of expectedSlugs) {
    assert.equal(sql.includes(slug), true, `Missing seed blog slug: ${slug}`);
  }
});

console.log(`\nBlog & SEO Tests Passed: ${passed}`);
