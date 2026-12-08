import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Plus,
  Edit3,
  Trash2,
  ExternalLink,
  RefreshCw,
  Eye,
  Code2,
  AlertCircle,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { MarkdownRenderer } from '../../components/blog/MarkdownRenderer';
import { BLOG_CATEGORIES, BlogPost, slugifyBlogTitle } from '../../services/blogService';
import { adminApiService, AdminForbiddenError } from '../../services/adminApiService';
import { useToast } from '../../context/ToastContext';

interface BlogFormState {
  id: string | null;
  title: string;
  slug: string;
  slugManuallyEdited: boolean;
  category: string;
  excerpt: string;
  coverImage: string;
  tagsText: string;
  authorName: string;
  isPublished: boolean;
  content: string;
}

const EMPTY_FORM: BlogFormState = {
  id: null,
  title: '',
  slug: '',
  slugManuallyEdited: false,
  category: 'Business Growth',
  excerpt: '',
  coverImage: '',
  tagsText: 'Google Reviews, Local SEO, ZellonAI',
  authorName: 'ZellonAI Team',
  isPublished: true,
  content:
    '## Key Takeaways\n\nStart writing your SEO & AI-search friendly guide here...\n\n- Actionable point one\n- Actionable point two\n\n**Ready to grow?** [Create your Free Review QR on ZellonAI](https://zellonai.online/signup).',
};

export const AdminBlogsPage: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<BlogFormState>(EMPTY_FORM);
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadBlogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await adminApiService.getBlogs();
      setBlogs(res.blogs || []);
    } catch (err: any) {
      if (err instanceof AdminForbiddenError) {
        navigate('/', { replace: true });
        return;
      }
      const msg = err?.message || 'Failed to load blogs from backend.';
      setErrorMsg(msg);
      addToast('error', msg);
    } finally {
      setLoading(false);
    }
  }, [addToast, navigate]);

  useEffect(() => {
    loadBlogs();
  }, [loadBlogs]);

  const openNewEditor = () => {
    setForm(EMPTY_FORM);
    setEditorMode('write');
    setEditorOpen(true);
  };

  const openEditEditor = (post: BlogPost) => {
    setForm({
      id: post.id,
      title: post.title,
      slug: post.slug,
      slugManuallyEdited: true,
      category: post.category || 'Business Growth',
      excerpt: post.excerpt || '',
      coverImage: post.coverImage || '',
      tagsText: (post.tags || []).join(', '),
      authorName: post.authorName || 'ZellonAI Team',
      isPublished: post.isPublished,
      content: post.content || '',
    });
    setEditorMode('write');
    setEditorOpen(true);
  };

  const handleTitleChange = (val: string) => {
    setForm((prev) => ({
      ...prev,
      title: val,
      slug: prev.slugManuallyEdited ? prev.slug : slugifyBlogTitle(val),
    }));
  };

  const handleSaveBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanTags = form.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      if (form.id) {
        await adminApiService.updateBlog(form.id, {
          title: form.title,
          slug: form.slug || slugifyBlogTitle(form.title),
          excerpt: form.excerpt,
          content: form.content,
          coverImage: form.coverImage.trim() || null,
          category: form.category,
          tags: cleanTags,
          authorName: form.authorName,
          isPublished: form.isPublished,
        });
        addToast('success', 'Blog post updated successfully!');
      } else {
        await adminApiService.createBlog({
          title: form.title,
          slug: form.slug || slugifyBlogTitle(form.title),
          excerpt: form.excerpt,
          content: form.content,
          coverImage: form.coverImage.trim() || null,
          category: form.category,
          tags: cleanTags,
          authorName: form.authorName,
          isPublished: form.isPublished,
        });
        addToast(
          'success',
          form.isPublished ? 'New blog published & sitemap updated!' : 'Blog saved as draft!'
        );
      }

      setEditorOpen(false);
      await loadBlogs();
    } catch (err: any) {
      if (err instanceof AdminForbiddenError) {
        navigate('/', { replace: true });
        return;
      }
      addToast('error', err?.message || 'Failed to save blog post.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBlog = async (post: BlogPost) => {
    if (!window.confirm(`Delete "${post.title}" permanently? This cannot be undone.`)) return;

    setDeletingId(post.id);
    try {
      await adminApiService.deleteBlog(post.id);
      addToast('success', 'Blog post deleted.');
      await loadBlogs();
    } catch (err: any) {
      if (err instanceof AdminForbiddenError) {
        navigate('/', { replace: true });
        return;
      }
      addToast('error', err?.message || 'Failed to delete blog post.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div id="admin-blogs-page" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            SEO &amp; GEO Blog CMS
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Create, edit, and publish Markdown articles directly to /blog, /sitemap.xml, and /llms.txt.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
            onClick={loadBlogs}
            isLoading={loading}
          >
            Refresh
          </Button>
          <Button
            id="admin-write-blog-btn"
            variant="primary"
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={openNewEditor}
          >
            Write New Blog
          </Button>
        </div>
      </div>

      {errorMsg && (
        <Card className="border-rose-200 bg-rose-50/70">
          <div className="flex items-start gap-2.5 text-sm text-rose-800">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        </Card>
      )}

      {/* Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Article Title &amp; Slug</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Loading blog posts...
                  </td>
                </tr>
              ) : blogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500">
                    No blog posts yet. Click <strong>Write New Blog</strong> or run migration{' '}
                    <code className="font-mono text-xs">004_blog_cms_seo.sql</code> to seed 5 guides.
                  </td>
                </tr>
              ) : (
                blogs.map((post) => (
                  <tr key={post.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 max-w-md">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{post.title}</p>
                          <p className="text-xs font-mono text-slate-400 truncate">
                            /blog/{post.slug}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge variant="info" size="sm">
                        {post.category}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4">
                      {post.isPublished ? (
                        <Badge variant="success" size="sm">
                          <CheckCircle2 className="w-3 h-3" />
                          Published
                        </Badge>
                      ) : (
                        <Badge variant="warning" size="sm">
                          <Clock className="w-3 h-3" />
                          Draft
                        </Badge>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(post.publishedAt || post.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                          onClick={() => openEditEditor(post)}
                        >
                          Edit
                        </Button>

                        {post.isPublished && (
                          <a
                            href={`/blog/${post.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            View Live
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}

                        <Button
                          size="sm"
                          variant="danger"
                          leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                          isLoading={deletingId === post.id}
                          disabled={deletingId !== null}
                          onClick={() => handleDeleteBlog(post)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Blog Create / Edit Modal with Markdown Live Preview */}
      <Modal
        isOpen={editorOpen}
        onClose={() => !saving && setEditorOpen(false)}
        title={form.id ? 'Edit Blog Post' : 'Write New Blog Post'}
        description="Markdown-formatted SEO article published via backend service-role API."
        maxWidth="xl"
      >
        <form onSubmit={handleSaveBlog} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Article Title"
              placeholder="e.g. How to Get 5-Star Google Reviews in India"
              value={form.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              required
            />

            <Input
              label="URL Slug"
              placeholder="how-to-get-5-star-reviews"
              value={form.slug}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  slug: slugifyBlogTitle(e.target.value),
                  slugManuallyEdited: true,
                }))
              }
              required
              helperText={`Live URL: zellonai.online/blog/${form.slug || '...'}`}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
              >
                {BLOG_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Author Name"
              value={form.authorName}
              onChange={(e) => setForm((prev) => ({ ...prev, authorName: e.target.value }))}
            />

            <Input
              label="Cover Image URL (Optional)"
              placeholder="https://..."
              value={form.coverImage}
              onChange={(e) => setForm((prev) => ({ ...prev, coverImage: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Meta Description / Excerpt"
              placeholder="Concise 140-160 character SEO summary..."
              value={form.excerpt}
              onChange={(e) => setForm((prev) => ({ ...prev, excerpt: e.target.value }))}
              required
              helperText={`${form.excerpt.length} chars (ideal SEO range: 120–160 chars)`}
            />

            <Input
              label="Tags (Comma Separated)"
              placeholder="Google Reviews, Local SEO, QR Standee"
              value={form.tagsText}
              onChange={(e) => setForm((prev) => ({ ...prev, tagsText: e.target.value }))}
            />
          </div>

          {/* Markdown Editor + Live Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Article Content (Markdown)
              </label>
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setEditorMode('write')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    editorMode === 'write' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  Markdown
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    editorMode === 'preview' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Live Preview
                </button>
              </div>
            </div>

            {editorMode === 'write' ? (
              <textarea
                rows={12}
                required
                value={form.content}
                onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
                placeholder="Write with ## headings, **bold**, bullet lists (- ), and [CTAs](https://zellonai.online/signup)..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            ) : (
              <div className="w-full min-h-[280px] max-h-[380px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-5">
                <MarkdownRenderer content={form.content} />
              </div>
            )}
          </div>

          {/* Publish Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, isPublished: e.target.checked }))
                }
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-sm font-semibold text-slate-800">
                Publish immediately to /blog &amp; sitemap.xml
              </span>
            </label>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditorOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={saving}>
                {form.id ? 'Save Changes' : form.isPublished ? 'Publish Blog' : 'Save Draft'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
