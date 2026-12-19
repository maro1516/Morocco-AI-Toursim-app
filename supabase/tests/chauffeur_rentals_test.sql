-- Car rental with chauffeur (migrations 20261211230000/01): role, profile, offers, linked requests, chauffeur console,
-- moderated reviews (one per booking, after the trip) and admin-only external ratings.
-- Accounts: admin, drivers D and E (two chauffeurs), riad member R, traveller T (signed in), anonymous visitor.
begin;
create temp table rc (n serial, test text, passed boolean, detail text);
grant all on rc to anon, authenticated;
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
  insert into rc (test, passed, detail) values (test, coalesce(got, '<null>') like want, coalesce(got, '<null>'));
$$;

insert into private.iam_admin_allowlist (email, note) values ('admin@tch.local', 'test fixture') on conflict do nothing;
insert into auth.users (id, email, aud, role) values
  ('c0000000-0000-4000-8000-0000000000ad', 'admin@tch.local', 'authenticated', 'authenticated'),
  ('c0000000-0000-4000-8000-0000000000d1', 'driver.d@tch.local', 'authenticated', 'authenticated'),
  ('c0000000-0000-4000-8000-0000000000e1', 'driver.e@tch.local', 'authenticated', 'authenticated'),
  ('c0000000-0000-4000-8000-0000000000a1', 'riad@tch.local', 'authenticated', 'authenticated'),
  ('c0000000-0000-4000-8000-0000000000f1', 'traveller@tch.local', 'authenticated', 'authenticated');
insert into public.user_roles (user_id, role) values ('c0000000-0000-4000-8000-0000000000ad', 'admin') on conflict do nothing;
insert into public.partners (id, name, kind, published) values ('c0000000-0000-4000-8000-00000000aaaa', 'Riad R', 'riad', true);
insert into public.partner_members (partner_id, user_id) values ('c0000000-0000-4000-8000-00000000aaaa', 'c0000000-0000-4000-8000-0000000000a1');

\set ADM '''c0000000-0000-4000-8000-0000000000ad'''
\set D '''c0000000-0000-4000-8000-0000000000d1'''
\set E '''c0000000-0000-4000-8000-0000000000e1'''
\set R '''c0000000-0000-4000-8000-0000000000a1'''
\set T '''c0000000-0000-4000-8000-0000000000f1'''

-- Creating chauffeurs
select pg_temp.check('01 a traveller cannot create a chauffeur', pg_temp.as_role('authenticated', :T,
  $q$select public.admin_create_chauffeur('Fake', null, 'x@tch.local', 'traveller@tch.local')::text$q$), 'ERR:%admins only%');
select pg_temp.check('02 admin cannot link an e-mail with no account', pg_temp.as_role('authenticated', :ADM,
  $q$select public.admin_create_chauffeur('Nobody', null, 'x@tch.local', 'nobody@tch.local')::text$q$), 'ERR:%sign up first%');
select pg_temp.as_role('authenticated', :ADM, $q$select public.admin_create_chauffeur('Driver D', null, 'contact.d@tch.local', 'Driver.D@tch.local')::text$q$) as cd \gset
select pg_temp.as_role('authenticated', :ADM, $q$select public.admin_create_chauffeur('Driver E', null, 'contact.e@tch.local', 'driver.e@tch.local')::text$q$) as ce \gset
select pg_temp.check('03 admin creates chauffeur D', (select kind || ',' || published from public.partners where id = :'cd'::uuid), 'chauffeur,false');
select pg_temp.check('04 driver D gets the chauffeur role', (select count(*)::text from public.user_roles where user_id = :D and role = 'chauffeur'), '1');
select pg_temp.check('05 ... and a chauffeur membership of the organisation',
  (select role::text from public.memberships where organisation_id = :'cd'::uuid and user_id = :D), 'chauffeur');
select pg_temp.check('06 admin list shows both chauffeurs', pg_temp.as_role('authenticated', :ADM, 'select count(*)::text from public.admin_chauffeurs()'), '2');
select pg_temp.check('07 a chauffeur cannot list chauffeurs', pg_temp.as_role('authenticated', :D, 'select count(*)::text from public.admin_chauffeurs()'), 'ERR:%admins only%');

-- Profile
select pg_temp.check('08 driver D edits own profile', pg_temp.as_role('authenticated', :D,
  format($q$update public.chauffeur_profiles set languages = '{fr,en,ar}', vehicle_make = 'Toyota', vehicle_seats = 6 where partner_id = %L returning vehicle_make$q$, :'cd')), 'Toyota');
select pg_temp.check('09 driver D cannot mark the licence as checked', pg_temp.as_role('authenticated', :D,
  format($q$update public.chauffeur_profiles set licence_checked_at = now() where partner_id = %L returning coalesce(licence_checked_at::text, 'null')$q$, :'cd')), 'null');
select pg_temp.check('10 driver D cannot edit driver E''s profile', pg_temp.as_role('authenticated', :D,
  format($q$update public.chauffeur_profiles set bio = 'hacked' where partner_id = %L returning bio$q$, :'ce')), 'ok');
select pg_temp.check('11 admin marks the licence and insurance as checked', pg_temp.as_role('authenticated', :ADM,
  format($q$update public.chauffeur_profiles set licence_checked_at = now(), insurance_checked_at = now() where partner_id = %L returning (licence_checked_at is not null)::text$q$, :'cd')), 'true');
select pg_temp.check('12 a profile cannot be attached to a riad', pg_temp.as_role('authenticated', :ADM,
  $q$insert into public.chauffeur_profiles (partner_id) values ('c0000000-0000-4000-8000-00000000aaaa') returning partner_id::text$q$), 'ERR:%chauffeurs only%');

-- Offers
select pg_temp.check('13 driver D adds a car with driver with its own day price', pg_temp.as_role('authenticated', :D,
  format($q$insert into public.listings (id, partner_id, kind, name, capacity, price_mad, published) values ('c0000000-0000-4000-8000-0000000c0001', %L, 'car_with_driver', 'Toyota Prado, Marrakech day', 6, 1200, true) returning name$q$, :'cd')), 'Toyota Prado%');
select pg_temp.check('14 a chauffeur cannot list a room', pg_temp.as_role('authenticated', :D,
  format($q$insert into public.listings (partner_id, kind, name, capacity) values (%L, 'room', 'Room', 2) returning id::text$q$, :'cd')), 'ERR:%cars with driver only%');
select pg_temp.check('15 a riad cannot list a car with driver', pg_temp.as_role('authenticated', :R,
  $q$insert into public.listings (partner_id, kind, name, capacity) values ('c0000000-0000-4000-8000-00000000aaaa', 'car_with_driver', 'Car', 4) returning id::text$q$), 'ERR:%cars with driver only%');
select pg_temp.check('16 driver E cannot add an offer to driver D', pg_temp.as_role('authenticated', :E,
  format($q$insert into public.listings (partner_id, kind, name, capacity) values (%L, 'car_with_driver', 'Intruder', 4) returning id::text$q$, :'cd')), 'ERR:%');
select pg_temp.check('17 the offer is mirrored as a car_with_driver offer', (select kind from public.offers where id = 'c0000000-0000-4000-8000-0000000c0001'), 'car_with_driver');
select pg_temp.check('18 driver D cannot publish itself', pg_temp.as_role('authenticated', :D,
  format($q$update public.partners set published = true where id = %L returning name$q$, :'cd')), 'ERR:%only an admin%');
insert into public.listings (id, partner_id, kind, name, capacity, published) values ('c0000000-0000-4000-8000-0000000c0002', :'ce'::uuid, 'car_with_driver', 'Dacia, unpublished chauffeur', 4, true);
select pg_temp.check('19 anon sees no unpublished chauffeur', pg_temp.as_role('anon', '', 'select count(*)::text from public.chauffeur_profiles'), '0');
select pg_temp.check('20 admin publishes driver D', pg_temp.as_role('authenticated', :ADM,
  format($q$update public.partners set published = true where id = %L returning name$q$, :'cd')), 'Driver D');
select pg_temp.check('21 anon sees D''s offer and profile, not E''s', pg_temp.as_role('anon', '',
  $q$select (select string_agg(name, ',') from public.listings where kind = 'car_with_driver') || ' / ' || (select count(*) from public.chauffeur_profiles)$q$), 'Toyota Prado, Marrakech day / 1');
select pg_temp.check('22 anon cannot read the chauffeur contact', pg_temp.as_role('anon', '', 'select count(*)::text from public.partner_private'), 'ERR:%');

-- Requests (guest flow, no account)
select pg_temp.as_role('anon', '', $q$select token from public.submit_booking_request('chauffeur', '[{"id":"chauffeur-c0000000-0000-4000-8000-0000000c0001","name":"Toyota Prado"}]'::jsonb, current_date + 3, current_date + 4, 4, 'Airport pick-up', 'Sara Bennani', 'sara@tch.local', '+212600000000', 'fr')$q$) as tok \gset
select pg_temp.check('23 a chauffeur request is linked to the offer and the chauffeur',
  (select (partner_id = :'cd'::uuid and listing_id = 'c0000000-0000-4000-8000-0000000c0001')::text from public.guest_booking_requests where token_hash = private.guest_token_hash(:'tok')), 'true');
select pg_temp.check('24 an unknown offer is refused', pg_temp.as_role('anon', '',
  $q$select ref from public.submit_booking_request('chauffeur', '[{"id":"not-a-car"}]'::jsonb, current_date + 3, null, 2, null, 'Sam Doe', 'sam@tch.local', '+212600000001')$q$), 'ERR:%unknown chauffeur offer%');
select pg_temp.check('25 an offer of an unpublished chauffeur is refused', pg_temp.as_role('anon', '',
  $q$select ref from public.submit_booking_request('chauffeur', '[{"id":"c0000000-0000-4000-8000-0000000c0002"}]'::jsonb, current_date + 3, null, 2, null, 'Sam Doe', 'sam@tch.local', '+212600000001')$q$), 'ERR:%unknown chauffeur offer%');
select pg_temp.check('26 more passengers than seats is refused', pg_temp.as_role('anon', '',
  $q$select ref from public.submit_booking_request('chauffeur', '[{"id":"c0000000-0000-4000-8000-0000000c0001"}]'::jsonb, current_date + 3, null, 9, null, 'Sam Doe', 'sam@tch.local', '+212600000001')$q$), 'ERR:%too many passengers%');
select pg_temp.check('27 other kinds stay unlinked', pg_temp.as_role('anon', '',
  $q$select ref from public.submit_booking_request('experience', '[{"id":"c0000000-0000-4000-8000-0000000c0001"}]'::jsonb, current_date + 3, null, 2, null, 'Sam Doe', 'sam@tch.local', '+212600000001')$q$), 'MAT-%');
select pg_temp.check('27b ... with no chauffeur', (select count(*)::text from public.guest_booking_requests where kind = 'experience' and partner_id is not null), '0');
select ref as rref, id as rid from public.guest_booking_requests where token_hash = private.guest_token_hash(:'tok') \gset

-- Chauffeur console
select pg_temp.check('28 driver D sees the request, first name only', pg_temp.as_role('authenticated', :D,
  'select string_agg(first_name || ''|'' || listing_name, '','') from public.chauffeur_booking_requests()'), 'Sara|Toyota Prado, Marrakech day');
select pg_temp.check('29 driver E sees none of it', pg_temp.as_role('authenticated', :E, 'select count(*)::text from public.chauffeur_booking_requests()'), '0');
select pg_temp.check('30 a traveller sees none', pg_temp.as_role('authenticated', :T, 'select count(*)::text from public.chauffeur_booking_requests()'), '0');
select pg_temp.check('31 anon cannot open the console', pg_temp.as_role('anon', '', 'select count(*)::text from public.chauffeur_booking_requests()'), 'ERR:%');
select pg_temp.check('32 driver E cannot answer D''s request', pg_temp.as_role('authenticated', :E,
  format($q$select public.chauffeur_respond_booking(%L, 'approve')$q$, :'rref')), 'ERR:%not your request%');
select pg_temp.check('33 a decline needs a reason', pg_temp.as_role('authenticated', :D,
  format($q$select public.chauffeur_respond_booking(%L, 'decline')$q$, :'rref')), 'ERR:%reason%');
select pg_temp.check('34 driver D approves with a meeting point', pg_temp.as_role('authenticated', :D,
  format($q$select public.chauffeur_respond_booking(%L, 'approve', 'See you', 'Arrivals hall, Menara airport', '+212 611 111 111')$q$, :'rref')), 'approved');
select pg_temp.check('35 the traveller confirms with the private link', pg_temp.as_role('anon', '',
  format($q$select public.traveler_respond_booking(%L, 'confirm')$q$, :'tok')), 'confirmed');
select pg_temp.check('36 no rating before the trip', pg_temp.as_role('anon', '',
  format($q$select public.rate_booking(%L, 5, 'Great')::text$q$, :'tok')), 'ERR:%after the trip%');

-- Reviews
update public.guest_booking_requests set start_date = current_date - 5, end_date = current_date - 4 where ref = :'rref';
select pg_temp.check('37 the traveller rates after the trip', pg_temp.as_role('anon', '',
  format($q$select public.rate_booking(%L, 5, 'On time and careful driver')::text$q$, :'tok')), '');
select pg_temp.check('38 ... the rating waits for moderation', (select rating_status from public.guest_booking_requests where ref = :'rref'), 'pending');
select pg_temp.check('39 one review per booking', pg_temp.as_role('anon', '',
  format($q$select public.rate_booking(%L, 1, 'again')::text$q$, :'tok')), 'ERR:%already rated%');
select pg_temp.check('40 a pending review is not public', pg_temp.as_role('anon', '', 'select count(*)::text from public.partner_reviews'), '0');
select pg_temp.check('41 ... nor shown to the chauffeur', pg_temp.as_role('authenticated', :D,
  'select coalesce(max(rating)::text, ''none'') from public.chauffeur_booking_requests()'), 'none');
select pg_temp.check('42 nobody writes a review directly', pg_temp.as_role('authenticated', :T,
  format($q$insert into public.partner_reviews (partner_id, request_id, rating, reviewer_name, trip_month) values (%L, %L, 5, 'Me', current_date) returning id::text$q$, :'cd', :'rid')), 'ERR:%');
select pg_temp.check('43 a chauffeur cannot moderate', pg_temp.as_role('authenticated', :D,
  format($q$select public.moderate_booking_review(%L, 'publish')$q$, :'rref')), 'ERR:%admins only%');
select pg_temp.check('44 admin sees the pending review', pg_temp.as_role('authenticated', :ADM, 'select string_agg(partner_name || ''|'' || rating, '','') from public.admin_pending_reviews()'), 'Driver D|5');
select pg_temp.check('45 admin publishes it', pg_temp.as_role('authenticated', :ADM,
  format($q$select public.moderate_booking_review(%L, 'publish')$q$, :'rref')), 'published');
select pg_temp.check('46 anon sees it with the first name and trip month only', pg_temp.as_role('anon', '',
  $q$select reviewer_name || '|' || rating || '|' || (trip_month = date_trunc('month', current_date - 5)::date) from public.partner_reviews$q$), 'Sara|5|true');
select pg_temp.check('47 the chauffeur now sees the published rating', pg_temp.as_role('authenticated', :D,
  'select max(rating)::text from public.chauffeur_booking_requests()'), '5');
select pg_temp.check('48 admin hides it again', pg_temp.as_role('authenticated', :ADM,
  format($q$select public.moderate_booking_review(%L, 'hide')$q$, :'rref')), 'hidden');
select pg_temp.check('49 ... and it is no longer public', pg_temp.as_role('anon', '', 'select count(*)::text from public.partner_reviews'), '0');
select pg_temp.check('50 a request cannot move to another chauffeur', pg_temp.as_role('authenticated', :ADM,
  format($q$update public.guest_booking_requests set partner_id = %L where ref = %L returning (partner_id = %L)::text$q$, :'ce', :'rref', :'cd')), 'true');

-- External ratings
select pg_temp.check('51 a chauffeur cannot enter its own external rating', pg_temp.as_role('authenticated', :D,
  format($q$insert into public.external_ratings (partner_id, platform, score, source_url) values (%L, 'trustpilot', 5, 'https://www.trustpilot.com/review/example.com') returning id::text$q$, :'cd')), 'ERR:%');
select pg_temp.check('52 the source must be an https link', pg_temp.as_role('authenticated', :ADM,
  format($q$insert into public.external_ratings (partner_id, platform, score, source_url) values (%L, 'trustpilot', 4.6, 'http://example.com') returning id::text$q$, :'cd')), 'ERR:%');
select pg_temp.check('53 the score cannot exceed the scale', pg_temp.as_role('authenticated', :ADM,
  format($q$insert into public.external_ratings (partner_id, platform, score, scale, source_url) values (%L, 'google', 7, 5, 'https://maps.google.com/x') returning id::text$q$, :'cd')), 'ERR:%');
select pg_temp.check('54 "other" needs the platform name', pg_temp.as_role('authenticated', :ADM,
  format($q$insert into public.external_ratings (partner_id, platform, score, source_url) values (%L, 'other', 4, 'https://example.com/x') returning id::text$q$, :'cd')), 'ERR:%');
select pg_temp.check('55 admin enters a Trustpilot score with its link and date', pg_temp.as_role('authenticated', :ADM,
  format($q$insert into public.external_ratings (partner_id, platform, score, review_count, source_url) values (%L, 'trustpilot', 4.6, 120, 'https://www.trustpilot.com/review/example.com') returning platform || ' ' || score || '/' || scale$q$, :'cd')), 'trustpilot 4.6/5.0');
select pg_temp.check('56 anon reads it for the published chauffeur', pg_temp.as_role('anon', '', 'select string_agg(platform || ''|'' || checked_on, '','') from public.external_ratings'), 'trustpilot|' || current_date);

-- Removing the driver
delete from public.partner_members where partner_id = :'cd'::uuid and user_id = :D;
select pg_temp.check('57 removing the driver from the chauffeur removes the role', (select count(*)::text from public.user_roles where user_id = :D and role = 'chauffeur'), '0');
select pg_temp.check('58 ... and the console is empty for them', pg_temp.as_role('authenticated', :D, 'select count(*)::text from public.chauffeur_booking_requests()'), '0');

select n, test, case when passed then 'PASS' else 'FAIL' end, detail from rc order by n;
select count(*) filter (where passed) || '/' || count(*) as summary from rc;
rollback;
