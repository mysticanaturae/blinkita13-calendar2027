-- Allow the ADVANCED YOUNIQUE membership tier.
-- This preserves existing rows and only widens the accepted plan values.
ALTER TABLE public.younique_memberships
  DROP CONSTRAINT IF EXISTS younique_memberships_plan_check;

ALTER TABLE public.younique_memberships
  ADD CONSTRAINT younique_memberships_plan_check
  CHECK (plan = ANY (ARRAY['FREE', 'BASIC', 'ADVANCED', 'PREMIUM', 'VIP']::text[]));
