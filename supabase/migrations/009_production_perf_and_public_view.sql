-- ============================================================================
-- ZellonAI Production Performance Indexes & Public-Safe Review RPC
-- Migration: 009_production_perf_and_public_view.sql
--
-- Non-destructive, additive migration:
--   1. Adds B-tree indexes on high-traffic lookup columns.
--   2. Adds public-safe RPC get_public_business_by_slug(p_slug) so /r/:slug
--      never exposes owner email, phone, subscription_id, or referred_by.
-- ============================================================================

-- 1. Performance indexes for fast QR scan & dashboard queries
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'businesses') THEN
    CREATE INDEX IF NOT EXISTS idx_businesses_slug ON public.businesses (slug);
    CREATE INDEX IF NOT EXISTS idx_businesses_owner_created ON public.businesses (owner_id, created_at DESC);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'feedback') THEN
    CREATE INDEX IF NOT EXISTS idx_feedback_business_created ON public.feedback (business_id, created_at DESC);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'review_clicks') THEN
    CREATE INDEX IF NOT EXISTS idx_review_clicks_business_created ON public.review_clicks (business_id, created_at DESC);
  END IF;
END $$;

-- 2. Public-safe projection RPC for /r/:slug (strips private owner PII)
CREATE OR REPLACE FUNCTION public.get_public_business_by_slug(p_slug text)
RETURNS TABLE (
  id uuid,
  slug text,
  business_name text,
  category text,
  logo_url text,
  google_review_url text,
  google_place_id text,
  address text,
  website text,
  header_color text,
  accent_color text,
  custom_headline text,
  custom_subheadline text,
  social_links jsonb,
  status text,
  trial_ends_at timestamptz,
  is_active boolean,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    b.id,
    b.slug,
    b.business_name,
    b.category,
    b.logo_url,
    b.google_review_url,
    b.google_place_id,
    b.address,
    b.website,
    b.header_color,
    b.accent_color,
    b.custom_headline,
    b.custom_subheadline,
    b.social_links,
    b.status::text,
    (b.created_at + interval '14 days')::timestamptz AS trial_ends_at,
    b.is_active,
    b.created_at
  FROM public.businesses b
  WHERE lower(b.slug) = lower(trim(p_slug))
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_business_by_slug(text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
