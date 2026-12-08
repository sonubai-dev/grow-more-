import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../lib/server/adminAuth.js';

const BASE_URL = 'https://zellonai.online';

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

  const today = new Date().toISOString().split('T')[0];

  const staticRoutes: Array<{ path: string; changefreq: string; priority: string; lastmod: string }> = [
    { path: '/', changefreq: 'weekly', priority: '1.0', lastmod: today },
    { path: '/blog', changefreq: 'daily', priority: '0.9', lastmod: today },
    { path: '/partner', changefreq: 'weekly', priority: '0.9', lastmod: today },
    { path: '/legal', changefreq: 'monthly', priority: '0.5', lastmod: today },
    { path: '/privacy', changefreq: 'monthly', priority: '0.4', lastmod: today },
    { path: '/terms', changefreq: 'monthly', priority: '0.4', lastmod: today },
    { path: '/google-guidelines', changefreq: 'monthly', priority: '0.5', lastmod: today },
    { path: '/security', changefreq: 'monthly', priority: '0.5', lastmod: today },
    { path: '/llms.txt', changefreq: 'daily', priority: '0.7', lastmod: today },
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
      const formatted = rawDate ? new Date(rawDate).toISOString().split('T')[0] : today;
      blogEntries.push({
        slug: String(row.slug),
        lastmod: formatted,
      });
    });
  } catch (err: any) {
    console.warn('[Sitemap API] Blog lookup warning:', err?.message || err);
  }

  const urlNodes = [
    ...staticRoutes.map(
      (r) => `  <url>
    <loc>${escapeXml(`${BASE_URL}${r.path}`)}</loc>
    <lastmod>${r.lastmod}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
    ),
    ...blogEntries.map(
      (b) => `  <url>
    <loc>${escapeXml(`${BASE_URL}/blog/${b.slug}`)}</loc>
    <lastmod>${b.lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`
    ),
  ].join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes}
</urlset>
`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).send(xml);
}
