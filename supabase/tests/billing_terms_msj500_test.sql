-- MSJ-500 checks: partner billing terms (mixed model). One transaction, rolled back.
-- Run: supabase/tests/run-local.sh supabase/tests/billing_terms_msj500_test.sql
begin;
create temp table r498 (n serial, test text, passed boolean, detail text);
grant all on r498 to anon, authenticated;
create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r498 (test, passed, detail) values (test, coalesce(got, '<null>') like want, coalesce(got, '<null>'));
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
  ('e4980000-0000-4000-8000-000000000001', 'host@t498.local', 'authenticated', 'authenticated'),
  ('e4980000-0000-4000-8000-000000000002', 'out@t498.local', 'authenticated', 'authenticated');
insert into public.partners (id, name, kind, published) values ('e4980000-0000-4000-8000-0000000000a1', 'Riad T498', 'riad', true);
-- A bazaar organisation comes from its stall.
insert into public.stalls (id, name) values ('e4980000-0000-4000-8000-0000000000a2', 'Bazaar T498');
insert into public.partner_members (partner_id, user_id) values ('e4980000-0000-4000-8000-0000000000a1', 'e4980000-0000-4000-8000-000000000001');

\o /dev/null
\set admin '00000000-0000-4000-8000-0000000000aa'
\set host 'e4980000-0000-4000-8000-000000000001'
\set out 'e4980000-0000-4000-8000-000000000002'

-- 1-4. Defaults by kind, and the free pilot when nothing is set
select pg_temp.check('a riad defaults to commission', private.default_billing_model('riad'), 'commission');
select pg_temp.check('a bazaar defaults to subscription', private.default_billing_model('bazaar'), 'subscription');
select pg_temp.check('a restaurant defaults to subscription', private.default_billing_model('restaurant'), 'subscription');
select pg_temp.check('the member sees the free pilot while no terms are set',
  pg_temp.as_user(:'host', $q$select model || '/' || default_model from public.billing_terms_current where organisation_id = 'e4980000-0000-4000-8000-0000000000a1'$q$),
  'pilot_free/commission');

-- 5-9. Only admins set terms, and each model carries its own amount
select pg_temp.check('the member cannot set terms',
  pg_temp.as_user(:'host', $q$select public.admin_set_billing_terms('e4980000-0000-4000-8000-0000000000a1', 'commission', 0)::text$q$), 'ERR:%admins only%');
select pg_temp.check('a commission without a rate is refused',
  pg_temp.as_user(:'admin', $q$select public.admin_set_billing_terms('e4980000-0000-4000-8000-0000000000a1', 'commission')::text$q$), 'ERR:%billing_terms_amount_fits_model%');
select pg_temp.check('a commission with a monthly fee is refused',
  pg_temp.as_user(:'admin', $q$select public.admin_set_billing_terms('e4980000-0000-4000-8000-0000000000a1', 'commission', 800, 100)::text$q$), 'ERR:%billing_terms_amount_fits_model%');
select pg_temp.check('a rate above 50 percent is refused',
  pg_temp.as_user(:'admin', $q$select public.admin_set_billing_terms('e4980000-0000-4000-8000-0000000000a1', 'commission', 5001)::text$q$), 'ERR:%check%');
select pg_temp.check('terms cannot start in the past',
  pg_temp.as_user(:'admin', $q$select public.admin_set_billing_terms('e4980000-0000-4000-8000-0000000000a1', 'commission', 800, null, current_date - 1)::text$q$), 'ERR:%past%');

-- 10-13. Admin sets commission terms for the riad, starting today
select pg_temp.check('admin sets an 8 percent commission for the riad',
  pg_temp.as_user(:'admin', $q$select (public.admin_set_billing_terms('e4980000-0000-4000-8000-0000000000a1', 'commission', 800) is not null)::text$q$), 'true');
select pg_temp.check('the member sees the terms in force',
  pg_temp.as_user(:'host', $q$select model || '/' || commission_bps from public.billing_terms_current where organisation_id = 'e4980000-0000-4000-8000-0000000000a1'$q$), 'commission/800');
select pg_temp.check('an outsider sees no terms',
  pg_temp.as_user(:'out', $q$select count(*)::text from public.billing_terms$q$), '0');
select pg_temp.check('an outsider sees no current terms either',
  pg_temp.as_user(:'out', $q$select count(*)::text from public.billing_terms_current$q$), '0');

-- 14-17. New terms close the open period the day before
select pg_temp.check('new terms must start after the current ones',
  pg_temp.as_user(:'admin', $q$select public.admin_set_billing_terms('e4980000-0000-4000-8000-0000000000a1', 'commission', 900)::text$q$), 'ERR:%must start after%');
select pg_temp.check('admin plans 9 percent from next month',
  pg_temp.as_user(:'admin', $q$select (public.admin_set_billing_terms('e4980000-0000-4000-8000-0000000000a1', 'commission', 900, null, current_date + 30) is not null)::text$q$), 'true');
select pg_temp.check('the first period now ends the day before',
  (select (ends_on = current_date + 29)::text from public.billing_terms where organisation_id = 'e4980000-0000-4000-8000-0000000000a1' and commission_bps = 800), 'true');
select pg_temp.check('today still uses 8 percent and shows the next change',
  pg_temp.as_user(:'host', $q$select commission_bps || '/' || next_model from public.billing_terms_current where organisation_id = 'e4980000-0000-4000-8000-0000000000a1'$q$), '800/commission');

-- 18-20. Subscription for the bazaar; nobody writes the table directly; the journal keeps the change
select pg_temp.check('admin sets a monthly subscription for the bazaar',
  pg_temp.as_user(:'admin', $q$select (public.admin_set_billing_terms('e4980000-0000-4000-8000-0000000000a2', 'subscription', null, 150) is not null)::text$q$), 'true');
select pg_temp.check('nobody inserts terms directly',
  pg_temp.as_user(:'admin', $q$insert into public.billing_terms (organisation_id, model, starts_on) values ('e4980000-0000-4000-8000-0000000000a2', 'pilot_free', current_date + 5)$q$), 'ERR:%permission denied%');
select pg_temp.check('terms changes are journalled',
  (select count(*)::text from public.domain_events where event_type = 'billing.terms_set'
     and organisation_id in ('e4980000-0000-4000-8000-0000000000a1', 'e4980000-0000-4000-8000-0000000000a2')), '3');

\o
select test, case when passed then 'PASS' else 'FAIL' end as result, detail from r498 order by n;
rollback;
