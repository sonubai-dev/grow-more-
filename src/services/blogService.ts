import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { toAppError } from '../lib/apiError';
import { BUILTIN_BLOG_POSTS, type BuiltinBlogPost } from '../../lib/builtinBlogs';

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  category: string;
  tags: string[];
  authorName: string;
  isPublished: boolean;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
}

export const BLOG_CATEGORIES = [
  'Business Growth',
  'Google SEO',
  'Freelancing',
  'Product Updates',
] as const;

export function slugifyBlogTitle(input: string): string {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function estimateReadTimeMinutes(content: string): number {
  const words = String(content || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

function mapSupabaseBlogRow(row: any): BlogPost {
  return {
    id: row.id,
    title: row.title || '',
    slug: row.slug || '',
    excerpt: row.excerpt || '',
    content: row.content || '',
    coverImage: row.cover_image || null,
    category: row.category || 'Business Growth',
    tags: Array.isArray(row.tags) ? row.tags : [],
    authorName: row.author_name || 'ZellonAI Team',
    isPublished: Boolean(row.is_published),
    publishedAt: row.published_at || row.created_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function mapBuiltinBlogPost(post: BuiltinBlogPost): BlogPost {
  return { ...post };
}

function mergeBlogPosts(cmsPosts: BlogPost[]): BlogPost[] {
  const bySlug = new Map<string, BlogPost>();
  // Code-shipped guides are always available; a published CMS row with the
  // same slug takes precedence so admins can edit or unpublish from the CMS.
  for (const post of BUILTIN_BLOG_POSTS) {
    bySlug.set(post.slug, mapBuiltinBlogPost(post));
  }
  for (const post of cmsPosts) {
    if (post.slug) bySlug.set(post.slug, post);
  }
  return Array.from(bySlug.values()).sort((a, b) => {
    const aTime = new Date(a.publishedAt || a.createdAt || 0).getTime();
    const bTime = new Date(b.publishedAt || b.createdAt || 0).getTime();
    return bTime - aTime;
  });
}

export async function fetchPublishedBlogs(): Promise<BlogPost[]> {
  const builtinOnly = mergeBlogPosts([]);
  if (!isSupabaseConfigured) return builtinOnly;

  try {
    const { data, error } = await supabase
      .from('blogs')
      .select('*')
      .eq('is_published', true)
      .order('published_at', { ascending: false });

    if (error) {
      if (error.code === 'PGRST205') return builtinOnly;
      console.warn('[BlogService] CMS lookup failed, using shipped guides:', error.message);
      return builtinOnly;
    }

    return mergeBlogPosts((data || []).map(mapSupabaseBlogRow));
  } catch (err: any) {
    console.warn('[BlogService] CMS lookup threw, using shipped guides:', err?.message || err);
    return builtinOnly;
  }
}

export async function fetchPublishedBlogBySlug(slug: string): Promise<BlogPost | null> {
  const cleanSlug = String(slug || '').trim();
  if (!cleanSlug) return null;

  const builtin = BUILTIN_BLOG_POSTS.find((post) => post.slug === cleanSlug);
  if (!isSupabaseConfigured) return builtin ? mapBuiltinBlogPost(builtin) : null;

  try {
    const { data, error } = await supabase
      .from('blogs')
      .select('*')
      .eq('slug', cleanSlug)
      .eq('is_published', true)
      .maybeSingle();

    if (error) {
      if (error.code === 'PGRST205') return builtin ? mapBuiltinBlogPost(builtin) : null;
      console.warn('[BlogService] CMS slug lookup failed, using shipped guide:', error.message);
      return builtin ? mapBuiltinBlogPost(builtin) : null;
    }

    if (data) return mapSupabaseBlogRow(data);
    return builtin ? mapBuiltinBlogPost(builtin) : null;
  } catch (err: any) {
    console.warn('[BlogService] CMS slug lookup threw, using shipped guide:', err?.message || err);
    if (builtin) return mapBuiltinBlogPost(builtin);
    throw toAppError(err, 'Unable to load this article right now.');
  }
}
