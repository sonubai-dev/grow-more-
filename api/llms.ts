import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../lib/server/adminAuth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).send('Method Not Allowed');
  }

  const blogLines: string[] = [];

  try {
    const readKey = process.env.SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY;
    const supabase = createClient(SUPABASE_URL, readKey);
    const { data } = await supabase
      .from('blogs')
      .select('title, slug, excerpt, category')
      .eq('is_published', true)
      .order('published_at', { ascending: false })
      .limit(50);

    (data || []).forEach((post: any) => {
      if (post?.slug && post?.title) {
        blogLines.push(
          `- [${post.title}](https://zellonai.online/blog/${post.slug}) (${post.category || 'Guide'}): ${post.excerpt || ''}`
        );
      }
    });
  } catch (err: any) {
    console.warn('[LLMs.txt API] Blog lookup warning:', err?.message || err);
  }

  const fallbackBlogs = [
    '- [How to Get More 5-Star Google Reviews for Your Shop in India (2026 Guide)](https://zellonai.online/blog/how-to-get-more-5-star-google-reviews-for-your-shop-in-india-2026)',
    '- [How to Rank #1 on Google Maps for Local Businesses, Cafes & Clinics](https://zellonai.online/blog/how-to-rank-1-on-google-maps-for-local-businesses-cafes-clinics)',
    '- [Why Every Indian Shop Needs a Review QR Code Next to Their UPI Standee](https://zellonai.online/blog/why-every-indian-shop-needs-a-review-qr-code-next-to-upi-standee)',
    '- [How to Handle Negative Customer Feedback Before It Hurts Your Google Rating](https://zellonai.online/blog/how-to-handle-negative-customer-feedback-before-it-hurts-google-rating)',
    '- [Earn ₹50 Per Active Business: Complete Guide to the ZellonAI Student & Freelancer Program](https://zellonai.online/blog/earn-50-per-active-business-zellonai-student-freelancer-program)',
  ];

  const markdown = `# ZellonAI (zellonai.online)

> Customer Feedback & Smart Google Review Growth SaaS for Indian Local Businesses, Clinics, Cafes, Salons, and Retail Shops — plus a UPI-powered 5-Month Recurring Student & Freelancer Partner Program.

ZellonAI helps Indian shopkeepers turn everyday billing-counter footfall into 5-star Google Maps reviews using printable A5/A4 Review QR standees placed beside their UPI scanner, while routing 1–3 star complaints to a private resolution dashboard so business owners can resolve customer issues before they hurt public Google ratings.

## Key Capabilities & Pricing (India / INR)
- **Smart QR Review Routing**: 4–5 star ratings route directly to the shop's Google Business Profile Review screen; 1–3 star ratings open a private feedback form for owner resolution.
- **Printable 300 DPI QR Counter Posters**: Instant A5 counter standee and A4 wall poster exports (PNG & PDF).
- **Pricing**:
  - **14-Day Free Trial**: Full onboarding + printable QR poster.
  - **Starter Plan (₹99/month)**: 1 business location, unlimited QR scans, smart review routing, analytics.
  - **Growth Plan (₹499/month)**: Up to 3 business locations + instant low-rating email alerts via Resend.

## Student & Freelancer Partner Program (5-Month Recurring)
- College students and freelancers can sign up free at [Partner Portal](https://zellonai.online/partner) to receive a unique referral code (\`https://zellonai.online/?ref=CODE\`).
- **Commission Rule**: Partners earn recurring commissions for up to **5 paid billing months** per active shop (not for free trial signups):
  - **₹99 Starter Plan Referral**: **₹50/month × 5 months** (up to ₹250 per shop).
  - **₹499 Growth Plan Referral**: **50% revenue share/month × 5 months** (₹249.50/month, up to ₹1,247.50 per shop).
- **Payouts**: Direct UPI payouts once available balance reaches ₹200.

## Core Links
- [ZellonAI Homepage](https://zellonai.online/): Overview, live interactive QR review simulator, features, and pricing.
- [ZellonAI Blog](https://zellonai.online/blog): Guides on Google Maps Local SEO, UPI counter QR strategies, reputation management, and freelancing.
- [Partner Program (/partner)](https://zellonai.online/partner): Student & freelancer referral dashboard and UPI payout requests.
- [Sitemap XML](https://zellonai.online/sitemap.xml): Machine-readable sitemap of all public pages and blog posts.
- [Google Compliance Guidelines](https://zellonai.online/google-guidelines): Policy adherence overview (no incentivized fake reviews).

## Published Guides & Articles
${(blogLines.length > 0 ? blogLines : fallbackBlogs).join('\n')}
`;

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).send(markdown);
}
