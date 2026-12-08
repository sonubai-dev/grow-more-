-- ============================================================
-- ZellonAI Migration 004: SEO/GEO Blog CMS & Seed Articles
-- Run this script in Supabase SQL Editor.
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
-- Public users can ONLY SELECT published posts.
-- Public users are strictly blocked from INSERT/UPDATE/DELETE (writes go exclusively through backend SUPABASE_SERVICE_ROLE_KEY APIs).
ALTER TABLE public.blogs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "blogs_public_select_published" ON public.blogs;
CREATE POLICY "blogs_public_select_published"
  ON public.blogs
  FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

-- Ensure no direct client write grants leak through
REVOKE INSERT, UPDATE, DELETE ON public.blogs FROM anon, authenticated;
GRANT SELECT ON public.blogs TO anon, authenticated;

-- 4. Seed 5 High-Converting SEO & AI-Search Ready Blog Posts (Idempotent via ON CONFLICT)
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
  'How to Get More 5-Star Google Reviews for Your Shop in India (2026 Guide)',
  'how-to-get-more-5-star-google-reviews-for-your-shop-in-india-2026',
  'Learn proven strategies for Indian shops, clinics, salons, and cafes to turn daily footfall into 5-star Google reviews using counter QR stands and ZellonAI.',
  $post1$
For local shops, clinics, salons, restaurants, and electronics stores across India, **Google Reviews are the new word-of-mouth**. When a customer searches *"best dentist near me"* or *"mobile repair shop in Patna"*, Google Maps shows three top businesses first — and more than **87% of Indian buyers compare star ratings and recent review count** before walking in or calling.

Yet most happy customers walk out of your shop without leaving a review. Not because they were unhappy, but because searching your business name on Google Maps takes too much effort. Meanwhile, the one customer who had a small billing delay or waiting-time issue actively goes online to leave a 1-star rating.

In this 2026 playbook, we show you how Indian business owners are consistently generating **30 to 100+ genuine 5-star Google reviews every month** on autopilot.

## Why Asking Verbally at the Billing Counter Rarely Works

Most shopkeepers ask verbally: *"Bhaiya, Google pe review daal dena."* Customers nod, walk out, and forget within 10 seconds.

To turn offline footfall into online social proof, you must eliminate friction completely:

- **Zero typing required:** Customers should scan once with their phone camera or Google Lens.
- **Ask at peak happiness:** Request the scan right after billing, service delivery, or a compliment.
- **Give instant visual direction:** Place a bold, high-contrast A5 counter standee next to your PhonePe/GPay/Paytm QR code.

## Step 1: Put a Smart Review QR Code on Your Billing Counter

Unlike a static Google link that sends even frustrated customers directly to your public Google profile, **ZellonAI** generates a smart Review QR page (`zellonai.online/r/your-shop`) branded with your shop logo and colors.

When a customer scans your counter QR code:

- **Happy customers (4 or 5 stars)** are routed directly to your Google Business Profile "Write a Review" screen in one tap.
- **AI Review Helper (Optional)** suggests quick authentic wording so busy customers can post in under 15 seconds.
- **Unhappy customers (1 to 3 stars)** see a polite private feedback form instead of venting publicly on Google.

## Step 2: Use Printed A5 Counter Standees and A4 Wall Posters

Digital links alone are easy to forget, especially in busy kirana stores, optical shops, and medical clinics. Inside the ZellonAI dashboard, every business gets a **300 DPI print-ready A5 Counter Stand and A4 Poster** (available as instant PDF and PNG downloads) with your business name, scannable QR code, and clear call-to-action.

### Best Placement Spots in Indian Shops

- **Right beside your UPI QR standee** — customers already have their phone camera open while paying.
- **Clinic reception desk & salon mirror frame** — ideal while customers wait 30–60 seconds for change or receipts.
- **Takeaway packaging & paper bags** — sticker printouts turn home delivery orders into evening Google reviews.

## Step 3: Reply to Every Single Google Review Within 24 Hours

Google's local ranking algorithm rewards active owners. Replying to every review with the customer's name and your shop's city keyword signals trust to both shoppers and AI search engines.

- Keep replies warm and specific (e.g., *"Thank you Rahul ji for visiting our Gaya showroom!"*).
- Mention your core service naturally without keyword stuffing.
- Never offer cash discounts for 5-star reviews — Google's policy strictly prohibits incentivized fake reviews, and genuine organic velocity outperforms risky shortcuts every time.

## Start Growing Your 5-Star Reputation Today

You do not need expensive marketing agencies or complex CRM software to dominate your local neighborhood on Google Maps.

**Ready to double your 5-star reviews?** [Create your Free Review QR on ZellonAI](https://zellonai.online/signup) in under 2 minutes, download your printable shop standee, and start converting every happy walk-in customer into a 5-star Google advocate.
$post1$,
  NULL,
  'Google SEO',
  ARRAY['Google Reviews', 'Local SEO India', 'QR Code', 'Shop Growth'],
  'ZellonAI Team',
  true,
  now() - interval '5 days'
),
(
  'How to Rank #1 on Google Maps for Local Businesses, Cafes & Clinics',
  'how-to-rank-1-on-google-maps-for-local-businesses-cafes-clinics',
  'A practical Local SEO blueprint for Indian cafes, clinics, coaching centers, and retail stores to hit the Google Maps Top 3 Pack.',
  $post2$
Getting listed on Google Maps is free, yet **over 70% of clicks go strictly to the top 3 results** (known as the Local Pack). Whether you run a neighborhood café in Bengaluru, a dental clinic in Delhi, or a coaching institute in Patna, ranking in the Google Maps Top 3 directly decides how many daily calls, direction requests, and walk-in customers you receive.

Google determines your Local Pack rank using three core pillars: **Relevance**, **Distance**, and **Prominence**. While you cannot move your shop's physical distance, you have full control over Relevance and Prominence.

## 1. Optimize Your Google Business Profile Categories and Attributes

Most local businesses lose rankings on day one because they pick a vague primary category.

- **Choose the exact primary category:** Select *"Dental Clinic"* rather than *"Medical Center"*, or *"South Indian Restaurant"* instead of *"Cafe"* if that is your core offering.
- **Add 3–5 secondary categories** covering related services (e.g., *Cosmetic Dentist*, *Teeth Whitening Service*).
- **Complete every service & product field** with realistic INR pricing and local descriptions so AI search tools (Gemini, ChatGPT, Perplexity) extract accurate facts about your shop.

## 2. Focus on Review Velocity, Not Just Total Count

Having 200 reviews from 2022 looks outdated compared to a competitor receiving **15 fresh reviews every month in 2026**. Google calls this **Review Velocity**.

### Why Steady Weekly Reviews Beat One-Time Spikes

- Sudden bursts of 40 reviews in one weekend often trigger Google's spam filter and get removed.
- Consistent daily scans from real customers using mobile data at your shop counter build unstoppable trust signals.
- Encouraging customers to mention what they bought (e.g., *"cold coffee", "root canal", "bridal makeup"*) boosts keyword relevance inside Google Maps search.

## 3. Protect Your Star Rating Above 4.5 Stars

Cafes and clinics face brutal competition between 4.1★ and 4.8★. Customers filter Maps by *"4.5 and up"*, meaning a single unresolved bad experience can quietly hide your shop from high-intent buyers.

Using **ZellonAI Smart Routing**, 5-star customers go straight to Google Maps, while 1-to-3-star feedback goes straight to the owner's private dashboard (with instant Growth Plan email alerts) so you fix service issues privately before they damage your public rating.

## 4. Maintain NAP Consistency and Local Photos

- **Exact NAP (Name, Address, Phone):** Keep your shop name, pin code, and phone number identical across Google Maps, Justdial, Instagram, and your website.
- **Upload 2–3 real shop photos weekly:** Storefront signage, happy team moments, menu boards, and clean clinic interiors improve click-through rates dramatically.
- **Use Google Posts:** Announce festival offers, Sunday timings, and new arrivals once a week.

## Turn Your Storefront Into a Google Maps Magnet

Combining an accurate Google Business Profile with daily QR review collection makes ranking #1 predictable and affordable.

**Want automated Google Maps growth?** [Get started free on ZellonAI](https://zellonai.online/signup) and set up your branded review page and counter QR standee in minutes.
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
  'Indian shoppers already scan UPI standees multiple times a day. Discover how placing a Review QR standee right next to it brings free walk-in customers.',
  $post3$
Walk into any shop, pharmacy, bakery, barber shop, or electronics outlet in India today, and the very first thing you see on the counter is a **UPI payment standee**. Millions of Indian consumers pull out their smartphone camera multiple times a day without even thinking about it.

That habit created the biggest **zero-cost marketing opportunity** for small and medium Indian businesses: placing a **Smart Review QR Standee right next to your UPI QR**.

## The "Phone Already in Hand" Advantage

Traditional marketing asks customers to take out their phone, open a browser, type a website, and fill out a long form. Conversion rates are under 2%.

When a Review QR code sits 5 inches away from your UPI scanner:

- **Zero extra effort:** The customer already unlocked their smartphone and opened the camera or scanner app.
- **Instant post-service timing:** Payment happens at the exact moment a purchase is completed.
- **Sub-15 second flow:** Scanning a ZellonAI QR opens a fast, mobile-first page where tapping 5 stars takes two seconds.

## Paid Ads Stop When Money Runs Out — Google Reviews Compound Forever

Many local businesses spend ₹5,000 to ₹15,000 every month on boosted Instagram posts or local flyers. The moment you stop paying, your visibility drops back to zero.

Every 5-star Google review you collect via a counter QR standee stays on Google Maps permanently:

1. Your **Google Maps rank climbs higher** for local `"near me"` searches.
2. **Organic clicks and phone calls rise month after month** with zero ad spend.
3. New customers arriving in town choose your shop instantly over competitors with fewer reviews.

## How Much Does a Counter Review QR Cost?

With **ZellonAI**, creating your branded Review Page and downloading an **A5 counter poster or A4 wall standee** takes less than 2 minutes.

- **14-Day Free Trial:** Generate your shop QR, test smart routing, and paste the poster on your counter today.
- **Starter Plan (₹99/month):** Built for single-shop owners who want unlimited scans, printable A5/A4 posters, and clean feedback tracking.
- **Growth Plan (₹499/month):** Ideal for growing brands with up to 3 shop locations and instant low-rating email alerts.

## Print Yours Today and Watch Every Customer Count

Every customer who pays via UPI today can bring you three new customers tomorrow through Google Maps.

**Create your shop's counter standee now:** [Generate your Free Review QR on ZellonAI](https://zellonai.online/?ref=blog_upi) and place it next to your UPI standee before your next customer checks out.
$post3$,
  NULL,
  'Business Growth',
  ARRAY['UPI Standee', 'QR Poster', 'Indian Retail', 'Footfall Growth'],
  'ZellonAI Team',
  true,
  now() - interval '3 days'
),
(
  'How to Handle Negative Customer Feedback Before It Hurts Your Google Rating',
  'how-to-handle-negative-customer-feedback-before-it-hurts-google-rating',
  'One angry 1-star review can cost dozens of future customers. Learn how smart feedback interception and fast private resolution protect your Google rating.',
  $post4$
Every business owner knows the sinking feeling of opening Google Maps and seeing an unexpected **1-star review** from a customer you could have easily helped if they had simply spoken to you first.

Industry studies show that **it takes roughly 10 to 12 new 5-star reviews to recover the average rating drop from a single 1-star review**. Even worse, 94% of consumers say a string of unanswered negative reviews makes them choose a competitor.

The solution is not deleting criticism — in fact, genuine constructive feedback is gold for improving service quality. The smart move is **routing unhappy feedback to your private inbox before it reaches public search results**.

## Why Dissatisfied Customers Vent Publicly

When customers leave feeling unheard, angry, or ignored at a busy counter, Google Maps becomes their megaphone. Most unhappy customers just want:

- To feel listened to quickly by the owner or manager.
- A straightforward apology, replacement, or clarification.
- A simple channel to share what went wrong without arguing in front of other shoppers.

## How ZellonAI Smart Feedback Routing Works

Instead of sending every QR scan blindly to Google Maps, ZellonAI uses a **Smart Star Gate**:

### 1. Ratings 4 Stars & Above → Public Google Review
Satisfied shoppers tap **4 or 5 stars** and immediately see a direct button to post their appreciation on Google Business Profile — compounding your positive online reputation.

### 2. Ratings 1 to 3 Stars → Private Owner Resolution Form
If a customer selects **1, 2, or 3 stars**, ZellonAI gently opens a **private feedback form** asking what went wrong, along with their optional phone number or email so your team can resolve it directly.

### 3. Instant Alerts on the ₹499 Growth Plan
When a Growth Plan business receives a 1–3 star private submission, ZellonAI sends a **single clean real-time alert email** directly to the business owner with the star rating, comment, and customer contact details — enabling you to call the customer back within 15 minutes and turn a critic into a loyal repeat buyer.

## 3-Step Framework to Recover Any Unhappy Customer

1. **Call or message within 2 hours:** Acknowledge their concern calmly without getting defensive.
2. **Offer a practical fix:** Whether it is an exchange, complimentary follow-up check, or small goodwill gesture, resolving the issue locally builds immense respect.
3. **Update your internal checklist:** Track recurring feedback themes in your ZellonAI Analytics tab so staff fix root causes permanently.

## Protect Every Star You Have Earned

Do not wait until a preventable misunderstanding lowers your Google Maps average.

**Give unhappy customers a private voice and let happy customers shine on Google:** [Start your free trial on ZellonAI](https://zellonai.online/signup) today.
$post4$,
  NULL,
  'Business Growth',
  ARRAY['Reputation Management', 'Negative Feedback', 'Customer Retention', 'ZellonAI'],
  'ZellonAI Team',
  true,
  now() - interval '2 days'
),
(
  'Earn ₹50 Per Active Business: Complete Guide to the ZellonAI Student & Freelancer Program',
  'earn-50-per-active-business-zellonai-student-freelancer-program',
  'Step-by-step playbook for college students and freelancers in India to earn ₹50 per paid shop via the ZellonAI Partner Program with direct UPI payouts.',
  $post5$
Looking for a genuine, skill-building side income during college or freelancing without paying any joining fee or selling spammy courses?

The **ZellonAI Student & Freelancer Partner Program** lets students, campus ambassadors, and local digital freelancers earn **₹50 commission for every shop, café, clinic, or salon they help activate on a ZellonAI paid plan** — paid directly via **UPI** once your available balance hits ₹200.

## Why Local Shops Happily Say "Yes" to ZellonAI

Unlike selling expensive websites (₹15,000+) that small shopkeepers hesitate to buy, ZellonAI solves an obvious pain point at pocket-friendly pricing:

- **Free 14-day trial + instant printable A5/A4 counter QR standee** — shopkeepers see results immediately.
- **Starter plan is just ₹99/month** (less than ₹3.50/day) and **Growth plan is ₹499/month**.
- Every medical clinic, coaching class, salon, café, and mobile store already wants higher Google Maps ratings.

## How the Partner Commission Rule Works (100% Transparent)

Let us be completely clear so you know exactly when earnings are credited:

1. **Get your unique Partner Referral Link:** Sign up free at `zellonai.online/partner` and get your trackable code (for example, `zellonai.online/?ref=RAHUL2026`).
2. **Onboard local businesses using your link:** When a shopkeeper opens your referral link and signs up, they appear immediately in your Partner Dashboard as **`Free Signup`**.
3. **Earn ₹50 when they activate a paid plan:** Free trial signups alone do **not** credit commission (preventing fake spam signups). As soon as the shop subscribes to the ₹99 or ₹499 paid plan, Razorpay's webhook verifies the payment and automatically credits **₹50** to your balance with an email notification (`Paid Active - ₹50 Earned`).
4. **Withdraw cleanly via UPI:** Save your UPI ID (`yourname@okicici`, `@ybl`, etc.) inside `/partner`. Once your available balance reaches **₹200** (just 4 paid shops!), click **Request Payout** and receive your money with a verified UTR confirmation email.

## Realistic Weekly Playbook for Students

### Offline Neighborhood Walk (Best Conversion)
Walk through your college market street for 90 minutes on Saturday:
- Show a sample printable QR counter poster on your phone.
- Help interested salon, café, and clinic owners scan your `/partner` referral link right on their counter and set up their Google Review link in 2 minutes.
- Help them print the A5 poster from a nearby ₹10 print shop — shopkeepers love hands-on service!

### WhatsApp & Freelancer Outreach
Already designing logos, social posts, or visiting cards for local businesses? Add a **Review QR Poster** as a value-add bonus using your referral link, and earn recurring goodwill plus ₹50 per activated paid shop.

## Join the Partner Program in 60 Seconds

Zero investment. Zero inventory. Real B2B SaaS sales experience + real UPI income while studying.

**Ready to start earning?** [Visit the ZellonAI Partner Portal (`/partner`)](https://zellonai.online/partner), claim your unique referral code, and onboard your first local shop today!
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
