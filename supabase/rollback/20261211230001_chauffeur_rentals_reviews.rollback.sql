-- Rollback for 20261211230001_chauffeur_rentals_reviews.sql.
-- Deletes every chauffeur, chauffeur offer, chauffeur request link, profile, review and external rating.
-- The 'chauffeur' value of public.app_role (20261211230000) stays: Postgres cannot drop an enum value, and an unused
-- value is harmless. Rows that use the new kinds must go first, or the restored checks fail.
begin;

-- RPCs
drop function if exists public.admin_chauffeurs();
drop function if exists public.admin_create_chauffeur(text, text, text, text);
drop function if exists public.moderate_booking_review(text, text);
drop function if exists public.admin_pending_reviews();
drop function if exists public.chauffeur_respond_booking(text, text, text, text, text, date, date);
drop function if exists public.chauffeur_booking_requests();

-- Reviews, external ratings, profiles
drop table if exists public.partner_reviews;
drop table if exists public.external_ratings;
drop table if exists public.chauffeur_profiles;
drop function if exists private.chauffeur_profile_guard();

-- Request links
drop trigger if exists guest_booking_requests_chauffeur on public.guest_booking_requests;
drop function if exists private.guest_request_chauffeur_link();
delete from public.guest_booking_requests where kind = 'chauffeur';
drop index if exists public.guest_booking_requests_listing_idx;
drop index if exists public.guest_booking_requests_partner_idx;
alter table public.guest_booking_requests
  drop column if exists rating_status,
  drop column if exists listing_id,
  drop column if exists partner_id;

-- Role sync and membership role
drop trigger if exists zz_chauffeur_role on public.partner_members;
drop function if exists private.chauffeur_role_sync();
delete from public.user_roles where role = 'chauffeur';
create or replace function private.org_partner_role(_partner uuid) returns public.app_role
language sql stable security definer set search_path = '' as $$
  select (case when kind = 'riad' then 'hotel_manager' else 'agency_manager' end)::public.app_role
  from public.partners where id = _partner;
$$;
revoke all on function private.org_partner_role(uuid) from public, anon, authenticated;

-- Chauffeur partners (cascades to their listings, offers mirror, members, organisation rows where linked)
drop trigger if exists listings_kind_partner on public.listings;
drop function if exists private.listing_kind_matches_partner();
delete from public.listings where kind = 'car_with_driver';
delete from public.offers where kind = 'car_with_driver';
delete from public.partners where kind = 'chauffeur';
delete from public.memberships where role = 'chauffeur';
delete from public.organisations where kind = 'chauffeur';

-- Restore the kind checks
alter table public.guest_booking_requests drop constraint if exists guest_booking_requests_kind_check;
alter table public.guest_booking_requests add constraint guest_booking_requests_kind_check
  check (kind in ('experience', 'riad', 'trip'));
alter table public.offers drop constraint if exists offers_kind_check;
alter table public.offers add constraint offers_kind_check check (kind in ('room', 'experience', 'product'));
alter table public.listings drop constraint if exists listings_kind_check;
alter table public.listings add constraint listings_kind_check check (kind in ('room', 'experience'));
alter table public.organisations drop constraint if exists organisations_kind_check;
alter table public.organisations add constraint organisations_kind_check
  check (kind in ('client_company', 'riad', 'agency', 'experience', 'bazaar', 'restaurant'));
alter table public.partners drop constraint if exists partners_kind_check;
alter table public.partners add constraint partners_kind_check check (kind in ('riad', 'agency', 'experience'));

commit;
