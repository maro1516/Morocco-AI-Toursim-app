-- Car rental with a chauffeur (driver) as a bookable experience, the chauffeur role and profile, verified traveller
-- reviews with moderation, and external ratings (Trustpilot or another platform) entered by an admin.
-- Needs 20261211230000 (app_role 'chauffeur'), 027 (partners, listings), 050 (organisations), 052 (offers),
-- 053/054 (guest booking requests, post-trip rating).
--
--   * A chauffeur is a partner of kind 'chauffeur' (one person or a small transport company). An admin creates it
--     (admin_create_chauffeur) and links the driver's account: the account gets the `chauffeur` role and a
--     `chauffeur` membership of the organisation. The chauffeur edits their own profile and offers only.
--   * An offer is a listing of kind 'car_with_driver' (vehicle seats = capacity, price per day set by the chauffeur).
--   * Travellers request a chauffeur through the existing guest request flow (kind 'chauffeur', no payment). The
--     request is linked server-side to the listing and the chauffeur, who sees it (no traveller e-mail or phone)
--     and answers it from their console.
--   * Reviews: the traveller rates with the existing post-trip rating (confirmed, after the last day, once per
--     request). A rating on a chauffeur request waits for an admin; only published ones are public (partner_reviews).
--   * External ratings: score, scale, review count, platform, public source link and date, entered by an admin only,
--     always shown labelled as external. Nothing is fetched from another platform here.
-- Every rule is enforced here (CLAUDE.md rule 4), not in the browser.
-- NOT APPLIED BY THE AGENT to production: owner approval, through the MSJ-368 process.
-- Rollback: supabase/rollback/20261211230001_chauffeur_rentals_reviews.rollback.sql

-- ---------- 1. New kinds ----------
alter table public.partners drop constraint if exists partners_kind_check;
alter table public.partners add constraint partners_kind_check check (kind in ('riad', 'agency', 'experience', 'chauffeur'));
alter table public.organisations drop constraint if exists organisations_kind_check;
alter table public.organisations add constraint organisations_kind_check
  check (kind in ('client_company', 'riad', 'agency', 'experience', 'bazaar', 'restaurant', 'chauffeur'));
alter table public.listings drop constraint if exists listings_kind_check;
alter table public.listings add constraint listings_kind_check check (kind in ('room', 'experience', 'car_with_driver'));
alter table public.offers drop constraint if exists offers_kind_check;
alter table public.offers add constraint offers_kind_check check (kind in ('room', 'experience', 'product', 'car_with_driver'));
alter table public.guest_booking_requests drop constraint if exists guest_booking_requests_kind_check;
alter table public.guest_booking_requests add constraint guest_booking_requests_kind_check
  check (kind in ('experience', 'riad', 'trip', 'chauffeur'));

-- A car with driver belongs to a chauffeur, and a chauffeur offers only cars with driver.
create or replace function private.listing_kind_matches_partner()
returns trigger language plpgsql security definer set search_path = '' as $$
declare _pk text;
begin
  select kind into _pk from public.partners where id = new.partner_id;
  if (_pk = 'chauffeur') <> (new.kind = 'car_with_driver') then
    raise exception 'a chauffeur offers cars with driver only, and only a chauffeur offers them' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists listings_kind_partner on public.listings;
create trigger listings_kind_partner before insert or update of kind, partner_id on public.listings
  for each row execute function private.listing_kind_matches_partner();

-- ---------- 2. Role: chauffeur membership and the platform role ----------
create or replace function private.org_partner_role(_partner uuid) returns public.app_role
language sql stable security definer set search_path = '' as $$
  select (case when kind = 'riad' then 'hotel_manager' when kind = 'chauffeur' then 'chauffeur' else 'agency_manager' end)::public.app_role
  from public.partners where id = _partner;
$$;
revoke all on function private.org_partner_role(uuid) from public, anon, authenticated;

-- Membership rows created before this migration keep their role; only chauffeurs are new.
create or replace function private.chauffeur_role_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
declare _kind text;
begin
  if tg_op = 'INSERT' then
    select kind into _kind from public.partners where id = new.partner_id;
    if _kind = 'chauffeur' then
      insert into public.user_roles (user_id, role) values (new.user_id, 'chauffeur') on conflict (user_id, role) do nothing;
    end if;
    return new;
  end if;
  select kind into _kind from public.partners where id = old.partner_id;
  if (_kind is null or _kind = 'chauffeur') and not exists (
       select 1 from public.partner_members m join public.partners p on p.id = m.partner_id
        where m.user_id = old.user_id and p.kind = 'chauffeur') then
    delete from public.user_roles where user_id = old.user_id and role = 'chauffeur';
  end if;
  return old;
end $$;
revoke all on function private.chauffeur_role_sync() from public, anon, authenticated;
drop trigger if exists zz_chauffeur_role on public.partner_members;
create trigger zz_chauffeur_role after insert or delete on public.partner_members
  for each row execute function private.chauffeur_role_sync();

-- ---------- 3. Chauffeur profile ----------
-- No licence or ID number is stored: an admin records that the licence and insurance were checked, and when.
create table if not exists public.chauffeur_profiles (
  partner_id            uuid primary key references public.partners(id) on delete cascade,
  bio                   text check (char_length(bio) <= 1000),
  languages             text[] not null default '{}' check (cardinality(languages) <= 10),
  service_city_ids      text[] not null default '{}' check (cardinality(service_city_ids) <= 40),
  years_driving         integer check (years_driving between 0 and 60),
  vehicle_make          text check (char_length(vehicle_make) <= 60),
  vehicle_model         text check (char_length(vehicle_model) <= 60),
  vehicle_year          integer check (vehicle_year between 1980 and 2100),
  vehicle_seats         integer check (vehicle_seats between 1 and 50),
  air_conditioning      boolean not null default true,
  photo_url             text check (photo_url is null or (photo_url ~ '^https://' and char_length(photo_url) <= 500)),
  licence_checked_at    timestamptz,
  insurance_checked_at  timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
comment on table public.chauffeur_profiles is
  'Chauffeur (driver) profile: languages, cities served, vehicle. licence/insurance_checked_at are set by an admin only; no document number is stored.';

create or replace function private.chauffeur_profile_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.partners where id = new.partner_id and kind = 'chauffeur') then
    raise exception 'profile allowed for chauffeurs only' using errcode = '23514';
  end if;
  if not (select private.is_admin()) and (select auth.uid()) is not null then
    if tg_op = 'INSERT' then
      new.licence_checked_at := null; new.insurance_checked_at := null;
    else
      new.licence_checked_at := old.licence_checked_at; new.insurance_checked_at := old.insurance_checked_at;
      new.partner_id := old.partner_id;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists chauffeur_profiles_guard on public.chauffeur_profiles;
create trigger chauffeur_profiles_guard before insert or update on public.chauffeur_profiles
  for each row execute function private.chauffeur_profile_guard();
drop trigger if exists chauffeur_profiles_touch on public.chauffeur_profiles;
create trigger chauffeur_profiles_touch before update on public.chauffeur_profiles
  for each row execute function private.touch_updated_at();

alter table public.chauffeur_profiles enable row level security;
create policy chauffeur_profiles_read_anon on public.chauffeur_profiles for select to anon
  using (exists (select 1 from public.partners p where p.id = partner_id and p.published));
create policy chauffeur_profiles_read on public.chauffeur_profiles for select to authenticated
  using (exists (select 1 from public.partners p where p.id = partner_id and p.published)
         or (select private.is_admin()) or (select private.is_partner_member(partner_id)));
create policy chauffeur_profiles_insert on public.chauffeur_profiles for insert to authenticated
  with check ((select private.is_admin()) or (select private.is_partner_member(partner_id)));
create policy chauffeur_profiles_update on public.chauffeur_profiles for update to authenticated
  using ((select private.is_admin()) or (select private.is_partner_member(partner_id)))
  with check ((select private.is_admin()) or (select private.is_partner_member(partner_id)));
create policy chauffeur_profiles_delete on public.chauffeur_profiles for delete to authenticated
  using ((select private.is_admin()));
grant select on public.chauffeur_profiles to anon, authenticated;
grant insert, update, delete on public.chauffeur_profiles to authenticated;

-- ---------- 4. External ratings (Trustpilot, Google, ...) ----------
-- Entered by an admin from the platform's public page; shown only with the platform name, the link and the date.
create table if not exists public.external_ratings (
  id            uuid primary key default gen_random_uuid(),
  partner_id    uuid not null references public.partners(id) on delete cascade,
  platform      text not null check (platform in ('trustpilot', 'google', 'tripadvisor', 'getyourguide', 'viator', 'other')),
  platform_name text check (char_length(btrim(platform_name)) between 2 and 60),
  score         numeric(3,1) not null check (score >= 0),
  scale         numeric(3,1) not null default 5 check (scale in (5, 10)),
  review_count  integer check (review_count >= 0),
  source_url    text not null check (source_url ~ '^https://[^\s]+$' and char_length(source_url) <= 500),
  checked_on    date not null default current_date,
  entered_by    uuid references auth.users(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (score <= scale),
  check (platform <> 'other' or platform_name is not null),
  unique (partner_id, platform)
);
comment on table public.external_ratings is
  'Score copied by an admin from another platform''s public page (source_url, checked_on). Always displayed as external, never as our own rating.';
create index if not exists external_ratings_partner_idx on public.external_ratings (partner_id);
create index if not exists external_ratings_entered_by_idx on public.external_ratings (entered_by) where entered_by is not null;
drop trigger if exists external_ratings_touch on public.external_ratings;
create trigger external_ratings_touch before update on public.external_ratings
  for each row execute function private.touch_updated_at();

alter table public.external_ratings enable row level security;
create policy external_ratings_read_anon on public.external_ratings for select to anon
  using (exists (select 1 from public.partners p where p.id = partner_id and p.published));
create policy external_ratings_read on public.external_ratings for select to authenticated
  using (exists (select 1 from public.partners p where p.id = partner_id and p.published)
         or (select private.is_admin()) or (select private.is_partner_member(partner_id)));
create policy external_ratings_insert on public.external_ratings for insert to authenticated with check ((select private.is_admin()));
create policy external_ratings_update on public.external_ratings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy external_ratings_delete on public.external_ratings for delete to authenticated using ((select private.is_admin()));
grant select on public.external_ratings to anon, authenticated;
grant insert, update, delete on public.external_ratings to authenticated;

-- ---------- 5. Chauffeur requests (guest flow) ----------
alter table public.guest_booking_requests
  add column if not exists partner_id uuid references public.partners(id) on delete set null,
  add column if not exists listing_id uuid references public.listings(id) on delete set null,
  add column if not exists rating_status text check (rating_status in ('pending', 'published', 'hidden'));
create index if not exists guest_booking_requests_partner_idx on public.guest_booking_requests (partner_id, status) where partner_id is not null;
create index if not exists guest_booking_requests_listing_idx on public.guest_booking_requests (listing_id) where listing_id is not null;

-- A chauffeur request names exactly one published car-with-driver offer; the server links it to the chauffeur.
-- Nobody can move a request to another chauffeur afterwards. A new rating on a chauffeur request waits for moderation.
create or replace function private.guest_request_chauffeur_link()
returns trigger language plpgsql security definer set search_path = '' as $$
declare _id text; _listing uuid; _partner uuid;
begin
  if tg_op = 'UPDATE' then
    new.partner_id := old.partner_id; new.listing_id := old.listing_id;
    if new.partner_id is not null and new.rated_at is not null and old.rated_at is null then
      new.rating_status := 'pending';
    end if;
    return new;
  end if;
  new.partner_id := null; new.listing_id := null; new.rating_status := null;
  if new.kind <> 'chauffeur' then return new; end if;
  if jsonb_array_length(new.items) <> 1 then raise exception 'a chauffeur request names one offer' using errcode = '22023'; end if;
  _id := regexp_replace(coalesce(new.items->0->>'id', ''), '^chauffeur-', '');
  if _id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'unknown chauffeur offer' using errcode = '22023';
  end if;
  select l.id, l.partner_id into _listing, _partner
    from public.listings l join public.partners p on p.id = l.partner_id
   where l.id = _id::uuid and l.kind = 'car_with_driver' and l.published and p.published and p.kind = 'chauffeur';
  if _listing is null then raise exception 'unknown chauffeur offer' using errcode = '22023'; end if;
  if new.guests > (select capacity from public.listings where id = _listing) then
    raise exception 'too many passengers for this vehicle' using errcode = '22023';
  end if;
  new.listing_id := _listing; new.partner_id := _partner;
  return new;
end $$;
revoke all on function private.guest_request_chauffeur_link() from public, anon, authenticated;
drop trigger if exists guest_booking_requests_chauffeur on public.guest_booking_requests;
create trigger guest_booking_requests_chauffeur before insert or update on public.guest_booking_requests
  for each row execute function private.guest_request_chauffeur_link();

-- Chauffeur console: the requests for the caller's chauffeur organisations. No traveller e-mail or phone.
create or replace function public.chauffeur_booking_requests()
returns table (ref text, status text, partner_id uuid, listing_id uuid, listing_name text, start_date date, end_date date,
               guests int, notes text, first_name text, lang text, host_note text, meeting_point text,
               proposed_start date, proposed_end date, created_at timestamptz, rating int, rating_comment text)
language sql stable security definer set search_path = '' as $$
  select g.ref, g.status, g.partner_id, g.listing_id, l.name, g.start_date, g.end_date, g.guests, g.notes,
         split_part(g.full_name, ' ', 1), g.lang, g.host_note, g.meeting_point, g.proposed_start, g.proposed_end, g.created_at,
         case when g.rating_status = 'published' then g.rating end,
         case when g.rating_status = 'published' then g.rating_comment end
    from public.guest_booking_requests g
    join public.partners p on p.id = g.partner_id and p.kind = 'chauffeur'
    join public.partner_members m on m.partner_id = g.partner_id and m.user_id = (select auth.uid())
    left join public.listings l on l.id = g.listing_id
   order by g.created_at desc
   limit 200;
$$;

-- Chauffeur answer: same transitions as the host link (approve / propose / decline), for their own requests only.
create or replace function public.chauffeur_respond_booking(
  _ref text, _action text, _note text default null, _meeting_point text default null, _whatsapp text default null,
  _proposed_start date default null, _proposed_end date default null)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare _g public.guest_booking_requests; _today date := (now() at time zone 'Africa/Casablanca')::date;
begin
  select g.* into _g from public.guest_booking_requests g
   where g.ref = _ref and g.partner_id is not null
     and exists (select 1 from public.partner_members m where m.partner_id = g.partner_id and m.user_id = (select auth.uid()))
   for update;
  if _g.id is null then raise exception 'not your request' using errcode = '42501'; end if;
  if _g.status not in ('requested', 'time_proposed') then
    raise exception 'this request is already %', _g.status using errcode = '55000';
  end if;
  if _whatsapp is not null and btrim(_whatsapp) <> '' and btrim(_whatsapp) !~ '^\+?[0-9 ]{7,20}$' then
    raise exception 'invalid WhatsApp number' using errcode = '22023';
  end if;
  if _action = 'approve' then
    update public.guest_booking_requests
       set status = 'approved', host_note = nullif(btrim(_note), ''), meeting_point = nullif(btrim(_meeting_point), ''),
           host_whatsapp = nullif(btrim(_whatsapp), ''), proposed_start = null, proposed_end = null, decided_at = now()
     where id = _g.id;
  elsif _action = 'propose' then
    if _proposed_start is null or _proposed_start < _today then raise exception 'proposed date must be today or later' using errcode = '22023'; end if;
    if _proposed_end is not null and _proposed_end < _proposed_start then raise exception 'end before start' using errcode = '22023'; end if;
    if nullif(btrim(_note), '') is null then raise exception 'a reason is required' using errcode = '22023'; end if;
    update public.guest_booking_requests
       set status = 'time_proposed', host_note = btrim(_note), proposed_start = _proposed_start, proposed_end = _proposed_end,
           host_whatsapp = coalesce(nullif(btrim(_whatsapp), ''), host_whatsapp), decided_at = now()
     where id = _g.id;
  elsif _action = 'decline' then
    if nullif(btrim(_note), '') is null then raise exception 'a reason is required' using errcode = '22023'; end if;
    update public.guest_booking_requests set status = 'declined', host_note = btrim(_note), decided_at = now() where id = _g.id;
  else
    raise exception 'unknown action' using errcode = '22023';
  end if;
  return (select status from public.guest_booking_requests where id = _g.id);
end $$;

-- ---------- 6. Reviews: moderation and the public record ----------
-- One row per published rating (request_id is unique: one review per booking). Written only by the moderation RPC.
create table if not exists public.partner_reviews (
  id             uuid primary key default gen_random_uuid(),
  partner_id     uuid not null references public.partners(id) on delete cascade,
  request_id     uuid not null unique references public.guest_booking_requests(id) on delete cascade,
  rating         integer not null check (rating between 1 and 5),
  comment        text check (char_length(comment) <= 1000),
  reviewer_name  text not null check (char_length(reviewer_name) between 1 and 60),
  trip_month     date not null,
  published_at   timestamptz not null default now()
);
comment on table public.partner_reviews is
  'Verified traveller reviews: a confirmed request, rated after the trip, published by an admin. First name and trip month only.';
create index if not exists partner_reviews_partner_idx on public.partner_reviews (partner_id, published_at desc);

alter table public.partner_reviews enable row level security;
create policy partner_reviews_read_anon on public.partner_reviews for select to anon
  using (exists (select 1 from public.partners p where p.id = partner_id and p.published));
create policy partner_reviews_read on public.partner_reviews for select to authenticated
  using (exists (select 1 from public.partners p where p.id = partner_id and p.published)
         or (select private.is_admin()) or (select private.is_partner_member(partner_id)));
-- No write policy: rows come from moderate_booking_review only.
grant select on public.partner_reviews to anon, authenticated;

create or replace function public.admin_pending_reviews()
returns table (ref text, partner_id uuid, partner_name text, rating int, rating_comment text, first_name text,
               start_date date, rated_at timestamptz, rating_status text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  return query
    select g.ref, g.partner_id, p.name, g.rating, g.rating_comment, split_part(g.full_name, ' ', 1), g.start_date, g.rated_at, g.rating_status
      from public.guest_booking_requests g join public.partners p on p.id = g.partner_id
     where g.rated_at is not null and g.rating_status = 'pending'
     order by g.rated_at
     limit 200;
end $$;

-- _decision: 'publish' or 'hide' (a published review can be hidden later, and shown again).
create or replace function public.moderate_booking_review(_ref text, _decision text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare _g public.guest_booking_requests;
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  select * into _g from public.guest_booking_requests where ref = _ref for update;
  if _g.id is null or _g.partner_id is null or _g.rated_at is null then raise exception 'no review to moderate' using errcode = 'P0002'; end if;
  if _decision = 'publish' then
    insert into public.partner_reviews (partner_id, request_id, rating, comment, reviewer_name, trip_month)
    values (_g.partner_id, _g.id, _g.rating, _g.rating_comment, left(split_part(btrim(_g.full_name), ' ', 1), 60),
            date_trunc('month', _g.start_date)::date)
    on conflict (request_id) do update set rating = excluded.rating, comment = excluded.comment, published_at = now();
    update public.guest_booking_requests set rating_status = 'published' where id = _g.id;
  elsif _decision = 'hide' then
    delete from public.partner_reviews where request_id = _g.id;
    update public.guest_booking_requests set rating_status = 'hidden' where id = _g.id;
  else
    raise exception 'unknown decision' using errcode = '22023';
  end if;
  return (select rating_status from public.guest_booking_requests where id = _g.id);
end $$;

-- ---------- 7. Admin: create a chauffeur and link the driver's account ----------
-- The driver must already have an account (signed up with this e-mail). Returns the new partner id.
create or replace function public.admin_create_chauffeur(_name text, _city_id text, _contact_email text, _member_email text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare _partner uuid := gen_random_uuid(); _user uuid;
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  select id into _user from auth.users where lower(email) = lower(btrim(_member_email));
  if _user is null then raise exception 'no account with this e-mail: ask the driver to sign up first' using errcode = 'P0002'; end if;
  insert into public.partners (id, name, kind, city_id, mode, published) values (_partner, btrim(_name), 'chauffeur', nullif(_city_id, ''), 'request', false);
  insert into public.partner_private (partner_id, contact_email) values (_partner, lower(btrim(_contact_email)));
  insert into public.partner_members (partner_id, user_id) values (_partner, _user);
  insert into public.chauffeur_profiles (partner_id) values (_partner);
  return _partner;
end $$;

-- Admin list of chauffeurs (published or not) with their linked accounts' count.
create or replace function public.admin_chauffeurs()
returns table (id uuid, name text, city_id text, published boolean, members int, offers int, licence_checked_at timestamptz,
               insurance_checked_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  return query
    select p.id, p.name, p.city_id, p.published,
           (select count(*)::int from public.partner_members m where m.partner_id = p.id),
           (select count(*)::int from public.listings l where l.partner_id = p.id),
           c.licence_checked_at, c.insurance_checked_at, p.created_at
      from public.partners p left join public.chauffeur_profiles c on c.partner_id = p.id
     where p.kind = 'chauffeur'
     order by p.created_at desc;
end $$;

-- Grants: signed-in only (the functions check the caller themselves); nothing new for anon (MSJ-371).
revoke all on function public.chauffeur_booking_requests() from public, anon;
revoke all on function public.chauffeur_respond_booking(text, text, text, text, text, date, date) from public, anon;
revoke all on function public.admin_pending_reviews() from public, anon;
revoke all on function public.moderate_booking_review(text, text) from public, anon;
revoke all on function public.admin_create_chauffeur(text, text, text, text) from public, anon;
revoke all on function public.admin_chauffeurs() from public, anon;
grant execute on function public.chauffeur_booking_requests() to authenticated;
grant execute on function public.chauffeur_respond_booking(text, text, text, text, text, date, date) to authenticated;
grant execute on function public.admin_pending_reviews() to authenticated;
grant execute on function public.moderate_booking_review(text, text) to authenticated;
grant execute on function public.admin_create_chauffeur(text, text, text, text) to authenticated;
grant execute on function public.admin_chauffeurs() to authenticated;
revoke all on function private.listing_kind_matches_partner(), private.chauffeur_profile_guard() from public, anon, authenticated;
