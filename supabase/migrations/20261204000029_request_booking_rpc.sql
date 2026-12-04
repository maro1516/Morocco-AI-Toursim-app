-- MSJ-260 (booking epic MSJ-257): book or hold a listing for dates and guests in one call, safe under
-- concurrency, and show which cities can be booked for given dates. No payment is taken here.
-- NOT APPLIED BY THE AGENT: listed for owner approval (MSJ-233). Needs migrations 027 and 028.
-- Revert: drop function public.request_booking(uuid, date, date, integer, boolean, text), public.availability_summary(text[], date, date, integer);
--         drop trigger bookings_release_units on public.bookings; drop function private.bookings_release_units();
--         alter table public.bookings drop column listing_id, drop column partner_id, drop column check_in, drop column check_out, drop column guests, drop column expires_at;
--         and restore private.bookings_guard() from 20261108000001_core_schema.sql.

alter table public.bookings
  add column listing_id uuid references public.listings(id) on delete set null,
  add column partner_id uuid references public.partners(id) on delete set null,
  add column check_in   date,
  add column check_out  date,
  add column guests     integer check (guests is null or guests between 1 and 50),
  add column expires_at timestamptz,
  add constraint bookings_dates_chk check (check_in is null or (check_out is not null and check_out > check_in));
create index bookings_listing_idx on public.bookings (listing_id) where listing_id is not null;
create index bookings_partner_idx on public.bookings (partner_id, status) where partner_id is not null;
create index bookings_expiry_idx on public.bookings (expires_at) where status = 'pending' and expires_at is not null;

-- The guard keeps travellers to "cancel only". Trusted server code (functions owned by the database
-- owner, such as request_booking) runs as another role than the API roles, and may set the status.
create or replace function private.bookings_guard()
returns trigger language plpgsql set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null or private.is_admin() or current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'INSERT' then
    -- Listing bookings go through request_booking only (it checks and takes the units).
    if new.listing_id is not null then raise exception 'Use request_booking to book a listing'; end if;
    new.user_id := me;
    new.company_id := private.current_company_id();
    new.status := 'pending';
    return new;
  end if;
  if private.is_company_role(old.company_id, 'travel_manager') then return new; end if;
  if old.user_id <> me then raise exception 'Not your booking'; end if;
  if new.status <> 'cancelled'
     or (new.user_id, new.company_id, new.type, new.item_name, new.booking_date,
         new.amount, new.currency, new.customer_name, new.listing_id, new.partner_id, new.check_in, new.check_out, new.guests, new.expires_at)
        is distinct from
        (old.user_id, old.company_id, old.type, old.item_name, old.booking_date,
         old.amount, old.currency, old.customer_name, old.listing_id, old.partner_id, old.check_in, old.check_out, old.guests, old.expires_at) then
    raise exception 'Travellers can only cancel a booking';
  end if;
  return new;
end $$;

-- Cancelled, declined or expired: the units go back to the calendar.
create or replace function private.bookings_release_units()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.listing_id is not null and new.check_in is not null
     and old.status::text in ('pending', 'confirmed') and new.status::text in ('cancelled', 'declined', 'expired') then
    update public.listing_days set units_open = units_open + 1
    where listing_id = new.listing_id and day >= new.check_in and day < new.check_out;
  end if;
  return new;
end $$;
revoke execute on function private.bookings_release_units() from public;
create trigger bookings_release_units after update of status on public.bookings
  for each row execute function private.bookings_release_units();

/**
 * Books (instant partner) or requests (request partner) one unit of a listing for [check_in, check_out).
 * Locks the calendar days first, so two travellers can never take the same last unit.
 * The price comes from the listing, never from the client. Errors: sign_in_required, invalid_dates,
 * not_found, too_many_guests, no_price, not_available, adult_required.
 */
create or replace function public.request_booking(
  p_listing uuid, p_check_in date, p_check_out date, p_guests integer, p_adult_confirmed boolean, p_customer_name text
) returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  l public.listings;
  p public.partners;
  nights integer := p_check_out - p_check_in;
  locked integer;
  b public.bookings;
begin
  if me is null then raise exception 'sign_in_required' using errcode = '42501'; end if;
  if p_adult_confirmed is not true then raise exception 'adult_required' using errcode = '22023'; end if;
  if p_check_in is null or p_check_out is null or p_check_in < current_date or nights < 1 or nights > 30 then
    raise exception 'invalid_dates' using errcode = '22023';
  end if;
  select * into l from public.listings where id = p_listing and published;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into p from public.partners where id = l.partner_id and published;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_guests is null or p_guests < 1 or p_guests > l.capacity then raise exception 'too_many_guests' using errcode = '22023'; end if;
  if l.price_mad is null then raise exception 'no_price' using errcode = '22023'; end if;

  -- Lock every night in date order (same order for everyone: no deadlocks), then check them all.
  select count(*) into locked from (
    select 1 from public.listing_days
    where listing_id = l.id and day >= p_check_in and day < p_check_out and units_open >= 1
    order by day for update
  ) d;
  if locked < nights then raise exception 'not_available' using errcode = 'P0001'; end if;
  update public.listing_days set units_open = units_open - 1
  where listing_id = l.id and day >= p_check_in and day < p_check_out;

  insert into public.bookings (user_id, company_id, type, item_name, booking_date, amount, currency, status, customer_name,
                               adult_confirmed, listing_id, partner_id, check_in, check_out, guests, expires_at)
  values (me, private.current_company_id(), case when l.kind = 'room' then 'hotel' else 'activity' end::public.booking_type,
          left(p.name || ' · ' || l.name, 200), p_check_in::timestamptz,
          case when l.kind = 'room' then l.price_mad * nights else l.price_mad * p_guests end, 'MAD',
          case when p.mode = 'instant' then 'confirmed' else 'pending' end::public.booking_status,
          left(coalesce(nullif(trim(p_customer_name), ''), 'Traveller'), 200),
          true, l.id, p.id, p_check_in, p_check_out, p_guests,
          case when p.mode = 'request' then now() + make_interval(mins => p.answer_window_minutes) end)
  returning * into b;
  return b;
end $$;
revoke all on function public.request_booking(uuid, date, date, integer, boolean, text) from public, anon;
grant execute on function public.request_booking(uuid, date, date, integer, boolean, text) to authenticated;

/**
 * Per city: 'instant' if a published listing of an instant partner has a unit every night for the guests,
 * 'request' if only request partners do, 'none' otherwise. Real rows only (a listing without a price
 * cannot be booked, so it does not count); runs with the caller's rights.
 */
create or replace function public.availability_summary(p_city_ids text[], p_check_in date, p_check_out date, p_guests integer)
returns table (city_id text, status text)
language sql stable security invoker set search_path = '' as $$
  with nights as (select greatest(p_check_out - p_check_in, 0) as n),
  ok as (
    select p.city_id, p.mode
    from public.listings l
    join public.partners p on p.id = l.partner_id and p.published
    where l.published and l.price_mad is not null and l.capacity >= coalesce(p_guests, 1) and p.city_id = any (p_city_ids)
      and (select n from nights) between 1 and 30
      and (select count(*) from public.listing_days d
           where d.listing_id = l.id and d.day >= p_check_in and d.day < p_check_out and d.units_open >= 1) = (select n from nights)
  )
  select c.id,
         case when exists (select 1 from ok where ok.city_id = c.id and ok.mode = 'instant') then 'instant'
              when exists (select 1 from ok where ok.city_id = c.id) then 'request'
              else 'none' end
  from unnest(p_city_ids) as c(id);
$$;
grant execute on function public.availability_summary(text[], date, date, integer) to anon, authenticated;
