-- MSJ-259 isolation: two partners (A published, B not), their members, a traveller, an admin, an anonymous visitor.
begin;
create temp table r59 (n serial, test text, passed boolean, detail text);
grant all on r59 to anon, authenticated;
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
  insert into r59 (test, passed, detail) values (test, coalesce(got, '<null>') like want, coalesce(got, '<null>'));
$$;

-- MSJ-291: admin is reserved to allow-listed emails; this fixture's admin is listed inside this rolled-back run.
insert into private.iam_admin_allowlist (email, note) values ('admin@t59.local', 'test fixture') on conflict do nothing;
insert into auth.users (id, email, aud, role) values
  ('a5900000-0000-4000-8000-00000000000a', 'a@t59.local', 'authenticated', 'authenticated'),
  ('b5900000-0000-4000-8000-00000000000b', 'b@t59.local', 'authenticated', 'authenticated'),
  ('c5900000-0000-4000-8000-00000000000c', 'traveller@t59.local', 'authenticated', 'authenticated'),
  ('d5900000-0000-4000-8000-00000000000d', 'admin@t59.local', 'authenticated', 'authenticated');
insert into public.user_roles (user_id, role) values ('d5900000-0000-4000-8000-00000000000d', 'admin') on conflict do nothing;
insert into public.partners (id, name, kind, published) values
  ('a5900000-0000-4000-8000-0000000000aa', 'Riad A', 'riad', true),
  ('b5900000-0000-4000-8000-0000000000bb', 'Agency B', 'agency', false);
insert into public.partner_private values ('a5900000-0000-4000-8000-0000000000aa', 'a@riad.example'), ('b5900000-0000-4000-8000-0000000000bb', 'b@agency.example');
insert into public.partner_members (partner_id, user_id) values
  ('a5900000-0000-4000-8000-0000000000aa', 'a5900000-0000-4000-8000-00000000000a'),
  ('b5900000-0000-4000-8000-0000000000bb', 'b5900000-0000-4000-8000-00000000000b');
insert into public.listings (id, partner_id, kind, name, capacity, published) values
  ('a5900000-0000-4000-8000-0000000001a1', 'a5900000-0000-4000-8000-0000000000aa', 'room', 'Room A1', 2, true),
  ('a5900000-0000-4000-8000-0000000001a2', 'a5900000-0000-4000-8000-0000000000aa', 'room', 'Room A2 draft', 2, false),
  ('b5900000-0000-4000-8000-0000000001b1', 'b5900000-0000-4000-8000-0000000000bb', 'experience', 'Tour B1', 8, true);
insert into public.listing_days values
  ('a5900000-0000-4000-8000-0000000001a1', current_date + 1, 1),
  ('a5900000-0000-4000-8000-0000000001a2', current_date + 1, 1),
  ('b5900000-0000-4000-8000-0000000001b1', current_date + 1, 4);

\set A '''a5900000-0000-4000-8000-00000000000a'''
\set B '''b5900000-0000-4000-8000-00000000000b'''
\set T '''c5900000-0000-4000-8000-00000000000c'''
\set ADM '''d5900000-0000-4000-8000-00000000000d'''

select pg_temp.check('01 anon sees only the published partner', pg_temp.as_role('anon', '', 'select string_agg(name, '','' order by name) from public.partners'), 'Riad A');
select pg_temp.check('02 anon cannot read partner contacts', pg_temp.as_role('anon', '', 'select count(*)::text from public.partner_private'), 'ERR:%');
select pg_temp.check('03 traveller cannot read partner contacts', pg_temp.as_role('authenticated', :T, 'select count(*)::text from public.partner_private'), '0');
select pg_temp.check('04 member A reads only its own contact', pg_temp.as_role('authenticated', :A, 'select string_agg(contact_email, '','') from public.partner_private'), 'a@riad.example');
select pg_temp.check('05 member B sees its unpublished partner', pg_temp.as_role('authenticated', :B, 'select string_agg(name, '','' order by name) from public.partners'), 'Agency B,Riad A');
select pg_temp.check('06 anon sees published listings of published partners only', pg_temp.as_role('anon', '', 'select string_agg(name, '','' order by name) from public.listings'), 'Room A1');
select pg_temp.check('07 anon sees open days of visible listings only', pg_temp.as_role('anon', '', 'select count(*)::text from public.listing_days'), '1');
select pg_temp.check('08 member A sees its draft listing', pg_temp.as_role('authenticated', :A, 'select count(*)::text from public.listings where partner_id = ''a5900000-0000-4000-8000-0000000000aa'''), '2');
select pg_temp.check('09 member B cannot add a listing to partner A', pg_temp.as_role('authenticated', :B,
  $q$insert into public.listings (partner_id, kind, name, capacity) values ('a5900000-0000-4000-8000-0000000000aa', 'room', 'Intruder', 2) returning id::text$q$), 'ERR:%');
select pg_temp.check('10 member A adds a listing with its own price', pg_temp.as_role('authenticated', :A,
  $q$insert into public.listings (id, partner_id, kind, name, capacity, price_mad) values ('a5900000-0000-4000-8000-0000000001a3', 'a5900000-0000-4000-8000-0000000000aa', 'room', 'Room A3', 3, 650) returning name$q$), 'Room A3');
select pg_temp.check('10b ... and opens a day for it', pg_temp.as_role('authenticated', :A,
  $q$insert into public.listing_days values ('a5900000-0000-4000-8000-0000000001a3', current_date + 2, 1) returning units_open::text$q$), '1');
select pg_temp.check('11 member B cannot change partner A days', pg_temp.as_role('authenticated', :B,
  $q$update public.listing_days set units_open = 0 where listing_id = 'a5900000-0000-4000-8000-0000000001a1' returning units_open::text$q$), 'ok');
select pg_temp.check('11b ... and the day is unchanged', (select units_open::text from public.listing_days where listing_id = 'a5900000-0000-4000-8000-0000000001a1' and day = current_date + 1), '1');
select pg_temp.check('12 traveller cannot open days', pg_temp.as_role('authenticated', :T,
  $q$insert into public.listing_days values ('a5900000-0000-4000-8000-0000000001a1', current_date + 5, 3) returning units_open::text$q$), 'ERR:%');
select pg_temp.check('13 member B cannot publish its own partner', pg_temp.as_role('authenticated', :B,
  $q$update public.partners set published = true where id = 'b5900000-0000-4000-8000-0000000000bb' returning name$q$), 'ERR:%only an admin%');
select pg_temp.check('14 member A cannot move a listing to partner B', pg_temp.as_role('authenticated', :A,
  $q$update public.listings set partner_id = 'b5900000-0000-4000-8000-0000000000bb' where id = 'a5900000-0000-4000-8000-0000000001a1' returning name$q$), 'ERR:%');
select pg_temp.check('15 traveller cannot create a partner', pg_temp.as_role('authenticated', :T,
  $q$insert into public.partners (name, kind) values ('Fake riad', 'riad') returning id::text$q$), 'ERR:%');
select pg_temp.check('16 traveller cannot join a partner', pg_temp.as_role('authenticated', :T,
  $q$insert into public.partner_members values ('a5900000-0000-4000-8000-0000000000aa', 'c5900000-0000-4000-8000-00000000000c') returning user_id::text$q$), 'ERR:%');
select pg_temp.check('17 open units cannot go below zero', pg_temp.as_role('authenticated', :A,
  $q$update public.listing_days set units_open = -1 where listing_id = 'a5900000-0000-4000-8000-0000000001a1' returning units_open::text$q$), 'ERR:%');
select pg_temp.check('18 admin publishes partner B', pg_temp.as_role('authenticated', :ADM,
  $q$update public.partners set published = true where id = 'b5900000-0000-4000-8000-0000000000bb' returning name$q$), 'Agency B');
select pg_temp.check('19 member A sees only its own membership', pg_temp.as_role('authenticated', :A, 'select count(*)::text from public.partner_members'), '1');
select pg_temp.check('20 no seeded partners or listings outside this test', (select count(*)::text from public.partners where name not in ('Riad A', 'Agency B')), '0');

select n, test, case when passed then 'PASS' else 'FAIL' end, detail from r59 order by n;
select count(*) filter (where passed) || '/' || count(*) as summary from r59;
rollback;
