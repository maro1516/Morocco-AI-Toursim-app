-- MSJ-372 checks: regions, cities.region_id and city_id resolved from free text.
-- One transaction, rolled back at the end. Run with supabase/tests/run-local.sh.
begin;
create temp table r372 (n serial, test text, passed boolean, detail text);

insert into public.cities (id, name, region, lat, lng) values
  ('t372-fes', 'Fès T372', 'Fès-Meknès', 34, -5),
  ('t372-new', 'Newtown T372', 'Région T372', 31, -7);
insert into public.places (id, city_id, name, category) values ('t372-place', 't372-fes', 'Bab Boujloud T372', 'Landmark');

insert into r372 (test, passed, detail)
select 'region id from region text', region_id = 'fes-meknes', region_id from public.cities where id = 't372-fes';
insert into r372 (test, passed, detail)
select 'a new region is created by the seed', exists (select 1 from public.regions where id = 'region-t372' and name = 'Région T372'), '';
insert into r372 (test, passed, detail)
select 'every city has a region', count(*) = 0, count(*)::text from public.cities where region_id is null;

insert into auth.users (id, email, aud, role) values ('e3720000-0000-4000-8000-000000000001', 'u@t372.local', 'authenticated', 'authenticated');
insert into public.companies (id, name) values ('e3720000-0000-4000-8000-0000000000c1', 'T372');
insert into public.business_trips (user_id, company_id, city, start_date, end_date)
values ('e3720000-0000-4000-8000-000000000001', 'e3720000-0000-4000-8000-0000000000c1', '  fes t372 ', current_date, current_date);
insert into r372 (test, passed, detail)
select 'trip city text matched ignoring case, accents and spaces', city_id = 't372-fes', coalesce(city_id, '<null>')
from public.business_trips where user_id = 'e3720000-0000-4000-8000-000000000001';

insert into public.per_diem_rates (company_id, country, city, daily_rate, source) values
  ('e3720000-0000-4000-8000-0000000000c1', 'Morocco', 'FÈS T372', 400, 'test'),
  ('e3720000-0000-4000-8000-0000000000c1', 'France', 'Fès T372', 90, 'test');
insert into r372 (test, passed, detail)
select 'per diem in Morocco gets a city id', city_id = 't372-fes', coalesce(city_id, '<null>') from public.per_diem_rates
 where company_id = 'e3720000-0000-4000-8000-0000000000c1' and country = 'Morocco';
insert into r372 (test, passed, detail)
select 'per diem abroad keeps text only', city_id is null, coalesce(city_id, '<null>') from public.per_diem_rates
 where company_id = 'e3720000-0000-4000-8000-0000000000c1' and country = 'France';

insert into public.stalls (id, name, location) values ('e3720000-0000-4000-8000-0000000000b1', 'Stall T372', 'Atlantis');
insert into r372 (test, passed, detail)
select 'unknown city stays null', city_id is null, coalesce(city_id, '<null>') from public.stalls where id = 'e3720000-0000-4000-8000-0000000000b1';
update public.stalls set location = 'Fès T372' where id = 'e3720000-0000-4000-8000-0000000000b1';
insert into r372 (test, passed, detail)
select 'changing the text re-resolves', city_id = 't372-fes', coalesce(city_id, '<null>') from public.stalls where id = 'e3720000-0000-4000-8000-0000000000b1';

insert into public.hidden_gems (week_start, place, city_name, title_en, body_en)
values ('2099-01-05', 'bab boujloud t372', 'Fès T372', 'Gem', 'A twenty character body for the test.');
insert into r372 (test, passed, detail)
select 'hidden gem gets city and place ids', city_id = 't372-fes' and place_id = 't372-place', coalesce(city_id, '<null>') || '/' || coalesce(place_id, '<null>')
from public.hidden_gems where week_start = '2099-01-05';

insert into r372 (test, passed, detail)
select 'anon can read regions', has_table_privilege('anon', 'public.regions', 'select'), '';

select test, case when passed then 'PASS' else 'FAIL' end as result, detail from r372 order by n;
rollback;
