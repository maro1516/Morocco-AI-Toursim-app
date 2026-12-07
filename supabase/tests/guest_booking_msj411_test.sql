-- MSJ-411 checks: anonymous booking requests through RPCs only, token-hash lookup, validation, rate limit.
-- One transaction, rolled back at the end. Run with supabase/tests/run-local.sh.
begin;
create temp table r411 (n serial, test text, passed boolean, detail text);
grant all on r411 to anon, authenticated;
grant usage on sequence r411_n_seq to anon, authenticated;
create temp table t411 (ref text, token text);
grant all on t411 to anon, authenticated;

set local role anon;
insert into t411 select * from public.submit_booking_request('riad', '[{"id":"riad-01","name":"Riad El Fenn","city":"Marrakech"}]',
  current_date + 10, current_date + 12, 2, ' late arrival ', '  Amina Test ', 'Amina@Example.com', '+212 600 000 000', 'fr');
insert into r411 (test, passed, detail) select 'anon can send a request', count(*) = 1 and bool_and(ref ~ '^MAT-[0-9A-F]{8}$') and bool_and(length(token) = 64), count(*)::text from t411;
insert into r411 (test, passed, detail)
select 'anon reads it back by token, without contact details', count(*) = 1 and bool_and(status = 'requested'), count(*)::text
from public.booking_requests_by_tokens(array[(select token from t411)]);
insert into r411 (test, passed, detail)
select 'a wrong token reads nothing', count(*) = 0, count(*)::text from public.booking_requests_by_tokens(array['nope']);
do $$ begin
  perform 1 from public.guest_booking_requests;
  insert into r411 (test, passed, detail) values ('anon cannot read the table', false, 'select allowed');
exception when insufficient_privilege then
  insert into r411 (test, passed, detail) values ('anon cannot read the table', true, 'denied');
end $$;
do $$ begin
  perform public.submit_booking_request('trip', '[{"id":"x","name":"X"}]', current_date - 1, null, 2, null, 'Old Date', 'o@example.com', '+212600000001', 'en');
  insert into r411 (test, passed, detail) values ('past start date refused', false, 'accepted');
exception when others then
  insert into r411 (test, passed, detail) values ('past start date refused', true, sqlerrm);
end $$;
do $$ begin
  perform public.submit_booking_request('trip', '[{"id":"x","name":"X"}]', current_date + 1, null, 2, null, 'Bad Mail', 'not-an-email', '+212600000001', 'en');
  insert into r411 (test, passed, detail) values ('invalid email refused', false, 'accepted');
exception when others then
  insert into r411 (test, passed, detail) values ('invalid email refused', true, sqlerrm);
end $$;
do $$ begin
  perform public.submit_booking_request('trip', '[]', current_date + 1, null, 2, null, 'No Items', 'n@example.com', '+212600000001', 'en');
  insert into r411 (test, passed, detail) values ('empty item list refused', false, 'accepted');
exception when others then
  insert into r411 (test, passed, detail) values ('empty item list refused', true, sqlerrm);
end $$;
do $$ declare i int; begin
  for i in 1..4 loop perform public.submit_booking_request('trip', '[{"id":"x","name":"X"}]', current_date + 1, null, 2, null, 'Amina Test', 'amina@example.com', '+212600000000', 'en'); end loop;
  perform public.submit_booking_request('trip', '[{"id":"x","name":"X"}]', current_date + 1, null, 2, null, 'Amina Test', 'AMINA@example.com', '+212600000000', 'en');
  insert into r411 (test, passed, detail) values ('sixth request in an hour refused', false, 'accepted');
exception when others then
  insert into r411 (test, passed, detail) values ('sixth request in an hour refused', true, sqlerrm);
end $$;
reset role;

insert into r411 (test, passed, detail)
select 'only the token hash is stored, email lower-cased, text trimmed',
  g.token_hash <> t.token and g.token_hash = encode(sha256(convert_to(t.token, 'UTF8')), 'hex') and g.email = 'amina@example.com'
  and g.full_name = 'Amina Test' and g.notes = 'late arrival', g.email
from public.guest_booking_requests g join t411 t on t.ref = g.ref;

update public.guest_booking_requests set status = 'approved', email = 'evil@example.com', ref = 'MAT-HACKED' where ref = (select ref from t411);
insert into r411 (test, passed, detail)
select 'contact details and reference cannot be changed', count(*) = 1 and bool_and(email = 'amina@example.com' and status = 'approved'), count(*)::text
from public.guest_booking_requests where ref = (select ref from t411);

insert into auth.users (id, email, aud, role) values ('e4110000-0000-4000-8000-000000000001', 'u@t411.local', 'authenticated', 'authenticated');
set local role authenticated;
set local request.jwt.claim.sub = 'e4110000-0000-4000-8000-000000000001';
insert into r411 (test, passed, detail) select 'a signed-in traveller sees no requests in the table', count(*) = 0, count(*)::text from public.guest_booking_requests;
reset role;

select n, test, passed, detail from r411 order by n;
select case when bool_and(passed) then 'ALL PASSED (' || count(*) || ')' else 'FAILED: ' || string_agg(test, '; ') filter (where not passed) end as summary from r411;
rollback;
