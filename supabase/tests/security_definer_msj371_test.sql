-- MSJ-371 follow-up (migration 055): SECURITY DEFINER functions exposed through the API.
-- Run: supabase/tests/run-local.sh supabase/tests/security_definer_msj371_test.sql
begin;
create temp table r371 (n serial, test text, passed boolean, detail text);
create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r371 (test, passed, detail) values (test, coalesce(got, '<null>') like want, coalesce(got, '<null>'));
$$;
create function pg_temp.as_user(who text, stmt text) returns text language plpgsql as $$
declare err text; res text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    if stmt ~* '^\s*select|returning' then execute stmt into res; else execute stmt; end if;
  exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return coalesce(err, res, 'ok');
end $$;
create function pg_temp.as_anon(stmt text) returns text language plpgsql as $$
declare err text; res text;
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  execute 'set local role anon';
  begin
    if stmt ~* '^\s*select|returning' then execute stmt into res; else execute stmt; end if;
  exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return coalesce(err, res, 'ok');
end $$;

-- Grants: only the guest functions stay callable by anon (submit_lead: migration 033, public lead form;
-- payments_by_tokens: migration 056, token holders only; crypto_quotes_by_tokens and host_quote_booking:
-- migration 20261220000100, token holders only).
select pg_temp.check('anon can execute only the token/guest SECURITY DEFINER functions',
  (select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')),
  'booking_requests_by_tokens,crypto_quotes_by_tokens,host_booking_request,host_quote_booking,host_respond_booking,payments_by_tokens,rate_booking,submit_booking_request,submit_lead,traveler_respond_booking');
select pg_temp.check('anon cannot call admin_pending_booking_requests',
  pg_temp.as_anon($q$select count(*)::text from public.admin_pending_booking_requests()$q$), 'ERR:%permission denied%');
select pg_temp.check('anon cannot call issue_host_review_token',
  pg_temp.as_anon($q$select public.issue_host_review_token('MAT-X')$q$), 'ERR:%permission denied%');
select pg_temp.check('A signed-in non-admin is still refused by the function itself',
  pg_temp.as_user('00000000-0000-4000-8000-0000000000bb', $q$select count(*)::text from public.admin_pending_booking_requests()$q$), 'ERR:%admins only%');
select pg_temp.check('Signed-in users keep EXECUTE on every SECURITY DEFINER RPC the screens call',
  (select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and p.proname not in ('rls_auto_enable', 'due_report_schedules', 'record_payment_event', 'crypto_checkout_target')
      and not has_function_privilege('authenticated', p.oid, 'execute')), '0');
select pg_temp.check('Guest booking is still open to anon',
  pg_temp.as_anon($q$select ref from public.submit_booking_request('trip', '[{"id":"x"}]', current_date + 3, null, 2, null, 'Sara Guest', 'sara371@example.com', '+212600000000')$q$), 'MAT-%');

-- Default privileges: a function created later in public is not callable by anon, but is by authenticated.
create function public.t371_new_fn() returns int language sql as $$ select 1 $$;
create function private.t371_new_helper() returns int language sql as $$ select 1 $$;
select pg_temp.check('New public function: anon has no EXECUTE by default', has_function_privilege('anon', 'public.t371_new_fn()', 'execute')::text, 'false');
select pg_temp.check('New public function: authenticated has EXECUTE by default', has_function_privilege('authenticated', 'public.t371_new_fn()', 'execute')::text, 'true');
select pg_temp.check('New private helper: still callable by every role (RLS helpers)', has_function_privilege('anon', 'private.t371_new_helper()', 'execute')::text, 'true');

-- Payload cap on the anonymous request.
select pg_temp.check('An oversized items payload is refused',
  pg_temp.as_anon(format($q$select ref from public.submit_booking_request('trip', '[{"id":"%s"}]', current_date + 3, null, 2, null, 'Big Payload', 'big371@example.com', '+212600000000')$q$, repeat('x', 17000))),
  'ERR:%too many or too large items%');
insert into public.guest_booking_requests (ref, token_hash, kind, items, start_date, guests, full_name, email, phone)
  select 'MAT-F' || g, md5(g::text), 'trip', '[{"id":"x"}]', current_date + 3, 1, 'Flood Test', 'f' || g || '@example.com', '+212600000000'
    from generate_series(1, 300) g;
select pg_temp.check('The global hourly cap stops address rotation',
  pg_temp.as_anon($q$select ref from public.submit_booking_request('trip', '[{"id":"x"}]', current_date + 3, null, 2, null, 'New Person', 'new371@example.com', '+212600000000')$q$),
  'ERR:%too many requests right now%');

-- Duplicate invoices: a colleague's invoice still warns, but its details stay hidden.
insert into public.companies (id, name) values ('c7100000-0000-4000-8000-000000000001', 'Acme 371');
insert into auth.users (id, email, aud, role) values
  ('c7110000-0000-4000-8000-000000000001', 'a@t371.local', 'authenticated', 'authenticated'),
  ('c7110000-0000-4000-8000-000000000002', 'b@t371.local', 'authenticated', 'authenticated');
update public.profiles set company_id = 'c7100000-0000-4000-8000-000000000001'
 where id in ('c7110000-0000-4000-8000-000000000001', 'c7110000-0000-4000-8000-000000000002');
select pg_temp.as_user('c7110000-0000-4000-8000-000000000001',
  $q$insert into public.supplier_invoices (supplier, invoice_number, amount, invoice_date) values ('Riad Secret SARL', 'S-77', 777, '2026-11-20') returning 'ok'$q$);
select pg_temp.check('Colleague: the duplicate warning still fires',
  pg_temp.as_user('c7110000-0000-4000-8000-000000000002', $q$select reason from public.find_duplicate_invoices('RIAD SECRET', 1, '2026-01-01', 's-77')$q$), 'same_number');
select pg_temp.check('Colleague: the real amount, supplier and status are not revealed',
  pg_temp.as_user('c7110000-0000-4000-8000-000000000002', $q$select supplier || '|' || amount || '|' || coalesce(status, 'hidden') from public.find_duplicate_invoices('RIAD SECRET', 1, '2026-01-01', 's-77')$q$), 'RIAD SECRET|1|hidden');
select pg_temp.check('Submitter: sees the details of their own invoice',
  pg_temp.as_user('c7110000-0000-4000-8000-000000000001', $q$select supplier || '|' || amount || '|' || status from public.find_duplicate_invoices('RIAD SECRET', 1, '2026-01-01', 's-77')$q$), 'Riad Secret SARL|777.00|pending');

select n, test, passed, detail from r371 order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r371;
do $$ begin if exists (select 1 from r371 where not passed) then raise exception 'MSJ-371: % failing', (select count(*) from r371 where not passed); end if; end $$;
rollback;
