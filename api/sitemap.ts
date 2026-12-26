import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../lib/server/adminAuth.js';
import { BUILTIN_BLOG_POSTS } from '../lib/builtinBlogs.js';

const BASE_URL = 'https://zellonai.online';
const LAST_STATIC_REVIEW = '2026-12-25';

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).send('Method Not Allowed');
  }

  const staticRoutes: Array<{
    path: string;
    changefreq: string;
    priority: string;
    lastmod: string;
    image?: { loc: string; title: string };
  }> = [
    {
      path: '/',
      changefreq: 'weekly',
      priority: '1.0',
      lastmod: LAST_STATIC_REVIEW,
      image: {
        loc: `${BASE_URL}/og-image.png`,
        title: 'ZellonAI — Google-Safe QR Feedback and Review System for India',
      },
    },
    { path: '/pricing', changefreq: 'monthly', priority: '0.9', lastmod: LAST_STATIC_REVIEW },
    { path: '/partner', changefreq: 'weekly', priority: '0.9', lastmod: LAST_STATIC_REVIEW },
    { path: '/blog', changefreq: 'weekly', priority: '0.9', lastmod: LAST_STATIC_REVIEW },
    { path: '/review-policy-checklist', changefreq: 'monthly', priority: '0.8', lastmod: LAST_STATIC_REVIEW },
    { path: '/review-gating-vs-asking-everyone', changefreq: 'monthly', priority: '0.8', lastmod: LAST_STATIC_REVIEW },
    { path: '/for/cafes', changefreq: 'monthly', priority: '0.8', lastmod: LAST_STATIC_REVIEW },
    { path: '/for/dental-clinics', changefreq: 'monthly', priority: '0.8', lastmod: LAST_STATIC_REVIEW },
    { path: '/for/salons', changefreq: 'monthly', priority: '0.8', lastmod: LAST_STATIC_REVIEW },
    { path: '/google-guidelines', changefreq: 'monthly', priority: '0.7', lastmod: LAST_STATIC_REVIEW },
    { path: '/about', changefreq: 'monthly', priority: '0.6', lastmod: LAST_STATIC_REVIEW },
    { path: '/contact', changefreq: 'monthly', priority: '0.6', lastmod: LAST_STATIC_REVIEW },
    { path: '/legal', changefreq: 'monthly', priority: '0.4', lastmod: '2026-09-01' },
    { path: '/privacy', changefreq: 'monthly', priority: '0.4', lastmod: '2026-09-01' },
    { path: '/terms', changefreq: 'monthly', priority: '0.4', lastmod: '2026-09-01' },
    { path: '/security', changefreq: 'monthly', priority: '0.4', lastmod: '2026-09-01' },
  ];

  const blogEntries: Array<{ slug: string; lastmod: string }> = [];

  try {
    const readKey = process.env.SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY;
    const supabase = createClient(SUPABASE_URL, readKey);
    const { data } = await supabase
      .from('blogs')
      .select('slug, updated_at, published_at, created_at')
      .eq('is_published', true)
      .order('published_at', { ascending: false });

    (data || []).forEach((row: any) => {
      if (!row?.slug) return;
      const rawDate = row.updated_at || row.published_at || row.created_at;
      const formatted = rawDate
        ? new Date(rawDate).toISOString().split('T')[0]
        : LAST_STATIC_REVIEW;
      blogEntries.push({
        slug: String(row.slug),
        lastmod: formatted,
      });
    });
  } catch (err: any) {
    console.warn('[Sitemap API] Blog lookup warning:', err?.message || err);
  }

  // Always include published code-shipped guides, deduped by slug.
  const sitemapSlugs = new Set(blogEntries.map((entry) => entry.slug));
  for (const post of BUILTIN_BLOG_POSTS) {
    if (!post.isPublished || sitemapSlugs.has(post.slug)) continue;
    sitemapSlugs.add(post.slug);
    const rawDate = post.updatedAt || post.publishedAt || LAST_STATIC_REVIEW;
    blogEntries.push({
      slug: post.slug,
      lastmod: String(rawDate).split('T')[0] || LAST_STATIC_REVIEW,
    });
  }

  const urlNodes = [
    ...staticRoutes.map((r) => {
      const imageXml = r.image
        ? `\n    <image:image>\n      <image:loc>${escapeXml(r.image.loc)}</image:loc>\n      <image:title>${escapeXml(r.image.title)}</image:title>\n    </image:image>`
        : '';
      return `  <url>
    <loc>${escapeXml(`${BASE_URL}${r.path}`)}</loc>
    <lastmod>${r.lastmod}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>${imageXml}
  </url>`;
    }),
    ...blogEntries.map(
      (b) => `  <url>
    <loc>${escapeXml(`${BASE_URL}/blog/${b.slug}`)}</loc>
    <lastmod>${b.lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`
    ),
  ].join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlNodes}
</urlset>
`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).send(xml);
}
