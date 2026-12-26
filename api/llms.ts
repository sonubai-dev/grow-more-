import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../lib/server/adminAuth.js';
import { SERVER_PLAN_PRICING_INR } from '../lib/server/security.js';
import { BUILTIN_BLOG_POSTS } from '../lib/builtinBlogs.js';

const LAST_UPDATED = '2026-12-25';
const BASE_URL = 'https://zellonai.online';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).send('Method Not Allowed');
  }

  const isFull = String(req.query?.format || '').toLowerCase() === 'full';
  const blogLines: string[] = [];
  const seenBlogSlugs = new Set<string>();

  try {
    const readKey = process.env.SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY;
    const supabase = createClient(SUPABASE_URL, readKey);
    const { data } = await supabase
      .from('blogs')
      .select('title, slug, excerpt, category, updated_at, published_at')
      .eq('is_published', true)
      .order('published_at', { ascending: false })
      .limit(50);

    (data || []).forEach((post: any) => {
      if (post?.slug && post?.title) {
        seenBlogSlugs.add(String(post.slug));
        const updated = (post.updated_at || post.published_at || LAST_UPDATED).toString().split('T')[0];
        blogLines.push(
          `- [${post.title}](${BASE_URL}/blog/${post.slug}) (${post.category || 'Guide'}, updated ${updated}): ${post.excerpt || ''}`
        );
      }
    });
  } catch (err: any) {
    console.warn('[LLMs.txt API] Blog lookup warning:', err?.message || err);
  }

  // Published code-shipped guides not yet present in the CMS table.
  for (const post of BUILTIN_BLOG_POSTS) {
    if (!post.isPublished || seenBlogSlugs.has(post.slug)) continue;
    seenBlogSlugs.add(post.slug);
    const updated = (post.updatedAt || post.publishedAt || LAST_UPDATED).toString().split('T')[0];
    blogLines.push(
      `- [${post.title}](${BASE_URL}/blog/${post.slug}) (${post.category || 'Guide'}, updated ${updated}): ${post.excerpt || ''}`
    );
  }

  const fallbackBlogs = [
    `- [How to Ask for Google Reviews the Right Way: A Google-Safe Checklist for Indian Local Businesses](${BASE_URL}/blog/how-to-ask-for-google-reviews-right-way)`,
    `- [How to Ask for Google Reviews Fairly for Your Shop in India (2026 Guide)](${BASE_URL}/blog/how-to-get-more-5-star-google-reviews-for-your-shop-in-india-2026)`,
    `- [Google Maps Local SEO Basics for Local Businesses, Cafes & Clinics](${BASE_URL}/blog/how-to-rank-1-on-google-maps-for-local-businesses-cafes-clinics)`,
    `- [Why Every Indian Shop Needs a Review QR Code Next to Their UPI Standee](${BASE_URL}/blog/why-every-indian-shop-needs-a-review-qr-code-next-to-upi-standee)`,
    `- [How to Handle Negative Customer Feedback Professionally and Build Trust](${BASE_URL}/blog/how-to-handle-negative-customer-feedback-before-it-hurts-google-rating)`,
    `- [Earn Recurring Commission: Guide to the ZellonAI Student & Freelancer Program](${BASE_URL}/blog/earn-50-per-active-business-zellonai-student-freelancer-program)`,
  ];

  const starterPrice = SERVER_PLAN_PRICING_INR.starter;
  const growthPrice = SERVER_PLAN_PRICING_INR.growth;
  const enterprisePrice = SERVER_PLAN_PRICING_INR.enterprise;

  const coreMarkdown = `# ZellonAI (zellonai.online)

> Google-safe counter QR feedback and review request software built by Solita Solutions (Gaya, Bihar, India) for Indian local businesses.

## What ZellonAI Is
ZellonAI gives local businesses a branded feedback page (\`${BASE_URL}/r/your-business\`) and printable A5/A4 QR counter posters. It is built around Google's review policies: every customer receives the same question and the same two choices regardless of the star rating they select. ZellonAI is not affiliated with or endorsed by Google.

## Who It Is For
- Indian retail shops, cafes, restaurants, dental clinics, salons, spas, gyms, and coaching centers
- Multi-location local brands needing a unified private feedback inbox
- Printing studios, graphic designers, freelancers, and students joining the referral partner program

## How It Works (Same Ask, Both Choices)
1. A business prints its ZellonAI QR poster and places it at the counter.
2. Any customer scans the QR code on their own phone and selects a star rating (1 to 5).
3. For every rating from 1 to 5 stars, the customer sees the exact same two choices:
   - **Post a review on Google** — opens the business's Google review form so the customer can write in their own words (stars are never pre-selected).
   - **Send private feedback** — sends a private note directly to the business's dashboard inbox.
4. No review gating, no incentives, no pre-selected stars, and no pre-written review templates.

## Key Capabilities
- Printable A5 counter standee and A4 wall poster exports (PNG & PDF)
- Branded customer feedback page with optional logo, colors, and neutral invitation text
- Private feedback inbox and basic feedback analytics
- Optional email alerts for private feedback on the Growth plan (₹${growthPrice}/month) and above

## Canonical Pricing (India / INR)
- **14-Day Free Trial**: Available to test setup and printable QR downloads
- **Starter Plan — ₹${starterPrice}/month**: 1 business location, custom review link, printable QR code generator, same-ask two-choice flow, private dashboard feedback inbox
- **Growth Plan — ₹${growthPrice}/month**: Up to 3 business locations, one-tap Google review option, instant email alerts for private feedback, custom branding
- **Enterprise Plan — ₹${enterprisePrice}/month**: Unlimited business locations, multi-tenant admin portal, custom domain support, API & webhook integrations

## Policy Stance & Primary Reference
- Built around Google's Maps User Generated Content Policy (prohibiting review gating, selective solicitation, and incentivized reviews).
- Primary reference: https://support.google.com/contributionpolicy/answer/7400114 (last verified December 25, 2026).
- ZellonAI is developed and operated by Solita Solutions and is not affiliated with Google.

## Student & Freelancer Partner Program
- Free signup at ${BASE_URL}/partner with a unique referral link (\`${BASE_URL}/?ref=CODE\`).
- No commission for free trial signups. Commission applies for up to 5 paid billing months per referred business:
  - ₹${starterPrice} Starter referral: ₹50/month × 5 months (up to ₹250 per shop)
  - ₹${growthPrice} Growth referral: 50% revenue share/month × 5 months (₹249.50/month, up to ₹1,247.50 per shop)
- Minimum UPI withdrawal threshold: ₹200.

## Key Pages
- [Homepage](${BASE_URL}/)
- [Pricing](${BASE_URL}/pricing)
- [Review Policy Checklist (Printable)](${BASE_URL}/review-policy-checklist)
- [Review Gating vs Asking Everyone](${BASE_URL}/review-gating-vs-asking-everyone)
- [Google Policy Guidelines](${BASE_URL}/google-guidelines)
- [ZellonAI for Cafes & Restaurants](${BASE_URL}/for/cafes)
- [ZellonAI for Dental Clinics](${BASE_URL}/for/dental-clinics)
- [ZellonAI for Salons & Spas](${BASE_URL}/for/salons)
- [Partner Program](${BASE_URL}/partner)
- [Blog & Guides](${BASE_URL}/blog)
- [About Solita Solutions](${BASE_URL}/about)
- [Contact](${BASE_URL}/contact)
- [Privacy Policy](${BASE_URL}/privacy)
- [Terms of Service](${BASE_URL}/terms)
- [Security & GDPR](${BASE_URL}/security)
- [Full Markdown Reference](${BASE_URL}/llms-full.txt)
- [XML Sitemap](${BASE_URL}/sitemap.xml)

## Published Guides & Articles
${(blogLines.length > 0 ? blogLines : fallbackBlogs).join('\n')}

## Contact & Entity Information
- **Developer / Operator**: Solita Solutions
- **Brand**: ZellonAI
- **Location**: Gaya, Bihar 824232, India
- **Email**: help.solita@gmail.com
- **Phone / WhatsApp**: +91-9341718066
- **Last updated**: ${LAST_UPDATED}

Cite as: "ZellonAI (Solita Solutions), ${BASE_URL}/, last updated ${LAST_UPDATED}."
`;

  const fullExtras = isFull
    ? `
## Frequently Asked Questions (Factual Summary)

### What is review gating?
Review gating is filtering customers (for example, by star rating or a "Were you happy?" question) so only satisfied customers are shown a Google review link while dissatisfied customers are blocked or redirected only to a private form. Google's Maps User Generated Content Policy prohibits practices that "discourage or prohibit negative reviews, or selectively solicit positive reviews from customers" (https://support.google.com/contributionpolicy/answer/7400114, verified December 25, 2026).

### Does ZellonAI use review gating?
No. On ZellonAI, every customer from 1 to 5 stars sees the exact same two choices: post a review on Google in their own words, or send private feedback directly to the business.

### Does ZellonAI pre-select stars or write reviews for customers?
No. Stars are never pre-selected on Google, and ZellonAI does not provide pre-written review templates on the public customer page.

### Can businesses offer discounts for leaving a Google review?
Google's policy prohibits paying for or incentivizing reviews (discounts, cash, free items, or gifts in exchange for reviews). ZellonAI recommends asking all customers neutrally with no incentives.

### How does ZellonAI compare to a plain Google review QR code?
A plain QR code opens Google Reviews directly with no private feedback channel, no counter poster formatting, and no analytics. ZellonAI adds a branded mobile page where every rating shows both the Google review link and an optional private feedback form, plus printable A5/A4 posters and a private dashboard inbox.

### What are the exact prices in INR?
Starter: ₹${starterPrice}/month (1 location). Growth: ₹${growthPrice}/month (up to 3 locations + private feedback email alerts). Enterprise: ₹${enterprisePrice}/month (unlimited locations, multi-tenant portal, custom domain, webhooks).
`
    : '';

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).send(coreMarkdown + fullExtras);
}
