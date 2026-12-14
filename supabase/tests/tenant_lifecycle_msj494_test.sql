-- MSJ-494 checks: organisation lifecycle, checks, event journal, reservations view. One transaction, rolled back.
-- Run: supabase/tests/run-local.sh supabase/tests/tenant_lifecycle_msj494_test.sql
begin;
create temp table r494 (n serial, test text, passed boolean, detail text);
grant all on r494 to anon, authenticated;
create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r494 (test, passed, detail) values (test, coalesce(got, '<null>') like want, coalesce(got, '<null>'));
$$;
create function pg_temp.as_user(who text, stmt text) returns text language plpgsql as $$
declare err text; res text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', who, true);
  execute 'set local role authenticated';
  begin
    if stmt ~* '^\s*select|returning' then execute stmt into res; else execute stmt; end if;
  exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
  return coalesce(err, res, 'ok');
end $$;

insert into auth.users (id, email, aud, role) values
  ('e4940000-0000-4000-8000-000000000001', 'host@t494.local', 'authenticated', 'authenticated'),
  ('e4940000-0000-4000-8000-000000000002', 'out@t494.local', 'authenticated', 'authenticated');
insert into public.partners (id, name, kind, published) values
  ('e4940000-0000-4000-8000-0000000000a1', 'Riad T494', 'riad', false),
  ('e4940000-0000-4000-8000-0000000000a2', 'Live agency T494', 'agency', true);
insert into public.partner_members (partner_id, user_id) values ('e4940000-0000-4000-8000-0000000000a1', 'e4940000-0000-4000-8000-000000000001');

\o /dev/null
\set admin '00000000-0000-4000-8000-0000000000aa'
\set host 'e4940000-0000-4000-8000-000000000001'
\set out 'e4940000-0000-4000-8000-000000000002'

-- 1-3. Starting status and backfill rules
select pg_temp.check('unpublished riad starts as draft',
  (select lifecycle_status from public.organisations where id = 'e4940000-0000-4000-8000-0000000000a1'), 'draft');
select pg_temp.check('published agency is active',
  (select lifecycle_status from public.organisations where id = 'e4940000-0000-4000-8000-0000000000a2'), 'active');
select pg_temp.check('creation is journalled',
  (select count(*)::text from public.domain_events where event_type = 'organisation.created' and organisation_id = 'e4940000-0000-4000-8000-0000000000a1'), '1');

-- 4-7. Member actions
select pg_temp.check('an outsider cannot submit the riad',
  pg_temp.as_user(:'out', $q$select public.submit_organisation_for_review('e4940000-0000-4000-8000-0000000000a1')$q$), 'ERR:%members only%');
select pg_temp.check('the member sends the file',
  pg_temp.as_user(:'host', $q$select public.submit_organisation_for_review('e4940000-0000-4000-8000-0000000000a1')$q$), 'submitted');
select pg_temp.check('the member cannot verify',
  pg_temp.as_user(:'host', $q$select public.admin_set_organisation_status('e4940000-0000-4000-8000-0000000000a1', 'verified')$q$), 'ERR:%admins only%');
select pg_temp.check('the member cannot record a check',
  pg_temp.as_user(:'host', $q$select public.admin_record_check('e4940000-0000-4000-8000-0000000000a1', 'identity', 'passed')::text$q$), 'ERR:%admins only%');

-- 8-12. Admin verification needs every required check
select pg_temp.check('verification refused while checks are missing',
  pg_temp.as_user(:'admin', $q$select public.admin_set_organisation_status('e4940000-0000-4000-8000-0000000000a1', 'verified')$q$),
  'ERR:%checks missing: identity, business_registration, tourism_licence%');
select pg_temp.check('admin records identity',
  pg_temp.as_user(:'admin', $q$select (public.admin_record_check('e4940000-0000-4000-8000-0000000000a1', 'identity', 'passed') is not null)::text$q$), 'true');
select pg_temp.check('admin records registration',
  pg_temp.as_user(:'admin', $q$select (public.admin_record_check('e4940000-0000-4000-8000-0000000000a1', 'business_registration', 'passed') is not null)::text$q$), 'true');
select pg_temp.check('an expired licence does not count',
  pg_temp.as_user(:'admin', $q$select public.admin_record_check('e4940000-0000-4000-8000-0000000000a1', 'tourism_licence', 'passed', current_date - 1)::text || public.admin_set_organisation_status('e4940000-0000-4000-8000-0000000000a1', 'verified')$q$),
  'ERR:%checks missing: tourism_licence%');
select pg_temp.check('in-date licence: verified',
  pg_temp.as_user(:'admin', $q$select public.admin_record_check('e4940000-0000-4000-8000-0000000000a1', 'tourism_licence', 'passed', current_date + 20)::text || ' ' || public.admin_set_organisation_status('e4940000-0000-4000-8000-0000000000a1', 'verified')$q$),
  '% verified');

-- 13-15. What the member sees
select pg_temp.check('member sees its checks', pg_temp.as_user(:'host', $q$select count(*)::text from public.organisation_checks$q$), '3');
select pg_temp.check('outsider sees no checks', pg_temp.as_user(:'out', $q$select count(*)::text from public.organisation_checks$q$), '0');
select pg_temp.check('my_organisations: status, role, checks, expiring licence',
  pg_temp.as_user(:'host', $q$select lifecycle_status || '|' || array_to_string(roles, ',') || '|' || array_to_string(passed_checks, ',') || '|' || array_to_string(expiring_checks, ',') from public.my_organisations()$q$),
  'verified|hotel_manager|business_registration,identity,tourism_licence|tourism_licence');

-- 16-18. Publishing makes it active; suspension hides it
select pg_temp.check('admin publishes the riad',
  pg_temp.as_user(:'admin', $q$update public.partners set published = true where id = 'e4940000-0000-4000-8000-0000000000a1'$q$), 'ok');
select pg_temp.check('publishing makes the riad active',
  (select lifecycle_status || '/' || published from public.organisations where id = 'e4940000-0000-4000-8000-0000000000a1'), 'active/true');
select pg_temp.check('admin suspends with a reason',
  pg_temp.as_user(:'admin', $q$select public.admin_set_organisation_status('e4940000-0000-4000-8000-0000000000a1', 'suspended', 'licence under review')$q$), 'suspended');
select pg_temp.check('a suspended organisation is not published',
  (select published::text from public.organisations where id = 'e4940000-0000-4000-8000-0000000000a1'), 'false');
select pg_temp.check('an impossible transition is refused',
  pg_temp.as_user(:'admin', $q$select public.admin_set_organisation_status('e4940000-0000-4000-8000-0000000000a1', 'draft')$q$), 'ERR:%cannot go from suspended to draft%');
select pg_temp.check('the reason stays while the organisation is hidden',
  (select status_reason from public.organisations where id = 'e4940000-0000-4000-8000-0000000000a1'), 'licence under review');
select pg_temp.check('admin puts it back to active',
  pg_temp.as_user(:'admin', $q$select public.admin_set_organisation_status('e4940000-0000-4000-8000-0000000000a1', 'active', 'internal note')$q$), 'active');
select pg_temp.check('no reason is kept on a live organisation',
  coalesce((select status_reason from public.organisations where id = 'e4940000-0000-4000-8000-0000000000a1'), 'none'), 'none');

-- 20-24. Journal
select pg_temp.check('status changes journalled in order',
  (select string_agg(data->>'to', ',' order by id) from public.domain_events where event_type = 'organisation.status_changed' and organisation_id = 'e4940000-0000-4000-8000-0000000000a1'),
  'submitted,verified,active,suspended,active');
select pg_temp.check('member reads its journal', pg_temp.as_user(:'host', $q$select (count(*) > 5)::text from public.domain_events where organisation_id = 'e4940000-0000-4000-8000-0000000000a1'$q$), 'true');
select pg_temp.check('outsider reads nothing of it', pg_temp.as_user(:'out', $q$select count(*)::text from public.domain_events where organisation_id = 'e4940000-0000-4000-8000-0000000000a1'$q$), '0');
select pg_temp.check('nobody can insert into the journal',
  pg_temp.as_user(:'admin', $q$insert into public.domain_events (event_type, subject_type, subject_id) values ('x.y', 'offer', gen_random_uuid())$q$), 'ERR:%permission denied%');
do $$ declare ok boolean := false; begin
  begin update public.domain_events set data = '{"x":1}' where id = (select min(id) from public.domain_events); exception when others then ok := true; end;
  insert into r494 (test, passed, detail) values ('journal is append-only, even for the owner', ok, '');
end $$;

-- 25-27. Bookings feed the journal and the reservations view
insert into public.bookings (user_id, type, item_name, booking_date, amount, customer_name, adult_confirmed)
values (:'out', 'hotel', 'Room T494', now() + interval '10 days', 0, 'Out T494', true);
select pg_temp.check('a booking is journalled for its traveller',
  pg_temp.as_user(:'out', $q$select count(*)::text from public.domain_events where event_type = 'request.created' and subject_type = 'booking'$q$), '1');
select pg_temp.check('the traveller sees the booking as requested in reservations',
  pg_temp.as_user(:'out', $q$select source || '/' || status from public.reservations$q$), 'booking/requested');
select pg_temp.check('another user sees no reservation of his', pg_temp.as_user(:'host', $q$select count(*)::text from public.reservations$q$), '0');

-- 28. Deleting a user keeps the journal (foreign key set to null)
delete from auth.users where id = 'e4940000-0000-4000-8000-000000000002';
select pg_temp.check('deleting an account still works and unlinks the journal',
  (select count(*)::text from public.domain_events where traveller_id = 'e4940000-0000-4000-8000-000000000002'), '0');

\o
select test, case when passed then 'PASS' else 'FAIL' end as result, detail from r494 order by n;
rollback;
