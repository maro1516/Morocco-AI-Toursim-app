-- RLS checks for migration 003 (destinations, seller applications, guest AI usage).
-- Self-cleaning: creates 4 test users, records results, removes everything it created.
-- MSJ-291: admin is reserved to allow-listed emails; this fixture's admin is listed for the run only.
insert into private.iam_admin_allowlist (email, note) values ('ad@test.local', 'test fixture') on conflict do nothing;
create temp table r3 (n serial, test text, passed boolean, detail text);

-- Runs `stmt` as `who` (a user id, or 'anon') and records whether it succeeded as expected.
create function pg_temp.expect(test text, who text, stmt text, should_pass boolean) returns void
language plpgsql as $$
declare err text;
begin
  if who = 'anon' then
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    execute 'set local role anon';
  else
    perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
  end if;
  begin
    execute stmt;
  exception when others then err := sqlerrm;
  end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  insert into r3 (test, passed, detail) values
    (test, (err is null) = should_pass, coalesce(err, case when should_pass then 'ok' else 'NOT BLOCKED' end));
end $$;

insert into auth.users (id, email, aud, role, raw_user_meta_data) values
 ('a3000000-0000-4000-8000-000000000001','u1@test.local','authenticated','authenticated','{"full_name":"Applicant"}'),
 ('a3000000-0000-4000-8000-000000000002','u2@test.local','authenticated','authenticated','{"full_name":"Other"}'),
 ('a3000000-0000-4000-8000-000000000003','hm@test.local','authenticated','authenticated','{"full_name":"Hotel Mgr"}'),
 ('a3000000-0000-4000-8000-000000000004','ad@test.local','authenticated','authenticated','{"full_name":"Admin"}');
insert into public.user_roles (user_id, role) values
 ('a3000000-0000-4000-8000-000000000003','hotel_manager'), ('a3000000-0000-4000-8000-000000000004','admin') on conflict do nothing;

select pg_temp.expect('Anon reads cities', 'anon', 'select 1/(count(*)::int / 40) from public.cities', true);
select pg_temp.expect('Anon reads places', 'anon', 'select 1/count(*)::int from public.places', true);
select pg_temp.expect('Anon cannot insert a city', 'anon',
  $q$insert into public.cities (id,name,region,lat,lng) values ('zz-test','Zz','Oriental',34,-2)$q$, false);
select pg_temp.expect('User cannot add a place', 'a3000000-0000-4000-8000-000000000001',
  $q$insert into public.places (id,city_id,name,category) values ('t3-u1','mar-01','X','Hotel')$q$, false);
select pg_temp.expect('Hotel manager can add a place', 'a3000000-0000-4000-8000-000000000003',
  $q$insert into public.places (id,city_id,name,category) values ('t3-hm','mar-01','Test Riad','Hotel')$q$, true);
select pg_temp.expect('Hotel manager cannot edit curated places', 'a3000000-0000-4000-8000-000000000003',
  $q$do $d$ begin update public.places set name='hacked' where id='lm-mar-1'; if not found then raise exception 'no row updated'; end if; end $d$$q$, false);
select pg_temp.expect('User submits own pending application', 'a3000000-0000-4000-8000-000000000001',
  $q$insert into public.stall_applications (kind,owner_name,stall_name,description) values ('artisan','Amina','T3 Pottery','Hand-made')$q$, true);
select pg_temp.expect('User cannot self-approve on insert', 'a3000000-0000-4000-8000-000000000001',
  $q$insert into public.stall_applications (kind,owner_name,stall_name,description,status) values ('artisan','Amina','T3 Bad','x','approved')$q$, false);
select pg_temp.expect('Other user cannot see the application', 'a3000000-0000-4000-8000-000000000002',
  $q$do $d$ begin if exists (select 1 from public.stall_applications where stall_name='T3 Pottery') then raise exception 'visible'; end if; end $d$$q$, true);
select pg_temp.expect('Applicant cannot approve own application', 'a3000000-0000-4000-8000-000000000001',
  $q$select public.review_stall_application((select id from public.stall_applications where stall_name='T3 Pottery'), true)$q$, false);
select pg_temp.expect('Admin approves application', 'a3000000-0000-4000-8000-000000000004',
  $q$select public.review_stall_application((select id from public.stall_applications where stall_name='T3 Pottery'), true)$q$, true);
select pg_temp.expect('Admin cannot review twice', 'a3000000-0000-4000-8000-000000000004',
  $q$select public.review_stall_application((select id from public.stall_applications where stall_name='T3 Pottery'), false)$q$, false);

insert into r3 (test, passed, detail)
select 'Approval created exactly one live stall', count(*) = 1, count(*) || ' stall(s)'
from public.stalls s join public.stall_applications a on a.stall_id = s.id and a.status = 'approved' and a.stall_name = 'T3 Pottery';

do $$ begin
  begin
    insert into public.ai_usage (endpoint) values ('test');
    insert into r3 (test, passed, detail) values ('ai_usage needs a user or client key', false, 'NOT BLOCKED');
  exception when check_violation then
    insert into r3 (test, passed, detail) values ('ai_usage needs a user or client key', true, 'blocked');
  end;
end $$;

-- cleanup
delete from public.stalls where id in (select stall_id from public.stall_applications where stall_name like 'T3 %');
delete from public.places where id like 't3-%';
delete from auth.users where id::text like 'a3000000-0000-4000-8000-00000000000%';
select n, test, passed, detail from r3 order by n;
delete from private.iam_admin_allowlist where email = 'ad@test.local' and note = 'test fixture';
