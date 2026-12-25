-- ============================================================
-- ZellonAI Migration 004: SEO/GEO Blog CMS & Seed Articles
-- Run this script in Supabase SQL Editor.
-- Note: Seed text updated for Google review policy compliance.
-- For already-deployed databases, run 006_fix_blog_compliance.sql.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Create public.blogs table
CREATE TABLE IF NOT EXISTS public.blogs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  excerpt text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  cover_image text NULL,
  category text NOT NULL DEFAULT 'Business Growth',
  tags text[] NOT NULL DEFAULT ARRAY[]::text[],
  author_name text NOT NULL DEFAULT 'ZellonAI Team',
  is_published boolean NOT NULL DEFAULT true,
  published_at timestamptz NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for fast slug lookups, published listing, and category filtering
CREATE UNIQUE INDEX IF NOT EXISTS idx_blogs_slug ON public.blogs (slug);
CREATE INDEX IF NOT EXISTS idx_blogs_published_at ON public.blogs (is_published, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_blogs_category ON public.blogs (category);

-- 2. Auto-update updated_at timestamp trigger
CREATE OR REPLACE FUNCTION public.touch_blogs_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.is_published = true AND NEW.published_at IS NULL THEN
    NEW.published_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_blogs_updated_at ON public.blogs;
CREATE TRIGGER trg_blogs_updated_at
  BEFORE UPDATE ON public.blogs
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_blogs_updated_at();

-- 3. Strict Row Level Security (RLS)
ALTER TABLE public.blogs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "blogs_public_select_published" ON public.blogs;
CREATE POLICY "blogs_public_select_published"
  ON public.blogs
  FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

REVOKE INSERT, UPDATE, DELETE ON public.blogs FROM anon, authenticated;
GRANT SELECT ON public.blogs TO anon, authenticated;

-- 4. Seed 5 Policy-Safe SEO Blog Posts (Idempotent via ON CONFLICT)
INSERT INTO public.blogs (
  title,
  slug,
  excerpt,
  content,
  cover_image,
  category,
  tags,
  author_name,
  is_published,
  published_at
) VALUES
(
  'How to Ask for Google Reviews Fairly for Your Shop in India (2026 Guide)',
  'how-to-get-more-5-star-google-reviews-for-your-shop-in-india-2026',
  'Practical strategies for Indian shops, clinics, salons, and cafes to ask every customer for honest feedback using counter QR stands built around Google''s review policies.',
  $post1$
For local shops, clinics, salons, restaurants, and electronics stores across India, **Google Reviews are the new word-of-mouth**. When a customer searches *"dentist near me"* or *"mobile repair shop in Patna"*, Google Maps surfaces local listings along with their ratings and recent customer feedback.

Yet most customers walk out of your shop without leaving a review—often because searching your business name on Google Maps takes too much effort. Making the review link easy to open from a counter QR code helps every customer share their honest experience in their own words.

## Why Asking Verbally at the Billing Counter Rarely Works

Most shopkeepers ask verbally: *"Bhaiya, Google pe review daal dena."* Customers nod, walk out, and forget quickly.

To make feedback easy without violating review policies:

- **Zero typing required:** Customers scan once with their phone camera or Google Lens.
- **Same ask for every customer:** Invite all customers—not just those who appear happy—to share honest feedback.
- **Give clear visual direction:** Place a clean, high-contrast A5 counter standee next to your billing counter or UPI QR code.

## Step 1: Put a Review QR Code on Your Billing Counter

**ZellonAI** generates a branded review page (`zellonai.online/r/your-shop`) designed around Google's review policies: no review gating, no incentives, and no pre-selected stars.

When any customer scans your counter QR code and selects a star rating (1 to 5):

- They see **the exact same two choices** regardless of their rating.
- **Post a review on Google** — opens your Google Business Profile review form directly so they can write in their own words.
- **Send private feedback** — sends a private note directly to your dashboard inbox so your team can follow up.

## Step 2: Use Printed A5 Counter Standees and A4 Wall Posters

Digital links alone are easy to forget in busy stores and medical clinics. Inside the ZellonAI dashboard, every business can download print-ready **A5 Counter Stand and A4 Poster** files (PDF and PNG) with your business name, scannable QR code, and clear call-to-action.

### Practical Placement Spots in Indian Shops

- **Near your billing counter / UPI standee** — customers already have their phone open while completing checkout.
- **Clinic reception desk & salon mirror frame** — visible while customers wait briefly for receipts or appointments.
- **Takeaway packaging & paper bags** — gives home delivery customers an easy way to share feedback later.

## Step 3: Reply to Every Google Review Thoughtfully

Active, respectful replies show prospective customers that you listen and care.

- Keep replies warm and specific without sounding scripted.
- Respond calmly to critical reviews and invite the customer to follow up offline.
- Never offer discounts, gifts, or cash for positive reviews — Google's policy prohibits incentivized reviews and review gating.

## Start Collecting Honest Feedback Today

**Ready to set up your counter QR?** [Create your Review QR on ZellonAI](https://zellonai.online/signup) and download your printable standee—same ask and same two choices for every customer.
$post1$,
  NULL,
  'Google SEO',
  ARRAY['Google Reviews', 'Local SEO India', 'QR Code', 'Shop Growth'],
  'ZellonAI Team',
  true,
  now() - interval '5 days'
),
(
  'Google Maps Local SEO Basics for Local Businesses, Cafes & Clinics',
  'how-to-rank-1-on-google-maps-for-local-businesses-cafes-clinics',
  'A practical Local SEO overview for Indian cafes, clinics, coaching centers, and retail stores focused on accurate profiles and policy-safe customer feedback.',
  $post2$
Getting listed on Google Maps is free, and keeping your profile accurate helps nearby customers find your business when they search for your products or services. Whether you run a neighborhood café, a dental clinic, or a coaching institute, clear business details and steady, genuine customer feedback both support local discovery.

Google describes local visibility around three main factors: **Relevance**, **Distance**, and **Prominence**. While you cannot change your shop's physical distance, you can improve Relevance and Prominence through consistent, policy-safe habits.

## 1. Optimize Your Google Business Profile Categories and Attributes

Start with accurate fundamentals on your Google Business Profile:

- **Choose the exact primary category:** Select *"Dental Clinic"* rather than *"Medical Center"*, or *"South Indian Restaurant"* instead of *"Cafe"* if that reflects your core service.
- **Add relevant secondary categories** covering services you actually provide.
- **Complete your services, hours, and contact fields** with clear descriptions so customers and search tools see accurate facts about your business.

## 2. Collect Steady, Genuine Feedback Over Time

Regular feedback from real customers is more useful than sudden, unnatural spikes.

### Practical Habits That Stay Policy-Safe

- Ask every customer the same neutral question after a visit.
- Never offer discounts or freebies in exchange for reviews.
- Avoid shared shop tablets or kiosks for customer Google sign-ins; let customers scan on their own phones.

## 3. Listen Through Both Public Reviews and Private Feedback

With **ZellonAI**, every customer who scans your QR code sees the same two choices for every rating (1 to 5 stars): **post a review on Google** in their own words, or **send private feedback** directly to your team. No gating, no incentives, and no pre-selected stars.

## 4. Maintain NAP Consistency and Real Photos

- **Exact NAP (Name, Address, Phone):** Keep your shop name, pin code, and phone number consistent across Google Maps, directories, Instagram, and your website.
- **Upload real shop photos periodically:** Storefront signage, menus, and clean interiors help visitors recognize your business.
- **Use Google Posts:** Share updated timings, events, and announcements when relevant.

## Build Local Trust With Honest Habits

**Want a clean, policy-safe QR feedback page?** [Get started on ZellonAI](https://zellonai.online/signup) to set up your branded review page and printable counter standee.
$post2$,
  NULL,
  'Google SEO',
  ARRAY['Google Maps SEO', 'Local Pack', 'Cafes', 'Clinics'],
  'ZellonAI Team',
  true,
  now() - interval '4 days'
),
(
  'Why Every Indian Shop Needs a Review QR Code Next to Their UPI Standee',
  'why-every-indian-shop-needs-a-review-qr-code-next-to-upi-standee',
  'Indian shoppers already scan UPI standees every day. Learn how placing a policy-safe Review QR standee beside it makes honest feedback easy.',
  $post3$
Walk into any shop, pharmacy, bakery, barber shop, or electronics outlet in India today, and one of the first things you see on the counter is a **UPI payment standee**. Shoppers are already comfortable opening their phone camera at checkout.

Placing a **Review QR Standee near your UPI QR** makes it simple for every customer to share honest feedback without searching manually.

## The "Phone Already in Hand" Advantage

Traditional feedback requests ask customers to open a browser, search your business name, and navigate menus. A counter QR reduces friction:

- **Simple scan:** Customers can open your feedback page directly from their phone camera.
- **Same ask for everyone:** Every customer gets the exact same question and the same two choices: post a review on Google or send private feedback.
- **No gating, no incentives:** Customers write in their own words with no pre-selected stars.

## Google Reviews Stay Helpful Over Time

Unlike short-lived flyers or one-time ad bursts, genuine customer feedback on your Google Business Profile stays visible to future shoppers researching your business.

1. Honest reviews help new visitors understand what to expect.
2. Thoughtful owner replies show responsiveness and care.
3. Private feedback notes give your team actionable ideas for service improvements.

## Transparent Pricing for Indian Shops

With **ZellonAI**, creating your branded Review Page and downloading an **A5 counter poster or A4 wall standee** is quick and straightforward:

- **14-Day Free Trial:** Generate your shop QR, test the two-choice flow, and print your counter poster.
- **Starter Plan (₹99/month):** Built for single-shop owners with unlimited QR scans, printable posters, and a private feedback inbox.
- **Growth Plan (₹499/month):** Up to 3 business locations and instant email alerts for private feedback.
- **Enterprise Plan (₹1,499/month):** Unlimited locations, multi-tenant portal, custom domain support, and webhooks.

## Print Yours Today

**Create your shop's counter standee:** [Generate your Review QR on ZellonAI](https://zellonai.online/?ref=blog_upi) and invite every customer to share honest feedback.
$post3$,
  NULL,
  'Business Growth',
  ARRAY['UPI Standee', 'QR Poster', 'Indian Retail', 'Footfall Growth'],
  'ZellonAI Team',
  true,
  now() - interval '3 days'
),
(
  'How to Handle Negative Customer Feedback Professionally and Build Trust',
  'how-to-handle-negative-customer-feedback-before-it-hurts-google-rating',
  'Constructive criticism helps improve your business. Learn how to offer a private feedback channel fairly—without review gating—and respond calmly to critical reviews.',
  $post4$
Every business owner eventually receives a critical review or hears about an unhappy visit. Constructive feedback is valuable for improving service quality—and handling it respectfully builds credibility with future customers.

Importantly, **Google's review policies prohibit review gating** (blocking unhappy customers from posting publicly or only inviting satisfied customers to Google). The right approach is transparency: give every customer the option to share publicly on Google **or** send private feedback directly to your team.

## Why Offering a Fair Private Channel Helps

When a customer has an issue during a visit, they often just want:

- To feel listened to quickly by the owner or manager.
- A straightforward apology, clarification, or practical resolution.
- An easy way to reach the business directly if they prefer a private conversation.

## How ZellonAI Handles Every Rating Fairly

On **ZellonAI**, every customer sees the **same question and the same two choices** regardless of whether they select 1, 2, 3, 4, or 5 stars:

### 1. Post a Review on Google
Any customer can open your Google Business Profile review form directly and share their honest experience in their own words. Stars are never pre-selected.

### 2. Send Private Feedback to Your Team
Any customer can also choose to send a private note with optional contact details directly to your ZellonAI dashboard inbox.

### 3. Instant Alerts on the ₹499 Growth Plan
Growth Plan businesses receive email alerts when customers submit private low-rating feedback, so your team can follow up promptly and resolve concerns thoughtfully.

## 3-Step Framework to Respond to Critical Feedback

1. **Follow up promptly:** Acknowledge their concern calmly without getting defensive.
2. **Offer a practical fix:** Listen to what happened and explain what you can do to make it right or improve next time.
3. **Track recurring themes:** Review feedback patterns inside your ZellonAI Analytics tab to address root causes.

## Build Trust Through Honest Listening

**Give every customer a fair voice:** [Start your free trial on ZellonAI](https://zellonai.online/signup) today.
$post4$,
  NULL,
  'Business Growth',
  ARRAY['Reputation Management', 'Negative Feedback', 'Customer Retention', 'ZellonAI'],
  'ZellonAI Team',
  true,
  now() - interval '2 days'
),
(
  'Earn Recurring Commission: Guide to the ZellonAI Student & Freelancer Program',
  'earn-50-per-active-business-zellonai-student-freelancer-program',
  'Step-by-step guide for college students and freelancers in India to earn recurring commissions for up to 5 paid billing months per active shop via the ZellonAI Partner Program.',
  $post5$
Looking for a straightforward side income during college or freelancing with zero joining fee?

The **ZellonAI Student & Freelancer Partner Program** lets students, campus ambassadors, and local digital freelancers earn recurring commissions for up to **5 paid billing months** per active shop they refer—paid directly via **UPI** once available balance reaches ₹200.

## Why Local Shops Use ZellonAI

- **14-day free trial + printable A5/A4 counter QR standee** — shopkeepers can test the flow before subscribing.
- **Transparent pricing:** Starter plan is **₹99/month**, Growth plan is **₹499/month**, and Enterprise is **₹1,499/month**.
- **Built around Google's review policies:** Same ask and same two choices for every customer—post on Google or send private feedback. No gating, no incentives, no pre-selected stars.

## How the 5-Month Recurring Commission Works

1. **Get your unique Partner Referral Link:** Sign up free at `zellonai.online/partner` and receive your trackable code (for example, `zellonai.online/?ref=RAHUL2026`).
2. **Onboard local businesses using your link:** When a shopkeeper signs up through your link, they appear in your Partner Dashboard as **`Free Signup`**.
3. **Earn on paid billing cycles (up to 5 months):** Free trial signups alone do **not** credit commission.
   - **₹99 Starter Plan Referral:** **₹50/month × 5 months** (up to ₹250 per shop).
   - **₹499 Growth Plan Referral:** **50% revenue share/month × 5 months** (₹249.50/month, up to ₹1,247.50 per shop).
4. **Withdraw via UPI:** Save your UPI ID inside `/partner`. Once your available balance reaches **₹200**, click **Request Payout** and receive an admin-verified UPI transfer with a UTR confirmation email.

## Join the Partner Program

Zero joining fee and clear tracking inside your dashboard.

**Ready to start?** [Visit the ZellonAI Partner Portal (`/partner`)](https://zellonai.online/partner), claim your unique referral code, and share ZellonAI with local businesses in your network.
$post5$,
  NULL,
  'Freelancing',
  ARRAY['Partner Program', 'Student Side Hustle', 'Earn via UPI', 'Freelancing India'],
  'ZellonAI Team',
  true,
  now() - interval '1 day'
)
ON CONFLICT (slug) DO NOTHING;

-- Refresh PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
