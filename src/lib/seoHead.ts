import { COMPANY_INFO, DEFAULT_OG_IMAGE, SITE_URL } from './seoConfig';

export interface PageSeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
  ogImageAlt?: string;
  robots?: string;
  publishedTime?: string;
  modifiedTime?: string;
  authorName?: string;
  tags?: string[];
}

export function buildOrganizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: COMPANY_INFO.legalName,
    legalName: COMPANY_INFO.legalName,
    brand: { '@type': 'Brand', name: COMPANY_INFO.brandName },
    url: `${SITE_URL}/`,
    logo: {
      '@type': 'ImageObject',
      url: DEFAULT_OG_IMAGE,
      width: 1200,
      height: 630,
    },
    email: COMPANY_INFO.email,
    telephone: COMPANY_INFO.phoneE164,
    address: {
      '@type': 'PostalAddress',
      addressLocality: COMPANY_INFO.locality,
      addressRegion: COMPANY_INFO.region,
      postalCode: COMPANY_INFO.postalCode,
      addressCountry: COMPANY_INFO.country,
    },
  };
}

export function buildBlogPostingJsonLd(params: {
  title: string;
  description: string;
  url: string;
  imageUrl?: string | null;
  publishedAt: string;
  updatedAt?: string;
  authorName: string;
  category: string;
  tags?: string[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: params.title,
    description: params.description,
    url: params.url,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': params.url,
    },
    image: params.imageUrl || DEFAULT_OG_IMAGE,
    datePublished: params.publishedAt,
    dateModified: params.updatedAt || params.publishedAt,
    articleSection: params.category,
    keywords: (params.tags || []).join(', '),
    author: {
      '@type': 'Organization',
      name: params.authorName || `${COMPANY_INFO.brandName} (${COMPANY_INFO.legalName})`,
      url: `${SITE_URL}/about`,
    },
    publisher: {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: `${COMPANY_INFO.brandName} (${COMPANY_INFO.legalName})`,
      url: `${SITE_URL}/`,
      logo: {
        '@type': 'ImageObject',
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
      },
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildFaqPageJsonLd(
  faqs: Array<{ q: string; a: string }>
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };
}

export function buildHowToJsonLd(params: {
  name: string;
  description: string;
  steps: Array<{ name: string; text: string }>;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: params.name,
    description: params.description,
    step: params.steps.map((step, idx) => ({
      '@type': 'HowToStep',
      position: idx + 1,
      name: step.name,
      text: step.text,
    })),
  };
}

function upsertMetaTag(
  attr: 'name' | 'property',
  key: string,
  content: string
): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/**
 * Applies dynamic SEO, Open Graph, robots, and Twitter Card metadata on client navigation,
 * returning a cleanup callback that restores previous defaults on unmount.
 */
export function applyPageSeoMetadata(meta: PageSeoMetadata): () => void {
  if (typeof document === 'undefined') return () => {};

  const prevTitle = document.title;
  const canonicalEl = document.querySelector('link[rel="canonical"]');
  const prevCanonical = canonicalEl?.getAttribute('href') || `${SITE_URL}/`;
  const prevDesc =
    document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
  const prevRobots =
    document.querySelector('meta[name="robots"]')?.getAttribute('content') || 'index, follow';

  const ogImage = meta.ogImage || DEFAULT_OG_IMAGE;
  const ogImageAlt =
    meta.ogImageAlt || `${COMPANY_INFO.brandName} — Google-Safe QR Feedback & Review System`;
  const ogType = meta.ogType || 'website';

  document.title = meta.title;
  upsertMetaTag('name', 'description', meta.description);
  upsertMetaTag('name', 'robots', meta.robots || 'index, follow');
  if (canonicalEl) canonicalEl.setAttribute('href', meta.canonicalUrl);

  upsertMetaTag('property', 'og:type', ogType);
  upsertMetaTag('property', 'og:locale', 'en_IN');
  upsertMetaTag('property', 'og:url', meta.canonicalUrl);
  upsertMetaTag('property', 'og:title', meta.title);
  upsertMetaTag('property', 'og:description', meta.description);
  upsertMetaTag('property', 'og:image', ogImage);
  upsertMetaTag('property', 'og:image:alt', ogImageAlt);

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:url', meta.canonicalUrl);
  upsertMetaTag('name', 'twitter:title', meta.title);
  upsertMetaTag('name', 'twitter:description', meta.description);
  upsertMetaTag('name', 'twitter:image', ogImage);
  upsertMetaTag('name', 'twitter:image:alt', ogImageAlt);

  if (ogType === 'article' && meta.publishedTime) {
    upsertMetaTag('property', 'article:published_time', meta.publishedTime);
    upsertMetaTag(
      'property',
      'article:modified_time',
      meta.modifiedTime || meta.publishedTime
    );
  }

  return () => {
    document.title = prevTitle;
    if (canonicalEl) canonicalEl.setAttribute('href', prevCanonical);
    if (prevDesc) upsertMetaTag('name', 'description', prevDesc);
    upsertMetaTag('name', 'robots', prevRobots);
  };
}

export function injectJsonLdScripts(
  entries: Array<{ id: string; schema: Record<string, unknown> }>
): () => void {
  if (typeof document === 'undefined') return () => {};

  entries.forEach(({ id, schema }) => {
    let script = document.getElementById(id);
    if (!script) {
      script = document.createElement('script');
      script.id = id;
      script.setAttribute('type', 'application/ld+json');
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(schema);
  });

  return () => {
    entries.forEach(({ id }) => {
      document.getElementById(id)?.remove();
    });
  };
}
