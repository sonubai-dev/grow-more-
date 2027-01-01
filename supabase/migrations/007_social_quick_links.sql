-- ============================================================================
-- ZellonAI Social & WhatsApp Quick Links
-- Migration: 007_social_quick_links.sql
--
-- Non-destructive, additive migration:
--   1. Adds social_links JSONB column to public.businesses (default '{}').
--   2. Adds lightweight public.social_link_clicks analytics table for
--      tracking clicks on WhatsApp, Instagram, Facebook, Website, YouTube, X.
-- ============================================================================

-- 1. Add social_links JSONB column to businesses (idempotent)
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS social_links jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 2. Lightweight analytics table for social_click events
CREATE TABLE IF NOT EXISTS public.social_link_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('whatsapp', 'instagram', 'facebook', 'website', 'youtube', 'x')),
  source text NOT NULL DEFAULT 'public_review_page',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_social_link_clicks_business_created
  ON public.social_link_clicks (business_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_social_link_clicks_business_platform
  ON public.social_link_clicks (business_id, platform);

-- 3. Row Level Security (RLS)
ALTER TABLE public.social_link_clicks ENABLE ROW LEVEL SECURITY;

-- Anyone scanning the public QR page can log a social click (non-blocking beacon/insert)
DROP POLICY IF EXISTS "Public can insert social link clicks" ON public.social_link_clicks;
CREATE POLICY "Public can insert social link clicks"
  ON public.social_link_clicks
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (platform IN ('whatsapp', 'instagram', 'facebook', 'website', 'youtube', 'x'));

-- Only the business owner can read their own social link click events
DROP POLICY IF EXISTS "Owners can read own social link clicks" ON public.social_link_clicks;
CREATE POLICY "Owners can read own social link clicks"
  ON public.social_link_clicks
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.businesses b
      WHERE b.id = social_link_clicks.business_id
        AND b.owner_id = auth.uid()
    )
  );

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
