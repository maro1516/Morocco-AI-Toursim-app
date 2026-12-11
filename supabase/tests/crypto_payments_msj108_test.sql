-- MSJ-108 crypto adapter checks (migration 056): payments readable by admins only, writes through the
-- service role, idempotent events, status only moves forward, travellers read their own by token.
-- One transaction, rolled back at the end. Run with supabase/tests/run-local.sh.
begin;
create temp table r108 (n serial, test text, passed boolean, detail text);
grant all on r108 to anon, authenticated, service_role;
grant usage on sequence r108_n_seq to anon, authenticated, service_role;
create temp table t108 (ref text, token text, payment_id uuid);
grant all on t108 to anon, authenticated, service_role;

-- A request sent by a guest.
set local role anon;
insert into t108 (ref, token) select * from public.submit_booking_request('riad', '[{"id":"riad-01","name":"Riad Test","city":"Fes"}]',
  current_date + 10, current_date + 12, 2, null, 'Pay Test', 'pay@example.com', '+212 600 000 108', 'fr');
reset role;

-- The Edge Function (service role) creates the payment.
set local role service_role;
with ins as (
  insert into public.payments (booking_request_id, provider, amount, currency, callback_token_hash, payment_url)
  select g.id, 'coingate', 120.00, 'EUR', repeat('a', 64), 'https://pay.example/inv/1'
    from public.guest_booking_requests g where g.ref = (select ref from t108)
  returning id)
update t108 set payment_id = (select id from ins);
reset role;
insert into r108 (test, passed, detail) select 'service role can create a payment', payment_id is not null, coalesce(payment_id::text, 'null') from t108;

-- Anonymous and signed-in non-admins cannot read or write the tables.
set local role anon;
do $$ begin
  perform 1 from public.payments;
  insert into r108 (test, passed, detail) values ('anon cannot read payments', false, 'select allowed');
exception when insufficient_privilege then
  insert into r108 (test, passed, detail) values ('anon cannot read payments', true, 'denied');
end $$;
do $$ begin
  perform public.record_payment_event((select payment_id from t108), 'coingate', 'o-1', 'paid', '{}');
  insert into r108 (test, passed, detail) values ('anon cannot record a payment event', false, 'allowed');
exception when insufficient_privilege then
  insert into r108 (test, passed, detail) values ('anon cannot record a payment event', true, 'denied');
end $$;
insert into r108 (test, passed, detail)
select 'traveller reads the payment by request token, with the payment page', count(*) = 1
  and bool_and(status = 'created' and amount = 120.00 and currency = 'EUR' and payment_url = 'https://pay.example/inv/1'), count(*)::text
from public.payments_by_tokens(array[(select token from t108)]);
insert into r108 (test, passed, detail)
select 'a wrong token reads no payment', count(*) = 0, count(*)::text from public.payments_by_tokens(array['nope']);
reset role;

insert into auth.users (id, email, aud, role) values ('e1080000-0000-4000-8000-000000000001', 'u@t108.local', 'authenticated', 'authenticated');
set local role authenticated;
set local request.jwt.claim.sub = 'e1080000-0000-4000-8000-000000000001';
insert into r108 (test, passed, detail) select 'a signed-in non-admin sees no payments', count(*) = 0, count(*)::text from public.payments;
do $$ begin
  insert into public.payments (booking_request_id, provider, amount, currency, callback_token_hash)
  select id, 'coingate', 1, 'EUR', repeat('b', 64) from public.guest_booking_requests limit 1;
  insert into r108 (test, passed, detail) values ('a signed-in user cannot insert a payment', false, 'allowed');
exception when insufficient_privilege then
  insert into r108 (test, passed, detail) values ('a signed-in user cannot insert a payment', true, 'denied');
end $$;
reset role;

-- Webhook events (service role).
set local role service_role;
insert into r108 (test, passed, detail)
select 'first pending event recorded', public.record_payment_event((select payment_id from t108), 'coingate', 'o-1', 'pending', '{"id":1}') = 'recorded', 'pending';
insert into r108 (test, passed, detail)
select 'same event again is a duplicate', public.record_payment_event((select payment_id from t108), 'coingate', 'o-1', 'pending', '{"id":1}') = 'duplicate', 'pending again';
insert into r108 (test, passed, detail)
select 'paid event recorded with amounts', public.record_payment_event((select payment_id from t108), 'coingate', 'o-1', 'paid', '{"id":1}', 0.0021, 'BTC', 118.8, 'EUR') = 'recorded', 'paid';
insert into r108 (test, passed, detail)
select 'a late pending after paid does not move it back', public.record_payment_event((select payment_id from t108), 'coingate', 'o-1', 'confirming', '{"id":1}') = 'ignored', 'confirming';
do $$ begin
  perform public.record_payment_event((select payment_id from t108), 'coingate', 'o-OTHER', 'refunded', '{}');
  insert into r108 (test, passed, detail) values ('an event for another provider order is refused', false, 'accepted');
exception when others then
  insert into r108 (test, passed, detail) values ('an event for another provider order is refused', true, sqlerrm);
end $$;
do $$ begin
  perform public.record_payment_event((select payment_id from t108), 'coingate', 'o-1', 'bogus', '{}');
  insert into r108 (test, passed, detail) values ('an unknown status is refused', false, 'accepted');
exception when others then
  insert into r108 (test, passed, detail) values ('an unknown status is refused', true, sqlerrm);
end $$;
-- A direct update cannot rewrite the amount or move the status back either.
update public.payments set amount = 1, status = 'pending', currency = 'USD' where id = (select payment_id from t108);
reset role;

insert into r108 (test, passed, detail)
select 'payment is paid, amount frozen, paid_at set, order id kept', count(*) = 1
  and bool_and(status = 'paid' and amount = 120.00 and currency = 'EUR' and paid_at is not null and provider_order_id = 'o-1'
               and receive_currency = 'EUR' and pay_currency = 'BTC'), string_agg(status || ' ' || amount || ' ' || currency, ',')
from public.payments where id = (select payment_id from t108);
insert into r108 (test, passed, detail)
select 'three distinct events stored', count(*) = 3, count(*)::text from public.payment_events where payment_id = (select payment_id from t108);

set local role anon;
insert into r108 (test, passed, detail)
select 'once paid, the payment page is no longer returned', count(*) = 1 and bool_and(status = 'paid' and payment_url is null), count(*)::text
from public.payments_by_tokens(array[(select token from t108)]);
reset role;

select n, test, passed, detail from r108 order by n;
select case when bool_and(passed) then 'ALL PASSED (' || count(*) || ')' else 'FAILED: ' || string_agg(test, '; ') filter (where not passed) end as summary from r108;
rollback;
