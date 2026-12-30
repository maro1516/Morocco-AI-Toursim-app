-- Rollback for 20261219000100_offer_terms_facts.sql (MSJ-511, MSJ-512): drops the partner's terms and facts columns.
begin;
alter table public.listings
  drop column if exists cancellation_policy,
  drop column if exists duration_minutes,
  drop column if exists included,
  drop column if exists not_included,
  drop column if exists group_type,
  drop column if exists accessibility;
commit;
