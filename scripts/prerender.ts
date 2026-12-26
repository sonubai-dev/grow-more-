import fs from 'node:fs';
import path from 'node:path';
import {
  CANONICAL_PLANS,
  COMPANY_INFO,
  DEFAULT_OG_IMAGE,
  GOOGLE_POLICY_VERIFIED_LABEL,
  GOOGLE_REVIEW_POLICY_URL,
  LAST_UPDATED_DATE,
  LAST_UPDATED_LABEL,
  PUBLIC_ROUTE_SEO,
  SITE_URL,
} from '../src/lib/seoConfig';
import { BUILTIN_BLOG_POSTS } from '../lib/builtinBlogs';

interface BlogEntry {
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  content: string;
  publishedAt: string;
}

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const MIGRATION_006 = path.join(ROOT, 'supabase', 'migrations', '006_fix_blog_compliance.sql');

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function markdownToSimpleHtml(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').trim().split('\n');
  const out: string[] = [];
  let inList = false;

  const formatInline = (text: string) =>
    escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
      .replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^)]+)\)/g, '<a href="$2">$1</a>');

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      continue;
    }
    if (line.startsWith('### ')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h3>${formatInline(line.slice(4))}</h3>`);
    } else if (line.startsWith('## ')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h2>${formatInline(line.slice(3))}</h2>`);
    } else if (line.startsWith('- ') || /^\d+\.\s/.test(line)) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${formatInline(line.replace(/^(-\s+|\d+\.\s+)/, ''))}</li>`);
    } else {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<p>${formatInline(line)}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  return out.join('\n');
}

function parseSeedBlogs(): BlogEntry[] {
  const entries: BlogEntry[] = [];
  if (fs.existsSync(MIGRATION_006)) {
    const sql = fs.readFileSync(MIGRATION_006, 'utf8');
    const re =
      /title\s*=\s*'((?:''|[^'])*)',\s*excerpt\s*=\s*'((?:''|[^'])*)',\s*content\s*=\s*\$post\d+\$([\s\S]*?)\$post\d+\$,[\s\S]*?WHERE\s+slug\s*=\s*'([^']+)'/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(sql)) !== null) {
      const unquote = (s: string) => s.replace(/''/g, "'");
      entries.push({
        title: unquote(match[1]),
        excerpt: unquote(match[2]),
        content: match[3].trim(),
        slug: match[4],
        category: match[4].includes('partner')
          ? 'Freelancing'
          : match[4].includes('maps') || match[4].includes('reviews-for-your-shop')
            ? 'Google SEO'
            : 'Business Growth',
        publishedAt: LAST_UPDATED_DATE,
      });
    }
  }

  // Code-shipped guides that are available even before a CMS row exists.
  const existingSlugs = new Set(entries.map((entry) => entry.slug));
  for (const post of BUILTIN_BLOG_POSTS) {
    if (!post.isPublished || existingSlugs.has(post.slug)) continue;
    existingSlugs.add(post.slug);
    entries.push({
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      category: post.category,
      content: post.content,
      publishedAt: post.publishedAt || LAST_UPDATED_DATE,
    });
  }

  return entries;
}

function renderShell(navTitle: string, bodyHtml: string): string {
  return `
<div class="min-h-screen bg-slate-50 text-slate-900">
  <header>
    <nav aria-label="Primary navigation">
      <a href="/">${escapeHtml(COMPANY_INFO.brandName)}</a>
      <a href="/pricing">Pricing</a>
      <a href="/blog">Blog</a>
      <a href="/partner">Partner Program</a>
      <a href="/review-policy-checklist">Review Policy Checklist</a>
      <a href="/about">About</a>
      <a href="/contact">Contact</a>
    </nav>
  </header>
  <main data-prerendered="true" data-route-title="${escapeHtml(navTitle)}">
    ${bodyHtml}
  </main>
  <footer>
    <p>${escapeHtml(COMPANY_INFO.brandName)} — Developed &amp; operated by ${escapeHtml(COMPANY_INFO.legalName)}, ${escapeHtml(COMPANY_INFO.addressLine)}.</p>
    <p>Email: <a href="mailto:${escapeHtml(COMPANY_INFO.email)}">${escapeHtml(COMPANY_INFO.email)}</a> • Phone/WhatsApp: ${escapeHtml(COMPANY_INFO.phoneDisplay)}</p>
    <nav aria-label="Footer navigation">
      <a href="/for/cafes">Cafes</a>
      <a href="/for/dental-clinics">Dental Clinics</a>
      <a href="/for/salons">Salons</a>
      <a href="/review-gating-vs-asking-everyone">Review Gating Guide</a>
      <a href="/google-guidelines">Google Policy Guidelines</a>
      <a href="/privacy">Privacy Policy</a>
      <a href="/terms">Terms of Service</a>
      <a href="/security">Security</a>
    </nav>
  </footer>
</div>`.trim();
}

function replaceMetaAndInject(
  template: string,
  params: {
    title: string;
    description: string;
    canonicalUrl: string;
    ogType?: 'website' | 'article';
    robots?: string;
    extraJsonLd?: Record<string, unknown>[];
    bodyHtml: string;
  }
): string {
  let html = template;
  const titleEsc = escapeHtml(params.title);
  const descEsc = escapeHtml(params.description);
  const canonEsc = escapeHtml(params.canonicalUrl);
  const robotsVal = params.robots || 'index, follow';
  const ogType = params.ogType || 'website';

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${titleEsc}</title>`);
  html = html.replace(
    /<meta name="description" content="[^"]*"\s*\/>/,
    `<meta name="description" content="${descEsc}" />`
  );
  html = html.replace(
    /<meta name="robots" content="[^"]*"\s*\/>/,
    `<meta name="robots" content="${escapeHtml(robotsVal)}" />`
  );
  html = html.replace(
    /<link rel="canonical" href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${canonEsc}" />`
  );
  html = html.replace(
    /<meta property="og:type" content="[^"]*"\s*\/>/,
    `<meta property="og:type" content="${ogType}" />`
  );
  html = html.replace(
    /<meta property="og:url" content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${canonEsc}" />`
  );
  html = html.replace(
    /<meta property="og:title" content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${titleEsc}" />`
  );
  html = html.replace(
    /<meta property="og:description" content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${descEsc}" />`
  );
  html = html.replace(
    /<meta name="twitter:url" content="[^"]*"\s*\/>/,
    `<meta name="twitter:url" content="${canonEsc}" />`
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${titleEsc}" />`
  );
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${descEsc}" />`
  );

  if (params.extraJsonLd && params.extraJsonLd.length > 0) {
    const scripts = params.extraJsonLd
      .map(
        (schema) =>
          `    <script type="application/ld+json">${JSON.stringify(schema)}</script>`
      )
      .join('\n');
    html = html.replace('</head>', `${scripts}\n  </head>`);
  }

  html = html.replace('<div id="root"></div>', `<div id="root">${params.bodyHtml}</div>`);
  return html;
}

function writeRoute(routePath: string, html: string): void {
  const clean = routePath.replace(/^\/+|\/+$/g, '');
  const outDir = clean ? path.join(DIST_DIR, clean) : DIST_DIR;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
}

function buildStaticBodies(blogs: BlogEntry[]): Record<string, { html: string; schemas?: Record<string, unknown>[] }> {
  const plansList = CANONICAL_PLANS.map(
    (p) => `<li><strong>${escapeHtml(p.name)} (${escapeHtml(p.priceLabel)}/month):</strong> ${escapeHtml(p.locations)} — ${escapeHtml(p.description)}</li>`
  ).join('\n');

  const blogLinksHtml = blogs
    .map(
      (b) =>
        `<li><a href="/blog/${escapeHtml(b.slug)}">${escapeHtml(b.title)}</a> — ${escapeHtml(b.excerpt)}</li>`
    )
    .join('\n');

  const bc = (items: Array<{ name: string; url: string }>) => ({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  });

  return {
    '/': {
      html: `
      <h1>Ask every customer. Let every customer choose.</h1>
      <p>ZellonAI gives Indian local businesses one counter QR code and branded review link built around Google's review policies. Every customer (1 to 5 stars) sees the exact same two choices: post a review on Google in their own words or send private feedback directly to the business. No review gating, no incentives, and no pre-selected stars.</p>
      <h2>How It Works</h2>
      <ol>
        <li>Share your custom review link or printable A5/A4 counter QR standee.</li>
        <li>Customers select a star rating from 1 to 5 on their own smartphone.</li>
        <li>Every customer sees both options: post a review on Google or send private feedback.</li>
      </ol>
      <h2>Canonical Pricing (India / INR)</h2>
      <ul>${plansList}</ul>
      <p>Primary policy reference: <a href="${GOOGLE_REVIEW_POLICY_URL}">Google Maps User Generated Content Policy</a> (last verified ${GOOGLE_POLICY_VERIFIED_LABEL}). ZellonAI is not affiliated with Google.</p>`,
    },
    '/pricing': {
      html: `
      <h1>Simple, Transparent Pricing for Indian Businesses</h1>
      <p>ZellonAI costs ₹99/month (Starter, 1 location), ₹499/month (Growth, up to 3 locations and private feedback email alerts), and ₹1,499/month (Enterprise, unlimited locations). All plans include a 14-day free trial and the same no-gating two-choice flow.</p>
      <ul>${plansList}</ul>`,
      schemas: [bc([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Pricing', url: `${SITE_URL}/pricing` }])],
    },
    '/partner': {
      html: `
      <h1>Turn Every Local Business You Know Into 5 Months of Recurring UPI Income</h1>
      <p>Printing studios, graphic designers, freelancers, and students earn ₹50/month on the ₹99 Starter plan or 50% revenue share/month (₹249.50/month) on the ₹499 Growth plan for up to 5 paid billing months per referred shop. Free trial signups do not earn commission. Minimum UPI withdrawal is ₹200.</p>`,
      schemas: [bc([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Partner Program', url: `${SITE_URL}/partner` }])],
    },
    '/blog': {
      html: `
      <h1>Google-Safe Review Guides &amp; Playbooks for Indian Shops</h1>
      <p>Practical guides on counter QR placement, asking every customer fairly, handling negative feedback professionally, and the ZellonAI 5-month recurring partner program.</p>
      <ul>${blogLinksHtml}</ul>`,
      schemas: [bc([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Blog', url: `${SITE_URL}/blog` }])],
    },
    '/review-policy-checklist': {
      html: `
      <h1>Google-Safe Review Policy Checklist for Local Businesses</h1>
      <p>Ask every customer equally, show both Google and private feedback for all ratings (1–5 stars), never offer incentives, never pre-select stars, let customers scan on their own smartphones, avoid employee reviews, and reply calmly to critical feedback.</p>
      <p>Source: <a href="${GOOGLE_REVIEW_POLICY_URL}">Google Maps User Generated Content Policy</a> (last verified ${GOOGLE_POLICY_VERIFIED_LABEL}).</p>`,
      schemas: [bc([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Review Policy Checklist', url: `${SITE_URL}/review-policy-checklist` }])],
    },
    '/review-gating-vs-asking-everyone': {
      html: `
      <h1>Review Gating vs Asking Everyone Equally</h1>
      <p>Review gating filters customers by rating and blocks unhappy customers from seeing the Google review link, which violates Google's Maps User Generated Content Policy. Asking everyone equally shows both Google and private feedback options for every rating (1–5 stars).</p>`,
      schemas: [bc([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Review Gating vs Asking Everyone', url: `${SITE_URL}/review-gating-vs-asking-everyone` }])],
    },
    '/for/cafes': {
      html: `
      <h1>QR Feedback System for Cafes &amp; Restaurants in India</h1>
      <p>Place a printable QR standee at your billing counter or table tents so every guest can choose to post a review on Google or send private feedback to the manager—no gating and no discounts for reviews.</p>`,
      schemas: [bc([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Cafes & Restaurants', url: `${SITE_URL}/for/cafes` }])],
    },
    '/for/dental-clinics': {
      html: `
      <h1>QR Feedback System for Dental Clinics in India</h1>
      <p>Display a calm QR standee at reception checkout so patients can share feedback on their own phones—choosing freely between posting on Google or sending a private note to clinic management.</p>`,
      schemas: [bc([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Dental Clinics', url: `${SITE_URL}/for/dental-clinics` }])],
    },
    '/for/salons': {
      html: `
      <h1>QR Feedback System for Salons &amp; Spas in India</h1>
      <p>Offer a neutral QR standee at checkout or mirror stations so every client receives the same two choices: post a review on Google or send private feedback to the salon owner.</p>`,
      schemas: [bc([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Salons & Spas', url: `${SITE_URL}/for/salons` }])],
    },
    '/google-guidelines': {
      html: `
      <h1>Google Policy Guidelines for Local Reviews</h1>
      <p>ZellonAI is built around Google's Maps User Generated Content Policy: no review gating, no incentivized reviews, and no pre-selected stars. ZellonAI is not affiliated with or endorsed by Google.</p>`,
      schemas: [bc([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Google Policy Guidelines', url: `${SITE_URL}/google-guidelines` }])],
    },
    '/about': {
      html: `
      <h1>About ZellonAI &amp; Solita Solutions</h1>
      <p>ZellonAI is developed and operated by Solita Solutions in Gaya, Bihar 824232, India. Contact: ${escapeHtml(COMPANY_INFO.email)}, ${escapeHtml(COMPANY_INFO.phoneDisplay)}.</p>`,
      schemas: [bc([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'About', url: `${SITE_URL}/about` }])],
    },
    '/contact': {
      html: `
      <h1>Contact ZellonAI (Solita Solutions)</h1>
      <p>Email: ${escapeHtml(COMPANY_INFO.email)} • Phone / WhatsApp: ${escapeHtml(COMPANY_INFO.phoneDisplay)} • Location: ${escapeHtml(COMPANY_INFO.addressLine)}.</p>`,
      schemas: [bc([{ name: 'Home', url: `${SITE_URL}/` }, { name: 'Contact', url: `${SITE_URL}/contact` }])],
    },
    '/legal': { html: `<h1>Legal &amp; Compliance Hub — ZellonAI</h1><p>Links to ZellonAI Privacy Policy, Terms of Service, Google Policy Guidelines, and Security &amp; GDPR documentation.</p>` },
    '/privacy': { html: `<h1>Privacy Policy — ZellonAI</h1><p>How Solita Solutions collects, stores, and protects business and customer feedback data on ZellonAI.</p>` },
    '/terms': { html: `<h1>Terms of Service — ZellonAI</h1><p>Terms and conditions governing ZellonAI subscriptions, trials, review portals, and partner accounts.</p>` },
    '/security': { html: `<h1>Security &amp; GDPR — ZellonAI</h1><p>Security architecture, TLS encryption, and data protection standards used by ZellonAI.</p>` },
  };
}

function main() {
  const templatePath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Missing built template at ${templatePath}. Run vite build first.`);
  }
  const template = fs.readFileSync(templatePath, 'utf8');
  const blogs = parseSeedBlogs();
  const staticBodies = buildStaticBodies(blogs);

  let count = 0;

  for (const [routePath, seo] of Object.entries(PUBLIC_ROUTE_SEO)) {
    const body = staticBodies[routePath];
    if (!body) continue;
    const html = replaceMetaAndInject(template, {
      title: seo.title,
      description: seo.description,
      canonicalUrl: seo.canonicalUrl,
      ogType: seo.ogType || 'website',
      robots: seo.robots,
      extraJsonLd: body.schemas,
      bodyHtml: renderShell(seo.title, body.html),
    });
    writeRoute(routePath, html);
    count++;
  }

  for (const post of blogs) {
    const canonicalUrl = `${SITE_URL}/blog/${post.slug}`;
    const blogSchema = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.excerpt,
      url: canonicalUrl,
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
      image: DEFAULT_OG_IMAGE,
      datePublished: post.publishedAt,
      dateModified: post.publishedAt,
      articleSection: post.category,
      author: {
        '@type': 'Organization',
        name: `ZellonAI (${COMPANY_INFO.legalName})`,
        url: `${SITE_URL}/about`,
      },
      publisher: {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: `ZellonAI (${COMPANY_INFO.legalName})`,
        url: `${SITE_URL}/`,
      },
    };
    const bcSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
        { '@type': 'ListItem', position: 3, name: post.title, item: canonicalUrl },
      ],
    };
    const bodyHtml = `
      <article>
        <p><a href="/">Home</a> &rsaquo; <a href="/blog">Blog</a> &rsaquo; ${escapeHtml(post.title)}</p>
        <h1>${escapeHtml(post.title)}</h1>
        <p><em>${escapeHtml(post.excerpt)}</em></p>
        <p>Last updated: ${LAST_UPDATED_LABEL} • By <a href="/about">ZellonAI (${escapeHtml(COMPANY_INFO.legalName)})</a></p>
        ${markdownToSimpleHtml(post.content)}
        <p><strong>Cite this guide:</strong> &ldquo;${escapeHtml(post.title)},&rdquo; ZellonAI (${escapeHtml(COMPANY_INFO.legalName)}), ${canonicalUrl}, last updated ${LAST_UPDATED_LABEL}.</p>
      </article>`;

    const html = replaceMetaAndInject(template, {
      title: `${post.title} — ZellonAI Blog`,
      description: post.excerpt,
      canonicalUrl,
      ogType: 'article',
      extraJsonLd: [blogSchema, bcSchema],
      bodyHtml: renderShell(post.title, bodyHtml),
    });
    writeRoute(`/blog/${post.slug}`, html);
    count++;
  }

  console.log(`[prerender] Successfully prerendered ${count} public routes (including ${blogs.length} blog guides).`);
}

main();
