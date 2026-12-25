# ZellonAI — SEO, AEO & GEO Architecture

Last updated: **December 25, 2026**
Canonical host: `https://zellonai.online` (non-www)
Legal entity: **Solita Solutions**, Gaya, Bihar 824232, India

---

## 1. Non-Negotiable Truth & Policy Rules
- No fabricated `aggregateRating`, `reviewCount`, customer counts, testimonials, awards, or statistics.
- Built around Google's review policies — **not affiliated with or endorsed by Google**.
- Primary policy source verified December 25, 2026: https://support.google.com/contributionpolicy/answer/7400114 (prohibits practices that *"discourage or prohibit negative reviews, or selectively solicit positive reviews from customers"*).
- Canonical INR pricing (`lib/server/security.ts` -> `SERVER_PLAN_PRICING_INR`):
  - **Starter:** `₹99/month` (1 location)
  - **Growth:** `₹499/month` (up to 3 locations + instant email alerts for private feedback)
  - **Enterprise:** `₹1,499/month` (unlimited locations, multi-tenant portal, custom domain, webhooks)
- Canonical Partner terms (`src/services/partnerService.ts`):
  - No commission for free trial signups
  - `₹99` Starter referral: `₹50/month × 5 months` (up to `₹250`/shop)
  - `₹499` Growth referral: `50% share/month × 5 months` (`₹249.50/month`, up to `₹1,247.50`/shop)
  - Minimum UPI payout: `₹200`

---

## 2. Intent-Based Keyword & Topic Map
> Note: Search volumes are intentionally **omitted (unverified)** rather than fabricated. Clusters are organized by user intent.

| Cluster | Intent | Target Queries | Target Page(s) |
|---|---|---|---|
| 1. Review policy & compliance | Informational / Trust | "Google review policy", "what is review gating", "can I ask only happy customers for reviews", "can I offer discounts for Google reviews" | `/review-gating-vs-asking-everyone`, `/review-policy-checklist`, `/google-guidelines` |
| 2. How to ask fairly | Commercial-investigational | "how to ask for Google reviews India", "Google review QR code", "counter script for asking reviews" | `/blog`, `/blog/how-to-get-more-5-star-google-reviews-for-your-shop-in-india-2026`, `/review-policy-checklist` |
| 3. Product & pricing | Commercial | "review management software for small business India", "ZellonAI pricing" | `/`, `/pricing` |
| 4. Sector playbooks | Commercial / Local | "customer feedback system for cafes India", "dental clinic feedback QR", "salon review QR India" | `/for/cafes`, `/for/dental-clinics`, `/for/salons` |
| 5. Partner program | Partner acquisition | "ZellonAI partner program", "recurring referral program for printers designers India" | `/partner`, `/blog/earn-50-per-active-business-zellonai-student-freelancer-program` |
| 6. Brand & entity | Navigational / Trust | "Solita Solutions ZellonAI", "contact ZellonAI" | `/about`, `/contact`, `/privacy`, `/terms`, `/security` |

---

## 3. Page & Structured Data Inventory

| Route | Indexable | JSON-LD Schema | Prerendered |
|---|---|---|---|
| `/` | Yes | `Organization` (`#organization`), `WebSite` (`#website`), `SoftwareApplication` (`#software`, no `aggregateRating`), `FAQPage`, `BreadcrumbList` | Yes |
| `/pricing` | Yes | `BreadcrumbList`, `FAQPage` | Yes |
| `/partner` | Yes | `BreadcrumbList` | Yes |
| `/blog` | Yes | `BreadcrumbList`, `Blog` | Yes |
| `/blog/:slug` (5 seed posts) | Yes | `BlogPosting`, `BreadcrumbList` | Yes |
| `/review-policy-checklist` | Yes | `BreadcrumbList`, `HowTo`, `FAQPage` | Yes |
| `/review-gating-vs-asking-everyone` | Yes | `BreadcrumbList`, `FAQPage` | Yes |
| `/for/cafes` | Yes | `BreadcrumbList`, `FAQPage` | Yes |
| `/for/dental-clinics` | Yes | `BreadcrumbList`, `FAQPage` | Yes |
| `/for/salons` | Yes | `BreadcrumbList`, `FAQPage` | Yes |
| `/google-guidelines` | Yes | `BreadcrumbList` | Yes |
| `/about` | Yes | `Organization`, `BreadcrumbList` | Yes |
| `/contact` | Yes | `Organization`, `BreadcrumbList` | Yes |
| `/legal`, `/privacy`, `/terms`, `/security` | Yes | Static shell | Yes |
| `/r/:slug` | `noindex, follow` | Dynamic `LocalBusiness` only (never indexed) | No (dynamic SPA) |
| `/login`, `/signup`, `/forgot-password` | `noindex, nofollow` | None | No |
| `/dashboard/*`, `/admin/*` | Disallowed in `robots.txt` | None | No |
| Unknown (`*` -> `NotFoundPage`) | `noindex, follow` | None | No |

---

## 4. Build-Time Prerendering (SSG) Approach
- Script: `scripts/prerender.ts` executed automatically by `npm run build` (`vite build && tsx scripts/prerender.ts`).
- Generates route-specific `dist/<route>/index.html` files with unique `<title>`, `<meta name="description">`, `<link rel="canonical">`, Open Graph/Twitter tags, route-specific JSON-LD, and full readable semantic HTML inside `<div id="root">`.
- React's `createRoot` mounts normally in browsers and replaces the static shell with the interactive SPA.
- **Limitation / Follow-up:** Blog posts newly created in Supabase after build time will be served by the SPA fallback until the next Vercel rebuild; consider triggering a Vercel Deploy Hook on blog publish for instant prerendering.

---

## 5. GEO Setup (`llms.txt` & `llms-full.txt`)
- `vercel.json` rewrites `/llms.txt` -> `/api/llms` and `/llms-full.txt` -> `/api/llms?format=full` (zero extra serverless functions; stays under Vercel Hobby 12-function cap).
- Reads canonical INR pricing directly from `lib/server/security.ts` (`SERVER_PLAN_PRICING_INR`).
- `public/robots.txt` explicitly allows `Googlebot`, `Bingbot`, `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `ClaudeBot`, `Google-Extended`, `Applebot`, `Applebot-Extended`, and `CCBot`.
- `/r/*` is intentionally **not** blocked in `robots.txt` so crawlers can read `<meta name="robots" content="noindex, follow">`.

---

## 6. Prioritized Content Backlog
1. **P1 — Comparison:** "ZellonAI vs a Plain Google Review QR Code" (honest, factual comparison table, no competitor disparagement).
2. **P1 — Sector:** `/for/gyms` and `/for/coaching-institutes` (distinct workflows & scripts).
3. **P2 — Sector:** `/for/retail-shops` (general kirana / electronics / apparel billing counter tips).
4. **P2 — Hindi/Hinglish Hub:** Add dedicated Hinglish guides with `hreflang` only once true localized pages exist.
5. **P2 — Live Blog Hook:** Trigger Vercel rebuild webhook when a blog post is published in `/admin/blogs`.

---

## 7. Manual Off-Site Entity & Measurement Checklist
- [ ] **Google Search Console:** Verify `https://zellonai.online` via DNS TXT record and submit `https://zellonai.online/sitemap.xml`.
- [ ] **Bing Webmaster Tools:** Import from GSC or verify DNS; submit sitemap.
- [ ] **Schema Validation:** Test `/`, `/pricing`, `/review-policy-checklist`, and a `/blog/:slug` URL in Google Rich Results Test and Schema.org Validator.
- [ ] **Social & Directory Consistency:** Ensure LinkedIn, Instagram, Facebook, YouTube, and Google Business Profile (if eligible) use the exact name (`ZellonAI` by `Solita Solutions`), URL (`https://zellonai.online`), and description.
- [ ] **GA4 AI Referral Tracking:** Add a custom channel group matching referrers `chatgpt.com`, `perplexity.ai`, `gemini.google.com`, `copilot.microsoft.com`, `claude.ai`.
- [ ] **Monthly AI Citation Audit:** Test 5 prompts (e.g., *"Google-safe review QR code software India"*, *"review gating alternatives for Indian cafes"*, *"ZellonAI pricing"*) across ChatGPT, Perplexity, and Gemini; log citations and factual drift.
- [ ] **Quarterly Refresh:** Re-verify `https://support.google.com/contributionpolicy/answer/7400114` and update `LAST_UPDATED_DATE` in `src/lib/seoConfig.ts`, `api/llms.ts`, and `api/sitemap.ts`.

---

## 8. Items Requiring Owner Input
1. **Apply Live DB Migration:** Run `supabase/migrations/006_fix_blog_compliance.sql` in the live Supabase SQL Editor so existing blog rows match the prerendered compliant text.
2. **Real Social Profile URLs:** Add `sameAs` links to `#organization` schema only after confirming official LinkedIn/Instagram/YouTube URLs.
3. **GST / Tax & Refund Terms:** Confirm whether `₹99`, `₹499`, and `₹1,499` are GST-inclusive or exclusive, and state clearly on `/pricing` and `/terms`.
4. **Founder / Author Bio:** Confirm whether you want a named individual founder bio on `/about` and blog posts.
5. **Google Business Profile Status:** Confirm whether Solita Solutions maintains a verified GBP listing in Gaya, Bihar.
6. **Domain / DNS Redirects:** Verify in Vercel Domains that `www.zellonai.online` issues a 301/308 redirect to `https://zellonai.online` (non-www canonical host).
7. **Unused Component Cleanup:** `src/components/public/ReviewTemplateGenerator.tsx` is no longer imported anywhere and can be deleted if unused.
