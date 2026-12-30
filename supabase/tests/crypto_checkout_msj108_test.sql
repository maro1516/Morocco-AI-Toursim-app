-- MSJ-108 traveller checkout (migration 20261220000100): the host sets the online price of an accepted request,
-- the traveller reads it with their token, the Edge Function reads the checkout target, one open payment per request.
-- One transaction, rolled back at the end. Run with supabase/tests/run-local.sh.
begin;
create temp table r108c (n serial, test text, passed boolean, detail text);
grant all on r108c to anon, authenticated, service_role;
grant usage on sequence r108c_n_seq to anon, authenticated, service_role;
create temp table k108c (name text primary key, ref text, token text);
grant all on k108c to anon, authenticated, service_role;

create function pg_temp.try(stmt text) returns text language plpgsql as $$
declare res text;
begin execute stmt into res; return coalesce(res, 'ok'); exception when others then return 'ERR: ' || sqlerrm; end $$;
create function pg_temp.as_admin(stmt text) returns text language plpgsql as $$
declare res text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000aa', 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000aa', true);
  execute 'set local role authenticated';
  begin execute stmt into res; exception when others then res := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
  return res;
end $$;
grant execute on function pg_temp.try(text), pg_temp.as_admin(text) to anon, authenticated, service_role;

set local role anon;
insert into k108c select 'a', ref, token from public.submit_booking_request('riad', '[{"id":"r1","name":"Riad Dar","city":"Fes"}]', current_date + 10, current_date + 12, 2, null, 'Crypto Guest', 'c108@example.com', '+212600000108', 'fr');
reset role;
insert into k108c select 'host_a', (select ref from k108c where name = 'a'), pg_temp.as_admin(format('select public.issue_host_review_token(%L)', (select ref from k108c where name = 'a')));

set local role anon;
insert into r108c (test, passed, detail) select 'no price before the host accepts',
  pg_temp.try(format('select amount::text from public.host_quote_booking(%L, 100)', (select token from k108c where name = 'host_a'))) like 'ERR%only an accepted request%', '';
insert into r108c (test, passed, detail) select 'a wrong host token is refused',
  pg_temp.try(format('select amount::text from public.host_quote_booking(%L, 100, %L)', repeat('0', 64), 'EUR')) like 'ERR%invalid or expired link%', '';
reset role;
select public.host_respond_booking((select token from k108c where name = 'host_a'), 'approve', 'Welcome', null, null);

set local role anon;
insert into r108c (test, passed, detail) select 'a price needs EUR or USD',
  pg_temp.try(format('select amount::text from public.host_quote_booking(%L, 100, %L)', (select token from k108c where name = 'host_a'), 'MAD')) like 'ERR%EUR or USD%', '';
insert into r108c (test, passed, detail) select 'a price with 3 decimals is refused',
  pg_temp.try(format('select amount::text from public.host_quote_booking(%L, 10.555, %L)', (select token from k108c where name = 'host_a'), 'EUR')) like 'ERR%2 decimals%', '';
insert into r108c (test, passed, detail) select 'host sets the price with the host link',
  pg_temp.try(format('select amount || %L || currency || %L || locked from public.host_quote_booking(%L, 180.50, %L)', ' ', ' ', (select token from k108c where name = 'host_a'), 'EUR')) = '180.50 EUR false', '';
insert into r108c (test, passed, detail) select 'host reads the price back without changing it',
  pg_temp.try(format('select amount || %L || currency from public.host_quote_booking(%L)', ' ', (select token from k108c where name = 'host_a'))) = '180.50 EUR', '';
insert into r108c (test, passed, detail) select 'traveller reads the price with their token', count(*) = 1 and bool_and(amount = 180.50 and currency = 'EUR'), count(*)::text
  from public.crypto_quotes_by_tokens(array[(select token from k108c where name = 'a')]);
insert into r108c (test, passed, detail) select 'a wrong token reads no price', count(*) = 0, count(*)::text from public.crypto_quotes_by_tokens(array[repeat('f', 64)]);
insert into r108c (test, passed, detail) select 'anon cannot read the checkout target',
  pg_temp.try(format('select ref from public.crypto_checkout_target(%L)', (select token from k108c where name = 'a'))) like 'ERR%permission denied%', '';
reset role;

insert into r108c (test, passed, detail) select 'admin can set the price by reference',
  pg_temp.as_admin(format('select amount::text from public.host_quote_booking(null, 200, %L, false, %L)', 'USD', (select ref from k108c where name = 'a'))) = '200.00', '';

set local role service_role;
insert into r108c (test, passed, detail) select 'checkout target: price, no open payment, not paid', count(*) = 1
  and bool_and(amount = 200 and currency = 'USD' and open_payment_id is null and not paid and status = 'approved'), count(*)::text
  from public.crypto_checkout_target((select token from k108c where name = 'a'));
insert into r108c (test, passed, detail) select 'checkout target: a malformed token reads nothing', count(*) = 0, count(*)::text from public.crypto_checkout_target('nope');
insert into public.payments (booking_request_id, provider, amount, currency, callback_token_hash, payment_url, status)
  select g.id, 'coingate', 200, 'USD', repeat('c', 64), 'https://pay.example/inv/c1', 'new'
    from public.guest_booking_requests g where g.ref = (select ref from k108c where name = 'a');
insert into r108c (test, passed, detail) select 'a second open payment for the same request is refused',
  pg_temp.try(format($q$insert into public.payments (booking_request_id, provider, amount, currency, callback_token_hash) select id, 'coingate', 200, 'USD', %L from public.guest_booking_requests where ref = %L returning 'inserted'$q$, repeat('d', 64), (select ref from k108c where name = 'a'))) like 'ERR%payments_one_open_per_request%', '';
insert into r108c (test, passed, detail) select 'checkout target returns the open payment page', count(*) = 1 and bool_and(open_payment_url = 'https://pay.example/inv/c1'), count(*)::text
  from public.crypto_checkout_target((select token from k108c where name = 'a'));
reset role;

set local role anon;
insert into r108c (test, passed, detail) select 'the price is locked while a payment is open',
  pg_temp.try(format('select amount::text from public.host_quote_booking(%L, 50, %L)', (select token from k108c where name = 'host_a'), 'EUR')) like 'ERR%payment is open or done%', '';
reset role;

set local role service_role;
update public.payments set status = 'expired' where booking_request_id = (select id from public.guest_booking_requests where ref = (select ref from k108c where name = 'a'));
reset role;
set local role anon;
insert into r108c (test, passed, detail) select 'after the payment expires the host can change the price',
  pg_temp.try(format('select amount::text from public.host_quote_booking(%L, 150, %L)', (select token from k108c where name = 'host_a'), 'EUR')) = '150.00', '';
insert into r108c (test, passed, detail) select 'host can clear the price',
  pg_temp.try(format('select coalesce(amount::text, %L) from public.host_quote_booking(%L, null, null, true)', 'cleared', (select token from k108c where name = 'host_a'))) = 'cleared', '';
reset role;
insert into r108c (test, passed, detail) select 'amount and currency are set together',
  pg_temp.try($q$update public.guest_booking_requests set crypto_amount = 10 where crypto_currency is null and ref like 'MAT-%' returning 'updated'$q$) like 'ERR%crypto_quote_pair%', '';

select n, test, passed, detail from r108c order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r108c;
do $$ begin if exists (select 1 from r108c where not passed) then raise exception 'MSJ-108 checkout: % failing', (select count(*) from r108c where not passed); end if; end $$;
rollback;
