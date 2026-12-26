import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronRight,
  Clock,
  QrCode,
  Sparkles,
  User,
  Wallet,
} from 'lucide-react';
import { Navbar } from '../../components/layout/Navbar';
import { Footer } from '../../components/layout/Footer';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { MarkdownRenderer } from '../../components/blog/MarkdownRenderer';
import {
  BlogPost,
  estimateReadTimeMinutes,
  fetchPublishedBlogBySlug,
} from '../../services/blogService';
import {
  applyPageSeoMetadata,
  buildBlogPostingJsonLd,
  buildBreadcrumbJsonLd,
  injectJsonLdScripts,
} from '../../lib/seoHead';

export const BlogPostPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setNotFound(false);

    fetchPublishedBlogBySlug(slug)
      .then((found) => {
        if (!mounted) return;
        if (!found) {
          setPost(null);
          setNotFound(true);
        } else {
          setPost(found);
        }
      })
      .catch(() => {
        if (mounted) setNotFound(true);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!post) return;

    const canonicalUrl = `https://zellonai.online/blog/${post.slug}`;
    const cleanMeta = applyPageSeoMetadata({
      title: `${post.title} — ZellonAI Blog`,
      description: post.excerpt || post.title,
      canonicalUrl,
      ogType: 'article',
      ogImage: post.coverImage || 'https://zellonai.online/og-image.png',
      publishedTime: post.publishedAt || post.createdAt,
      modifiedTime: post.updatedAt || post.publishedAt,
      authorName: post.authorName,
      tags: post.tags,
    });

    const cleanSchemas = injectJsonLdScripts([
      {
        id: 'seo-blog-posting-schema',
        schema: buildBlogPostingJsonLd({
          title: post.title,
          description: post.excerpt || post.title,
          url: canonicalUrl,
          imageUrl: post.coverImage,
          publishedAt: post.publishedAt || post.createdAt,
          updatedAt: post.updatedAt,
          authorName: post.authorName,
          category: post.category,
          tags: post.tags,
        }),
      },
      {
        id: 'seo-blog-breadcrumb-schema',
        schema: buildBreadcrumbJsonLd([
          { name: 'Home', url: 'https://zellonai.online/' },
          { name: 'Blog', url: 'https://zellonai.online/blog' },
          { name: post.title, url: canonicalUrl },
        ]),
      },
    ]);

    return () => {
      cleanMeta();
      cleanSchemas();
    };
  }, [post]);

  return (
    <div id="blog-post-page" className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {loading ? (
          <Card className="animate-pulse space-y-5 p-8">
            <div className="h-4 w-48 bg-slate-200 rounded" />
            <div className="h-9 w-5/6 bg-slate-200 rounded" />
            <div className="h-4 w-64 bg-slate-100 rounded" />
            <div className="h-64 w-full bg-slate-100 rounded-xl mt-6" />
          </Card>
        ) : notFound || !post ? (
          <Card className="text-center py-14 px-6">
            <h1 className="text-2xl font-bold text-slate-900">Article Not Found</h1>
            <p className="text-sm text-slate-600 mt-2">
              This blog post may have been moved or is no longer published.
            </p>
            <div className="mt-6">
              <Link to="/blog">
                <Button variant="primary" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                  Back to All Guides
                </Button>
              </Link>
            </div>
          </Card>
        ) : (
          <article>
            {/* Breadcrumb Navigation */}
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mb-6"
            >
              <Link to="/" className="hover:text-indigo-600 transition-colors">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <Link to="/blog" className="hover:text-indigo-600 transition-colors">
                Blog
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-800 font-medium truncate max-w-xs sm:max-w-md">
                {post.title}
              </span>
            </nav>

            <Card padding="lg" className="shadow-sm">
              {/* Article Header */}
              <div className="space-y-4 pb-6 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Badge variant="info" size="sm">
                    {post.category}
                  </Badge>
                  <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {estimateReadTimeMinutes(post.content)} min read
                  </span>
                </div>

                <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                  {post.title}
                </h1>

                {post.excerpt && (
                  <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                    {post.excerpt}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <User className="w-3.5 h-3.5 text-indigo-500" />
                    {post.authorName}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(post.publishedAt || post.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              </div>

              {post.coverImage && (
                <div className="my-6 rounded-2xl overflow-hidden border border-slate-100">
                  <img
                    src={post.coverImage}
                    alt={post.title}
                    className="w-full max-h-96 object-cover"
                  />
                </div>
              )}

              {/* Markdown Body */}
              <div className="mt-6">
                <MarkdownRenderer content={post.content} />
              </div>

              {/* Tags & Cite This Guide */}
              <div className="mt-8 pt-6 border-t border-slate-100 space-y-4">
                {post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {post.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-medium"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                  <p>
                    <strong className="text-slate-900">Published by:</strong>{' '}
                    <Link to="/about" className="text-indigo-600 hover:underline font-medium">
                      {post.authorName || 'ZellonAI Team'} (Solita Solutions)
                    </Link>
                    {' • '}
                    <span>
                      Updated{' '}
                      {new Date(post.updatedAt || post.publishedAt || post.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </span>
                  </p>
                  <p>
                    <strong className="text-slate-900">Cite this guide:</strong> &ldquo;{post.title},&rdquo; ZellonAI (Solita Solutions), https://zellonai.online/blog/{post.slug}.
                  </p>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-indigo-600">
                  <Link to="/review-policy-checklist" className="hover:underline">
                    Google-Safe Review Checklist →
                  </Link>
                  <Link to="/review-gating-vs-asking-everyone" className="hover:underline">
                    Review Gating vs Asking Everyone →
                  </Link>
                  <Link to="/pricing" className="hover:underline">
                    View Canonical INR Pricing →
                  </Link>
                </div>
              </div>
            </Card>

            {/* Bottom Dual Viral CTA Banner */}
            <div className="mt-8 rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-7 sm:p-9 shadow-lg">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-300 mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                Grow Faster With ZellonAI
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Own a shop — or want to earn 5-month recurring commissions?
              </h2>
              <p className="text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">
                Shopkeepers can print a 300 DPI Review QR counter poster for their billing counter. College students and freelancers can join the free partner program for recurring commissions on paid referrals — current terms are listed on the <Link to="/partner" className="underline font-semibold text-white">partner page</Link>.
              </p>

              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <Link to="/signup">
                  <Button
                    variant="primary"
                    size="md"
                    leftIcon={<QrCode className="w-4 h-4" />}
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    Create Free Shop QR
                  </Button>
                </Link>
                <Link to="/partner">
                  <Button
                    variant="outline-white"
                    size="md"
                    leftIcon={<Wallet className="w-4 h-4" />}
                  >
                    Join Partner Program (5-Mo Recurring)
                  </Button>
                </Link>
              </div>
            </div>

            <div className="mt-6">
              <Link
                to="/blog"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to all articles
              </Link>
            </div>
          </article>
        )}
      </main>

      <Footer />
    </div>
  );
};
