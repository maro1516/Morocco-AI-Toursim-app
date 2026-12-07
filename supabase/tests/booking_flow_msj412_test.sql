-- MSJ-412 checks: host link, host answers, traveller confirmation, cancel, post-trip rating, admin-only actions.
-- One transaction, rolled back at the end. Run with supabase/tests/run-local.sh.
begin;
create temp table r412 (n serial, test text, passed boolean, detail text);
grant all on r412 to anon, authenticated;
grant usage on sequence r412_n_seq to anon, authenticated;
create temp table k412 (name text primary key, ref text, token text);
grant all on k412 to anon, authenticated;

create function pg_temp.try(stmt text) returns text language plpgsql as $$
begin execute stmt; return 'ok'; exception when others then return 'ERR: ' || sqlerrm; end $$;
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

-- Since migration 055, new functions are not executable by PUBLIC: the helpers are granted explicitly.
grant execute on function pg_temp.try(text), pg_temp.as_admin(text) to anon, authenticated;

-- Three requests from anonymous travellers.
set local role anon;
insert into k412 select 'a', ref, token from public.submit_booking_request('riad', '[{"id":"r1","name":"Riad Dar","city":"Fes"}]', current_date + 10, current_date + 12, 2, null, 'Amina Test', 'a412@example.com', '+212600000001', 'fr');
insert into k412 select 'b', ref, token from public.submit_booking_request('experience', '[{"id":"e1","name":"Cooking class","city":"Marrakech"}]', current_date + 5, null, 3, null, 'Badr Test', 'b412@example.com', '+212600000002', 'en');
insert into k412 select 'c', ref, token from public.submit_booking_request('trip', '[{"id":"t1","name":"Desert","city":"Merzouga"}]', current_date + 20, current_date + 23, 2, null, 'Chama Test', 'c412@example.com', '+212600000003', 'ar');
insert into r412 (test, passed, detail) select 'anon cannot issue a host link', pg_temp.try(format('select public.issue_host_review_token(%L)', (select ref from k412 where name = 'a'))) like 'ERR%', '';
insert into r412 (test, passed, detail) select 'anon cannot list pending requests', pg_temp.try('select public.admin_pending_booking_requests()') like 'ERR%', '';
insert into r412 (test, passed, detail) select 'traveller cannot confirm before the host answers', pg_temp.try(format('select public.traveler_respond_booking(%L, %L)', (select token from k412 where name = 'a'), 'confirm')) like 'ERR%', '';
reset role;

-- Admin issues host links.
insert into k412 select 'host_a', (select ref from k412 where name = 'a'), pg_temp.as_admin(format('select public.issue_host_review_token(%L)', (select ref from k412 where name = 'a')));
insert into k412 select 'host_b', (select ref from k412 where name = 'b'), pg_temp.as_admin(format('select public.issue_host_review_token(%L)', (select ref from k412 where name = 'b')));
insert into r412 (test, passed, detail) select 'admin issues a 64-char host token', bool_and(length(token) = 64), string_agg(left(token, 10), ',') from k412 where name like 'host_%';
insert into r412 (test, passed, detail) select 'admin lists 3 pending requests', pg_temp.as_admin('select count(*)::text from public.admin_pending_booking_requests()') = '3', pg_temp.as_admin('select count(*)::text from public.admin_pending_booking_requests()');

set local role anon;
insert into r412 (test, passed, detail)
select 'host link shows the trip and first name, no e-mail', count(*) = 1 and bool_and(first_name = 'Amina'), count(*)::text
from public.host_booking_request((select token from k412 where name = 'host_a'));
insert into r412 (test, passed, detail) select 'traveller token is not a host token', count(*) = 0, count(*)::text from public.host_booking_request((select token from k412 where name = 'a'));
insert into r412 (test, passed, detail) select 'propose without a reason refused', pg_temp.try(format('select public.host_respond_booking(%L, %L, null, null, null, %L::date)', (select token from k412 where name = 'host_b'), 'propose', current_date + 7)) like 'ERR%', '';
insert into r412 (test, passed, detail) select 'propose a past date refused', pg_temp.try(format('select public.host_respond_booking(%L, %L, %L, null, null, %L::date)', (select token from k412 where name = 'host_b'), 'propose', 'full', current_date - 1)) like 'ERR%', '';
insert into r412 (test, passed, detail) select 'host approves A', public.host_respond_booking((select token from k412 where name = 'host_a'), 'approve', 'Welcome!', 'Bab Boujloud gate', '+212 611 111 111') = 'approved', '';
insert into r412 (test, passed, detail) select 'host proposes new dates for B', public.host_respond_booking((select token from k412 where name = 'host_b'), 'propose', 'Fully booked that day', null, null, current_date + 7, null) = 'time_proposed', '';
insert into r412 (test, passed, detail) select 'host cannot answer twice', pg_temp.try(format('select public.host_respond_booking(%L, %L)', (select token from k412 where name = 'host_a'), 'approve')) like 'ERR%already approved%', '';
insert into r412 (test, passed, detail)
select 'traveller sees approval, WhatsApp, but no meeting point before confirming', bool_and(status = 'approved' and host_whatsapp is not null and meeting_point is null), count(*)::text
from public.booking_requests_by_tokens(array[(select token from k412 where name = 'a')]);
insert into r412 (test, passed, detail) select 'traveller confirms A', public.traveler_respond_booking((select token from k412 where name = 'a'), 'confirm') = 'confirmed', '';
insert into r412 (test, passed, detail)
select 'Trip Pass data after confirming', bool_and(meeting_point = 'Bab Boujloud gate' and confirmed_at is not null), count(*)::text
from public.booking_requests_by_tokens(array[(select token from k412 where name = 'a')]);
insert into r412 (test, passed, detail) select 'traveller accepts the new time for B', public.traveler_respond_booking((select token from k412 where name = 'b'), 'accept_time') = 'confirmed', '';
insert into r412 (test, passed, detail)
select 'accepted time becomes the trip date', bool_and(start_date = current_date + 7), string_agg(start_date::text, ',')
from public.booking_requests_by_tokens(array[(select token from k412 where name = 'b')]);
insert into r412 (test, passed, detail) select 'traveller cancels C', public.traveler_respond_booking((select token from k412 where name = 'c'), 'cancel') = 'cancelled', '';
insert into r412 (test, passed, detail) select 'cancelled request cannot be confirmed', pg_temp.try(format('select public.traveler_respond_booking(%L, %L)', (select token from k412 where name = 'c'), 'confirm')) like 'ERR%', '';
insert into r412 (test, passed, detail) select 'rating before the trip refused', pg_temp.try(format('select public.rate_booking(%L, 5)', (select token from k412 where name = 'a'))) like 'ERR%after the trip%', '';
reset role;

-- Move trip A into the past (as the owner) to test the post-trip rating.
update public.guest_booking_requests set start_date = current_date - 5, end_date = current_date - 2 where ref = (select ref from k412 where name = 'a');
set local role anon;
insert into r412 (test, passed, detail) select 'rating out of range refused', pg_temp.try(format('select public.rate_booking(%L, 9)', (select token from k412 where name = 'a'))) like 'ERR%', '';
insert into r412 (test, passed, detail) select 'traveller rates after the trip', pg_temp.try(format('select public.rate_booking(%L, 5, %L)', (select token from k412 where name = 'a'), 'Lovely')) = 'ok', '';
insert into r412 (test, passed, detail) select 'rating only once', pg_temp.try(format('select public.rate_booking(%L, 4)', (select token from k412 where name = 'a'))) like 'ERR%already%', '';
insert into r412 (test, passed, detail) select 'rated flag returned', bool_and(rated), '' from public.booking_requests_by_tokens(array[(select token from k412 where name = 'a')]);
reset role;
insert into r412 (test, passed, detail) select 'admin answers from the console by reference', pg_temp.as_admin(format('select public.host_respond_booking(null, %L, %L, null, null, null, null, %L)', 'decline', 'closed', (select ref from k412 where name = 'c'))) like 'ERR%already cancelled%', '';

select n, test, passed, detail from r412 order by n;
select case when bool_and(passed) then 'ALL PASSED (' || count(*) || ')' else 'FAILED: ' || string_agg(test, '; ') filter (where not passed) end as summary from r412;
rollback;
