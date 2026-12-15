import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Sparkles,
  Tag,
  AlertCircle,
} from 'lucide-react';
import { Navbar } from '../../components/layout/Navbar';
import { Footer } from '../../components/layout/Footer';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import {
  BlogPost,
  estimateReadTimeMinutes,
  fetchPublishedBlogs,
} from '../../services/blogService';
import { applyPageSeoMetadata, injectJsonLdScripts } from '../../lib/seoHead';

const FILTER_PILLS = ['All', 'Business Growth', 'Google SEO', 'Freelancing'] as const;

const CATEGORY_GRADIENTS: Record<string, string> = {
  'Google SEO': 'from-indigo-600 via-indigo-700 to-slate-900',
  'Business Growth': 'from-emerald-600 via-teal-700 to-slate-900',
  Freelancing: 'from-amber-500 via-orange-600 to-slate-900',
  'Product Updates': 'from-sky-600 via-blue-700 to-slate-900',
};

export const BlogListPage: React.FC = () => {
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const cleanMeta = applyPageSeoMetadata({
      title: 'ZellonAI Blog — Google Reviews, Local SEO & Shop Growth Guides (India)',
      description:
        'Actionable guides for Indian shopkeepers, clinics, cafes, and student freelancers on ranking #1 on Google Maps, smart QR posters, and earning ₹50 per referral.',
      canonicalUrl: 'https://zellonai.online/blog',
      ogType: 'website',
    });

    const cleanSchema = injectJsonLdScripts([
      {
        id: 'seo-blog-index-schema',
        schema: {
          '@context': 'https://schema.org',
          '@type': 'Blog',
          name: 'ZellonAI Growth & Local SEO Blog',
          url: 'https://zellonai.online/blog',
          description:
            'Guides on Google Maps Local SEO, counter Review QR codes, reputation management, and the ZellonAI Student Freelancer Partner Program.',
          publisher: {
            '@type': 'Organization',
            name: 'ZellonAI (Solita Solutions)',
            url: 'https://zellonai.online',
          },
        },
      },
    ]);

    return () => {
      cleanMeta();
      cleanSchema();
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchPublishedBlogs()
      .then((posts) => {
        if (mounted) {
          setBlogs(posts);
          setErrorMsg(null);
        }
      })
      .catch((err: any) => {
        if (mounted) {
          setErrorMsg(err?.userMessage || err?.message || 'Unable to load articles right now.');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const filteredBlogs = useMemo(() => {
    if (selectedCategory === 'All') return blogs;
    return blogs.filter(
      (b) => b.category.toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [blogs, selectedCategory]);

  return (
    <div id="blog-list-page" className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />

      {/* Hero Header */}
      <section className="bg-white border-b border-slate-200/80 py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold uppercase tracking-wider mb-4">
            <BookOpen className="w-3.5 h-3.5" />
            ZellonAI Resource Hub
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight max-w-3xl mx-auto">
            Local SEO, Google Reviews &amp; Growth Playbooks for Indian Shops
          </h1>
          <p className="text-base sm:text-lg text-slate-600 mt-4 max-w-2xl mx-auto leading-relaxed">
            Learn how clinics, cafés, salons, and retail stores turn daily UPI footfall into 5-star Google reviews — and how students earn 5-month recurring commissions.
          </p>

          {/* Category Filter Pills */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {FILTER_PILLS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Blog Grid */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {errorMsg && (
          <Card className="mb-8 border-rose-200 bg-rose-50/70">
            <div className="flex items-center gap-2.5 text-sm text-rose-800">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          </Card>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Card key={i} padding="none" className="overflow-hidden animate-pulse">
                <div className="h-44 bg-slate-200" />
                <div className="p-6 space-y-3">
                  <div className="h-4 w-24 bg-slate-200 rounded" />
                  <div className="h-6 w-full bg-slate-200 rounded" />
                  <div className="h-4 w-5/6 bg-slate-100 rounded" />
                </div>
              </Card>
            ))}
          </div>
        ) : filteredBlogs.length === 0 ? (
          <Card className="text-center py-14">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h2 className="text-lg font-bold text-slate-900">No articles in this category yet</h2>
            <p className="text-sm text-slate-500 mt-1">
              Check back soon or explore another category above.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBlogs.map((post) => {
              const readMins = estimateReadTimeMinutes(post.content);
              const gradient =
                CATEGORY_GRADIENTS[post.category] || 'from-indigo-600 via-indigo-700 to-slate-900';

              return (
                <Link
                  key={post.id}
                  to={`/blog/${post.slug}`}
                  className="group flex flex-col h-full"
                >
                  <Card
                    padding="none"
                    className="flex flex-col h-full overflow-hidden hover:border-indigo-300 hover:shadow-md transition-all duration-200"
                  >
                    {/* Cover Image / Gradient Fallback */}
                    {post.coverImage ? (
                      <div className="h-48 w-full overflow-hidden bg-slate-100">
                        <img
                          src={post.coverImage}
                          alt={post.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    ) : (
                      <div
                        className={`h-44 w-full bg-gradient-to-br ${gradient} p-5 flex flex-col justify-between text-white relative overflow-hidden`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-xs text-[11px] font-bold uppercase tracking-wider">
                            {post.category}
                          </span>
                          <Sparkles className="w-4 h-4 text-white/70" />
                        </div>
                        <p className="text-xs font-medium text-white/80 line-clamp-1">
                          zellonai.online • Growth Guide
                        </p>
                      </div>
                    )}

                    <div className="p-6 flex flex-col flex-1 justify-between">
                      <div>
                        <div className="flex items-center gap-3 text-xs text-slate-500 mb-3">
                          <Badge variant="info" size="sm">
                            <Tag className="w-3 h-3" />
                            {post.category}
                          </Badge>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {readMins} min read
                          </span>
                        </div>

                        <h2 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors leading-snug line-clamp-2">
                          {post.title}
                        </h2>

                        <p className="text-sm text-slate-600 mt-2.5 leading-relaxed line-clamp-3">
                          {post.excerpt}
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          {new Date(post.publishedAt || post.createdAt).toLocaleDateString(
                            'en-IN',
                            { day: '2-digit', month: 'short', year: 'numeric' }
                          )}
                        </span>
                        <span className="font-semibold text-indigo-600 inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                          Read Guide
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}

        {/* Bottom CTA Banner */}
        <div className="mt-14 rounded-3xl bg-slate-900 text-white p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              Ready to get 5-star Google reviews on autopilot?
            </h2>
            <p className="text-sm text-slate-300 mt-1.5 max-w-xl">
              Create your branded counter Review QR poster in 2 minutes, or join our Student &amp; Freelancer program to earn ₹50 per active shop.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/signup">
              <Button variant="primary" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
                Create Free QR
              </Button>
            </Link>
            <Link to="/partner">
              <Button variant="outline-white" size="md">
                Join Partner Program (₹50)
              </Button>
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};
