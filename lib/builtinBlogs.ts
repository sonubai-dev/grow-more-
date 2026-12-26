export interface BuiltinBlogPost {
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

/**
 * Code-shipped guides that render even if the CMS table is unavailable or the
 * row has not been inserted yet. A published CMS row with the same slug takes
 * precedence in blogService.
 */
export const BUILTIN_BLOG_POSTS: BuiltinBlogPost[] = [
  {
    id: 'builtin-how-to-ask-for-google-reviews-right-way',
    title: 'How to Ask for Google Reviews the Right Way: A Google-Safe Checklist for Indian Local Businesses',
    slug: 'how-to-ask-for-google-reviews-right-way',
    excerpt:
      'A practical, Google-safe guide for Indian local businesses: when to ask for reviews, what not to do, counter scripts and a free checklist.',
    coverImage: null,
    category: 'Google SEO',
    tags: ['Google Reviews', 'Review Policy', 'Counter QR', 'Local Business'],
    authorName: 'Sonu Kumar, Founder, ZellonAI',
    isPublished: true,
    publishedAt: '2026-12-26T12:00:00.000Z',
    createdAt: '2026-12-26T12:00:00.000Z',
    updatedAt: '2026-12-26T12:00:00.000Z',
    content: `**Asking for Google reviews isn’t hard. Asking consistently, without risking your listing, is.**

Most local businesses in India don’t have a review problem because customers are unhappy. They have a review problem because nobody asks at the right moment — and when someone does ask, it’s often done in a way that quietly bends the rules: only asking customers who look happy, offering a free dessert for five stars, or handing over a phone with the stars already selected.

This guide is a practical, Google-safe checklist for cafés, clinics, salons, shops and other local businesses: what Google’s policy says, when to ask, what to say at the counter and what to avoid. It is education, not legal advice — check the current policy before you decide. ZellonAI is not affiliated with or approved by Google.

## The 3 rules (quick answer)

If you remember nothing else, remember these three:

1. **Ask every customer the same way.** Do not decide who gets asked based on how happy they look, what they bought, or what rating you hope they’ll leave.
2. **Never offer gifts, discounts or freebies for a review.** Not for five stars, not for “honest feedback”, not for a photo. Incentives can make genuine reviews look biased and can put your listing at risk.
3. **Give every customer both options after they rate.** Let them choose: post on Google, or send you private feedback. Never pre-select stars, and never hide or discourage the unhappy feedback.

The rest of this guide shows how those rules look in daily practice.

## The one-page checklist at a glance

- **1. Same ask, every customer:** One question, one process, for every customer — happy or unhappy. **Never:** don’t “read the customer” and ask only the smiling ones.
- **2. Ask at the peak moment:** Ask right after service, at billing or checkout, while the experience is fresh. **Never:** don’t wait days and send a WhatsApp message out of the blue.
- **3. No incentives for reviews:** Ask for honest feedback with nothing offered in return. **Never:** no free dessert, discount, gift, cashback or “review ke liye free item”.
- **4. No pre-selected or influenced stars:** The customer picks 1–5 stars themselves and writes their own words. **Never:** don’t hand over a phone with 5 stars already filled, and don’t tell staff to “get 5 stars”.
- **5. Both options, every rating:** After the rating, every customer can choose Google or private feedback. **Never:** don’t hide, filter or discourage negative feedback.

**Weekly reset (15 minutes):** read private feedback, reply to new Google reviews honestly, check that the QR is still visible at the counter, and pick one small fix for the week. The full one-page checklist is available — details at the end.

## Why review gating is risky

“Review gating” (also called selective solicitation) is when a business asks only happy customers for a public review and steers unhappy ones somewhere private — for example, “4–5 stars go to Google, 1–3 stars go to a private form.”

It sounds clever. It’s also the kind of practice Google’s policy warns against. Google Business Profile Help, under **Prohibited & restricted content → Fake & misleading content and reviews**, lists what merchants may not do, including:

> “Discourage or prohibit negative reviews, or selectively solicit positive reviews from customers.”

Read the current policy here: [Google Business Profile Help — Prohibited & restricted content](https://support.google.com/business/answer/2622994). The related Maps contribution policy covers the same ground: [Google contribution policy](https://support.google.com/contributionpolicy/answer/7400114).

The policy does not say you cannot ask for reviews. It says you cannot discourage negative reviews or selectively ask only for positive ones. Enforcement is Google’s decision — nobody can guarantee outcomes — but the policy also describes actions that may include removing content or restricting accounts. Beyond policy risk, gating usually backfires in a simpler way: a wall of only five-star reviews can read as curated, while a mix of honest reviews and thoughtful replies builds more trust.

## When to ask: the peak moment

The best time to ask is **right after the service is complete — at billing or checkout** — not days later on WhatsApp. At that moment the experience is still fresh, the customer is still in front of you, and the ask feels like part of the service rather than a favour.

A few examples:

- **Café or restaurant:** as the bill is paid, with the QR standing at the counter.
- **Clinic:** at reception after the appointment, while instructions are fresh.
- **Salon:** at the desk when the service ends and the next appointment is booked.
- **Local shop or service business:** at the counter once the sale is complete.

Waiting days to send a message usually loses context: customers forget details or reply late. Telling staff to ask only “happy-looking” customers breaks rule one. One ask, one moment, for everyone, is easier for staff to remember.

## Counter scripts (English + Hinglish)

The QR should do the asking; the staff line only needs to invite the customer. Keep it short, friendly and pressure-free. These prompts work whether the customer chooses Google or private feedback.

**English**

> “If you have a minute, please share honest feedback about your experience. Scan this QR — you can post your review on Google or send it directly to us. Whatever you prefer.”

**Hinglish**

> “Aapka feedback humare liye zaroori hai. Yeh QR scan kariye — aap Google par post kar sakte hain ya humein private bata sakte hain. Jo aapko theek lage.”

**If a customer is unhappy at the counter**

> “Thank you for telling us. Please send it as private feedback so we can look into it and fix it.” — don’t argue, and don’t ask them to post only positive things.

**What staff should never say**

- “Aap 5 star de do, phir discount mil jayega.”
- “Sirf Google par review de dijiye, andar mat bhejiye.”
- “Please abhi review de do.” (Pressure.)

## Where to place the QR

Placement matters more than most tool settings. One QR, in plain sight, where the customer pays:

- **Billing counter / checkout desk:** the first spot. Eye level or slightly below the customer’s gaze — not hidden behind a register.
- **Reception:** for clinics, salons and service businesses where customers pay at the front desk.
- **Table tent:** for cafés and restaurants, if you ask when the bill arrives.
- **Mirror or cabin card:** a secondary spot only if the customer stays on-site after service.
- **Staff prompt card:** a small printed line near the register so staff say the same thing every time.

One clear ask per placement. Don’t paste the QR on every wall — confusion reduces scans. Test it yourself once a week from a customer’s phone.

## 5 mistakes to avoid

1. **Review gating.** “Only ask happy customers” or “4–5 stars go to Google, the rest stay private.” That is selective solicitation and contrary to Google’s policy.
2. **Pre-selected stars.** Handing over a phone with five stars already lit, or telling staff to “get five stars.” The rating belongs to the customer.
3. **Gifts, discounts or freebies for reviews.** Any incentive makes genuine reviews look biased and can put your listing at risk.
4. **Buying fake reviews.** Fake engagement is against Google’s policies and destroys trust. Never worth the risk.
5. **Ignoring or arguing with negative feedback.** Reply honestly in public and fix what you can. A private complaint is a second chance, not an attack.

## What ZellonAI does (and doesn’t do)

ZellonAI is a QR-first feedback system built for Indian local businesses. One QR at the counter opens a short, simple flow:

1. The customer rates their experience from 1 to 5 stars on their own.
2. They answer the same question as every other customer.
3. After the rating, every customer sees the same two choices: **Post on Google** or **Send private feedback**.

**What we do:** help you ask every customer consistently, collect private feedback early, and make it easy for customers to post on Google when they choose.

**What we’ll never do:** filter customers by star rating, pre-select stars, offer incentives for reviews, hide unhappy feedback, or promise a specific rating. “Negative Feedback Firewall” was an old internal name; we retired it because “firewall” sounds like blocking customers. It’s now the **Private Feedback Inbox**.

ZellonAI is not affiliated with or approved by Google. On the live website (checked 26 December 2026), plans are **Starter at ₹99/month** for one location, **Growth at ₹499/month** for up to three locations with private feedback email alerts, and **Enterprise at ₹1,499/month** for unlimited locations. Every plan starts with a 14-day free trial. See the [live pricing page](https://zellonai.online/pricing) for current terms.

## Download the one-page checklist

Want the one-page version for your counter or staff room? It covers the 3 rules, the Hinglish counter line, both-options rule and the 15-minute weekly reset.

- **Direct download:** [Open the one-page Google-safe review checklist image](https://zellonai.online/guides/google-safe-review-checklist.png).
- **WhatsApp:** Message “CHECKLIST” to [+91 9341718066](https://wa.me/919341718066).
- **Email:** Send “CHECKLIST” to [help.solita@gmail.com](mailto:help.solita@gmail.com).

No pressure and no fake urgency — if it helps you ask for honest feedback, that’s enough.

## FAQs

### Can I ask only happy customers for a Google review?

No. Google’s policy prohibits discouraging negative reviews or selectively soliciting positive ones. Ask every customer the same way.

### Can I offer a discount or free item for a review?

We don’t recommend it, and Google’s policy addresses incentives and fake engagement. Reviews should reflect genuine, unbiased experiences.

### Does Google allow pre-selected stars?

No. Let the customer choose their own rating and write their own words. Handing over a phone with stars already selected undermines the review’s credibility.

### What if I get a negative review?

Reply honestly and respectfully, and fix what you can. If a review breaks Google’s policies (for example, it isn’t from a real experience), report it through Google’s tools — don’t try to hide feedback.

### Is ZellonAI affiliated with Google?

No. ZellonAI is an independent product built around Google’s review policies. We are not affiliated with, endorsed by or approved by Google.

### Is this legal advice?

No. This article is education. Read the current policy and consult a qualified professional if you need legal advice.

## Sources and disclaimer

- Google Business Profile Help — Prohibited & restricted content (Fake & misleading content and reviews): https://support.google.com/business/answer/2622994 — checked 26 December 2026.
- Google Maps contribution policy — prohibited and restricted content: https://support.google.com/contributionpolicy/answer/7400114 — checked 26 December 2026.

*This article is for general education only and is not legal advice. Google’s policies and enforcement decisions are Google’s alone; no outcome is guaranteed. ZellonAI is not affiliated with or approved by Google.*`,
  },
];
