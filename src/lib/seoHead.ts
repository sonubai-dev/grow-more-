export interface PageSeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
  publishedTime?: string;
  modifiedTime?: string;
  authorName?: string;
  tags?: string[];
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
    image: params.imageUrl || 'https://zellonai.online/og-image.svg',
    datePublished: params.publishedAt,
    dateModified: params.updatedAt || params.publishedAt,
    articleSection: params.category,
    keywords: (params.tags || []).join(', '),
    author: {
      '@type': 'Person',
      name: params.authorName || 'ZellonAI Team',
    },
    publisher: {
      '@type': 'Organization',
      name: 'ZellonAI (Solita Solutions)',
      url: 'https://zellonai.online',
      logo: {
        '@type': 'ImageObject',
        url: 'https://zellonai.online/favicon.svg',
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
 * Applies dynamic SEO, Open Graph, and Twitter Card metadata on client navigation,
 * returning a cleanup callback that restores ZellonAI defaults on unmount.
 */
export function applyPageSeoMetadata(meta: PageSeoMetadata): () => void {
  if (typeof document === 'undefined') return () => {};

  const prevTitle = document.title;
  const canonicalEl = document.querySelector('link[rel="canonical"]');
  const prevCanonical = canonicalEl?.getAttribute('href') || 'https://zellonai.online';
  const prevDesc =
    document.querySelector('meta[name="description"]')?.getAttribute('content') || '';

  const ogImage = meta.ogImage || 'https://zellonai.online/og-image.svg';
  const ogType = meta.ogType || 'website';

  document.title = meta.title;
  upsertMetaTag('name', 'description', meta.description);
  if (canonicalEl) canonicalEl.setAttribute('href', meta.canonicalUrl);

  upsertMetaTag('property', 'og:type', ogType);
  upsertMetaTag('property', 'og:url', meta.canonicalUrl);
  upsertMetaTag('property', 'og:title', meta.title);
  upsertMetaTag('property', 'og:description', meta.description);
  upsertMetaTag('property', 'og:image', ogImage);

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:url', meta.canonicalUrl);
  upsertMetaTag('name', 'twitter:title', meta.title);
  upsertMetaTag('name', 'twitter:description', meta.description);
  upsertMetaTag('name', 'twitter:image', ogImage);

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
