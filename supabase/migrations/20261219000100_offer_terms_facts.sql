-- MSJ-511 + MSJ-512 (Viator benchmark): cancellation terms and practical facts on partner offers (listings).
-- The partner chooses them in their console; nothing is filled in for them. A null column means "not given":
-- the site then hides the fact (facts) or says the partner confirms the terms (cancellation). Never a default policy.
-- Additive only (nullable columns with checks), so existing rows and screens keep working.
-- NOT APPLIED BY THE AGENT to production: owner approval, through the MSJ-368 process.
-- Rollback: supabase/rollback/20261219000100_offer_terms_facts.rollback.sql

alter table public.listings
  add column if not exists cancellation_policy text
    check (cancellation_policy is null or cancellation_policy in ('free_24h', 'free_48h', 'free_72h', 'non_refundable')),
  add column if not exists duration_minutes integer
    check (duration_minutes is null or duration_minutes between 15 and 20160),
  add column if not exists included text
    check (included is null or char_length(btrim(included)) between 1 and 500),
  add column if not exists not_included text
    check (not_included is null or char_length(btrim(not_included)) between 1 and 500),
  add column if not exists group_type text
    check (group_type is null or group_type in ('private', 'small_group', 'shared')),
  add column if not exists accessibility text
    check (accessibility is null or char_length(btrim(accessibility)) between 1 and 300);

comment on column public.listings.cancellation_policy is
  'MSJ-511: chosen by the partner. null = not given (the site says the partner confirms the terms).';
comment on column public.listings.duration_minutes is 'MSJ-512: how long the offer lasts, set by the partner. null = hidden.';
comment on column public.listings.included is 'MSJ-512: what the price covers, in the partner''s words. null = hidden.';
comment on column public.listings.not_included is 'MSJ-512: what the traveller pays apart, in the partner''s words. null = hidden.';
comment on column public.listings.group_type is 'MSJ-512: private, small group or shared, set by the partner. null = hidden.';
comment on column public.listings.accessibility is 'MSJ-512: access notes (steps, wheelchair, pace), set by the partner. null = hidden.';
