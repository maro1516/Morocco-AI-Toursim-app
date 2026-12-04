-- MSJ-260: request_booking (atomic hold/booking), units released on cancel, availability_summary.
begin;
create temp table r60 (n serial, test text, passed boolean, detail text);
grant all on r60 to anon, authenticated;
create function pg_temp.as_role(r text, who text, stmt text) returns text language plpgsql as $$
declare err text; res text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', r)::text, true);
  execute format('set local role %I', r);
  begin
    if stmt ~* '^\s*select|returning' then execute stmt into res; else execute stmt; end if;
  exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return coalesce(err, res, 'ok');
end $$;
create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r60 (test, passed, detail) values (test, coalesce(got, '<null>') like want, coalesce(got, '<null>'));
$$;
insert into public.cities (id, name, region, lat, lng) values ('t60-a', 'Test City A', 'Oriental', 34, -2), ('t60-b', 'Test City B', 'Oriental', 34, -2.1), ('t60-c', 'Test City C', 'Oriental', 34, -2.2) on conflict do nothing;
insert into auth.users (id, email, aud, role) values ('c6000000-0000-4000-8000-00000000000c', 'traveller@t60.local', 'authenticated', 'authenticated');
insert into public.partners (id, name, kind, city_id, mode, answer_window_minutes, published) values
  ('a6000000-0000-4000-8000-0000000000aa', 'Instant Riad', 'riad', 't60-a', 'instant', 60, true),
  ('b6000000-0000-4000-8000-0000000000bb', 'Request Agency', 'agency', 't60-b', 'request', 90, true);
insert into public.listings (id, partner_id, kind, name, capacity, price_mad, published) values
  ('a6000000-0000-4000-8000-0000000001a1', 'a6000000-0000-4000-8000-0000000000aa', 'room', 'Double room', 2, 500, true),
  ('a6000000-0000-4000-8000-0000000001a2', 'a6000000-0000-4000-8000-0000000000aa', 'room', 'No price yet', 2, null, true),
  ('b6000000-0000-4000-8000-0000000001b1', 'b6000000-0000-4000-8000-0000000000bb', 'experience', 'Desert tour', 6, 300, true);
insert into public.listing_days (listing_id, day, units_open)
  select 'a6000000-0000-4000-8000-0000000001a1'::uuid, current_date + g, 1 from generate_series(1, 3) g
  union all select 'a6000000-0000-4000-8000-0000000001a2', current_date + 1, 1
  union all select 'b6000000-0000-4000-8000-0000000001b1', current_date + 1, 2;

\set T '''c6000000-0000-4000-8000-00000000000c'''

select pg_temp.check('01 anonymous visitors cannot book', pg_temp.as_role('anon', '',
  $q$select status::text from public.request_booking('a6000000-0000-4000-8000-0000000001a1', current_date + 1, current_date + 3, 2, true, 'X')$q$), 'ERR:%');
select pg_temp.check('02 availability before: A instant, B request, C none', pg_temp.as_role('anon', '',
  $q$select string_agg(city_id || '=' || status, ',' order by city_id) from public.availability_summary(array['t60-a','t60-b','t60-c'], current_date + 1, current_date + 2, 2)$q$),
  't60-a=instant,t60-b=request,t60-c=none');
select pg_temp.check('03 instant partner: confirmed, price from the listing (2 nights x 500)', pg_temp.as_role('authenticated', :T,
  $q$select status::text || ' ' || amount::text from public.request_booking('a6000000-0000-4000-8000-0000000001a1', current_date + 1, current_date + 3, 2, true, 'Sara')$q$), 'confirmed 1000.00');
select pg_temp.check('04 the two nights are taken', (select string_agg(units_open::text, ',' order by day) from public.listing_days where listing_id = 'a6000000-0000-4000-8000-0000000001a1'), '0,0,1');
select pg_temp.check('05 the same last unit cannot be booked twice', pg_temp.as_role('authenticated', :T,
  $q$select status::text from public.request_booking('a6000000-0000-4000-8000-0000000001a1', current_date + 2, current_date + 3, 1, true, 'Sara')$q$), 'ERR: not_available');
select pg_temp.check('06 availability after: A none for those nights', pg_temp.as_role('anon', '',
  $q$select status from public.availability_summary(array['t60-a'], current_date + 1, current_date + 2, 2)$q$), 'none');
select pg_temp.check('07 request partner: pending, expires in the answer window', pg_temp.as_role('authenticated', :T,
  $q$select status::text || ' ' || (extract(epoch from expires_at - now()) between 5390 and 5410)::text from public.request_booking('b6000000-0000-4000-8000-0000000001b1', current_date + 1, current_date + 2, 3, true, 'Sara')$q$), 'pending true');
select pg_temp.check('08 experience price is per guest (3 x 300)', (select amount::text from public.bookings where listing_id = 'b6000000-0000-4000-8000-0000000001b1'), '900.00');
select pg_temp.check('09 traveller cannot confirm their own request', pg_temp.as_role('authenticated', :T,
  $q$update public.bookings set status = 'confirmed' where listing_id = 'b6000000-0000-4000-8000-0000000001b1' returning status::text$q$), 'ERR:%');
select pg_temp.check('10 traveller cancels the room booking', pg_temp.as_role('authenticated', :T,
  $q$update public.bookings set status = 'cancelled' where listing_id = 'a6000000-0000-4000-8000-0000000001a1' returning status::text$q$), 'cancelled');
select pg_temp.check('11 cancelling gives the nights back', (select string_agg(units_open::text, ',' order by day) from public.listing_days where listing_id = 'a6000000-0000-4000-8000-0000000001a1'), '1,1,1');
select pg_temp.check('12 a listing cannot be booked by a direct insert', pg_temp.as_role('authenticated', :T,
  $q$insert into public.bookings (type, item_name, booking_date, amount, customer_name, adult_confirmed, listing_id) values ('hotel', 'x', now(), 1, 'x', true, 'a6000000-0000-4000-8000-0000000001a1') returning id::text$q$), 'ERR:%request_booking%');
select pg_temp.check('13 past dates refused', pg_temp.as_role('authenticated', :T,
  $q$select status::text from public.request_booking('a6000000-0000-4000-8000-0000000001a1', current_date - 1, current_date + 1, 1, true, 'S')$q$), 'ERR: invalid_dates');
select pg_temp.check('14 more guests than capacity refused', pg_temp.as_role('authenticated', :T,
  $q$select status::text from public.request_booking('a6000000-0000-4000-8000-0000000001a1', current_date + 1, current_date + 2, 3, true, 'S')$q$), 'ERR: too_many_guests');
select pg_temp.check('15 no price set by the partner: refused', pg_temp.as_role('authenticated', :T,
  $q$select status::text from public.request_booking('a6000000-0000-4000-8000-0000000001a2', current_date + 1, current_date + 2, 1, true, 'S')$q$), 'ERR: no_price');
select pg_temp.check('16 adult confirmation required', pg_temp.as_role('authenticated', :T,
  $q$select status::text from public.request_booking('a6000000-0000-4000-8000-0000000001a1', current_date + 1, current_date + 2, 1, false, 'S')$q$), 'ERR: adult_required');
select pg_temp.check('17 a night with no calendar row counts as closed', pg_temp.as_role('authenticated', :T,
  $q$select status::text from public.request_booking('a6000000-0000-4000-8000-0000000001a1', current_date + 3, current_date + 5, 1, true, 'S')$q$), 'ERR: not_available');

select n, test, case when passed then 'PASS' else 'FAIL' end, detail from r60 order by n;
select count(*) filter (where passed) || '/' || count(*) as summary from r60;
rollback;
