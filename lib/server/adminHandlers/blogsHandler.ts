import type { VercelRequest, VercelResponse } from '@vercel/node';
import { logAdminAuditEvent, VerifiedAdminContext } from '../adminAuth.js';

export function slugifyBlogTitle(input: string): string {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function normalizeTags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .map((t) => String(t || '').trim())
          .filter(Boolean)
          .slice(0, 15)
      )
    );
  }
  if (typeof raw === 'string') {
    return Array.from(
      new Set(
        raw
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 15)
      )
    );
  }
  return [];
}

function mapBlogRow(row: any) {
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

export async function handleAdminBlogs(
  req: VercelRequest,
  res: VercelResponse,
  admin: VerifiedAdminContext,
  blogId?: string
) {
  const { adminClient } = admin;

  if (req.method === 'GET' && !blogId) {
    try {
      const { data, error } = await adminClient
        .from('blogs')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        if (error.code === 'PGRST205' || error.message?.includes('blogs')) {
          return res.status(503).json({
            error:
              'Blogs table is not set up in Supabase yet. Run supabase/migrations/004_blog_cms_seo.sql first.',
          });
        }
        throw new Error(error.message);
      }

      return res.status(200).json({ blogs: (data || []).map(mapBlogRow) });
    } catch (err: any) {
      console.error('[Admin Blogs GET Error]:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to fetch blogs.' });
    }
  }

  if (req.method === 'POST' && !blogId) {
    const body = req.body || {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const content = typeof body.content === 'string' ? body.content.trim() : '';
    const excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim() : '';
    const slug = slugifyBlogTitle(typeof body.slug === 'string' && body.slug.trim() ? body.slug : title);
    const category = typeof body.category === 'string' && body.category.trim()
      ? body.category.trim().slice(0, 60)
      : 'Business Growth';
    const coverImage =
      typeof body.coverImage === 'string' && body.coverImage.trim()
        ? body.coverImage.trim().slice(0, 500)
        : null;
    const authorName =
      typeof body.authorName === 'string' && body.authorName.trim()
        ? body.authorName.trim().slice(0, 80)
        : 'ZellonAI Team';
    const isPublished = body.isPublished !== false;
    const tags = normalizeTags(body.tags);

    if (title.length < 4 || !slug || content.length < 20) {
      return res.status(400).json({
        error: 'Title (min 4 chars), valid slug, and Markdown content (min 20 chars) are required.',
      });
    }

    try {
      const nowIso = new Date().toISOString();
      const { data, error } = await adminClient
        .from('blogs')
        .insert([
          {
            title,
            slug,
            excerpt: excerpt || content.replace(/[#*_>`-]/g, '').slice(0, 155).trim(),
            content,
            cover_image: coverImage,
            category,
            tags,
            author_name: authorName,
            is_published: isPublished,
            published_at: isPublished ? nowIso : null,
          },
        ])
        .select('*')
        .single();

      if (error) {
        if (error.code === '23505') {
          return res.status(409).json({ error: 'A blog post with this slug already exists.' });
        }
        throw new Error(error.message);
      }

      await logAdminAuditEvent({
        adminClient,
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: 'create_blog',
        targetType: 'blog',
        targetId: data.id,
        details: { slug: data.slug, isPublished: data.is_published, category: data.category },
      });

      return res.status(201).json({
        success: true,
        blog: mapBlogRow(data),
        revalidatedPaths: ['/blog', `/blog/${data.slug}`, '/sitemap.xml', '/llms.txt'],
      });
    } catch (err: any) {
      console.error('[Admin Blogs POST Error]:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to create blog post.' });
    }
  }

  if ((req.method === 'PUT' || req.method === 'PATCH') && blogId) {
    const body = req.body || {};
    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (typeof body.title === 'string') {
      const cleanTitle = body.title.trim();
      if (cleanTitle.length < 4) {
        return res.status(400).json({ error: 'Title must be at least 4 characters.' });
      }
      updates.title = cleanTitle;
    }

    if (typeof body.slug === 'string') {
      const cleanSlug = slugifyBlogTitle(body.slug);
      if (!cleanSlug) return res.status(400).json({ error: 'Invalid slug provided.' });
      updates.slug = cleanSlug;
    }

    if (typeof body.excerpt === 'string') updates.excerpt = body.excerpt.trim();
    if (typeof body.content === 'string') {
      const cleanContent = body.content.trim();
      if (cleanContent.length < 20) {
        return res.status(400).json({ error: 'Content must be at least 20 characters.' });
      }
      updates.content = cleanContent;
    }
    if (body.coverImage !== undefined) {
      updates.cover_image =
        typeof body.coverImage === 'string' && body.coverImage.trim()
          ? body.coverImage.trim().slice(0, 500)
          : null;
    }
    if (typeof body.category === 'string' && body.category.trim()) {
      updates.category = body.category.trim().slice(0, 60);
    }
    if (body.tags !== undefined) updates.tags = normalizeTags(body.tags);
    if (typeof body.authorName === 'string' && body.authorName.trim()) {
      updates.author_name = body.authorName.trim().slice(0, 80);
    }
    if (typeof body.isPublished === 'boolean') {
      updates.is_published = body.isPublished;
      if (body.isPublished) {
        updates.published_at = new Date().toISOString();
      }
    }

    try {
      const { data, error } = await adminClient
        .from('blogs')
        .update(updates)
        .eq('id', blogId)
        .select('*')
        .single();

      if (error) {
        if (error.code === '23505') {
          return res.status(409).json({ error: 'Another post already uses that slug.' });
        }
        throw new Error(error.message);
      }

      await logAdminAuditEvent({
        adminClient,
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: 'update_blog',
        targetType: 'blog',
        targetId: blogId,
        details: { slug: data.slug, isPublished: data.is_published },
      });

      return res.status(200).json({
        success: true,
        blog: mapBlogRow(data),
        revalidatedPaths: ['/blog', `/blog/${data.slug}`, '/sitemap.xml', '/llms.txt'],
      });
    } catch (err: any) {
      console.error('[Admin Blogs PUT Error]:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to update blog post.' });
    }
  }

  if (req.method === 'DELETE' && blogId) {
    try {
      const { data, error } = await adminClient
        .from('blogs')
        .delete()
        .eq('id', blogId)
        .select('id, slug')
        .maybeSingle();

      if (error) throw new Error(error.message);
      if (!data) return res.status(404).json({ error: 'Blog post not found.' });

      await logAdminAuditEvent({
        adminClient,
        adminUserId: admin.userId,
        adminEmail: admin.email,
        action: 'delete_blog',
        targetType: 'blog',
        targetId: blogId,
        details: { deletedSlug: data.slug },
      });

      return res.status(200).json({
        success: true,
        id: blogId,
        revalidatedPaths: ['/blog', `/blog/${data.slug}`, '/sitemap.xml', '/llms.txt'],
      });
    } catch (err: any) {
      console.error('[Admin Blogs DELETE Error]:', err?.message || err);
      return res.status(500).json({ error: err?.message || 'Failed to delete blog post.' });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
