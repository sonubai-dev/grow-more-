import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { toAppError } from '../lib/apiError';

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

export async function fetchPublishedBlogs(): Promise<BlogPost[]> {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase
    .from('blogs')
    .select('*')
    .eq('is_published', true)
    .order('published_at', { ascending: false });

  if (error) {
    if (error.code === 'PGRST205') return [];
    throw toAppError(error, 'Unable to load articles right now.');
  }

  return (data || []).map(mapSupabaseBlogRow);
}

export async function fetchPublishedBlogBySlug(slug: string): Promise<BlogPost | null> {
  if (!isSupabaseConfigured || !slug) return null;

  const { data, error } = await supabase
    .from('blogs')
    .select('*')
    .eq('slug', slug.trim())
    .eq('is_published', true)
    .maybeSingle();

  if (error) {
    if (error.code === 'PGRST205') return null;
    throw toAppError(error, 'Unable to load this article right now.');
  }

  return data ? mapSupabaseBlogRow(data) : null;
}
