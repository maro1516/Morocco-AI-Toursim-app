-- RLS isolation test: 4 users, 2 companies, 29 checks. Run with the Supabase SQL editor or execute_sql.
-- Creates test users, records results, deletes everything it created. Last run: 2026-11-08, 29/29 passed.

create temp table rls_results (n serial, test text, passed boolean, detail text);
create temp table t_ids (k text primary key, id uuid);
insert into auth.users (id, email, aud, role, raw_user_meta_data) values
 ('11111111-1111-4111-8111-111111111111','a@test.local','authenticated','authenticated','{"full_name":"Alice Employee"}'),
 ('22222222-2222-4222-8222-222222222222','b@test.local','authenticated','authenticated','{"full_name":"Bob Employee"}'),
 ('33333333-3333-4333-8333-333333333333','m@test.local','authenticated','authenticated','{"full_name":"Mona Finance"}'),
 ('44444444-4444-4444-8444-444444444444','x@test.local','authenticated','authenticated','{"full_name":"Xavier OtherCo"}');
insert into public.companies (id, name) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Acme Travel'), ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Other Co');
update public.profiles set company_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' where id in ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333');
update public.profiles set company_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' where id = '44444444-4444-4444-8444-444444444444';
insert into public.user_roles (user_id, role) values ('33333333-3333-4333-8333-333333333333','finance_manager'), ('33333333-3333-4333-8333-333333333333','travel_manager'), ('44444444-4444-4444-8444-444444444444','finance_manager');

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    insert into public.expenses (amount, category, expense_date, status, company_id) values (100,'meals','2026-11-01','approved','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') returning id into v;
  exception when others then err := sqlerrm; end;
  execute 'reset role'; if v is not null then insert into t_ids values ('expA', v); end if;
  perform set_config('request.jwt.claims', '', true);
  passed := err is null; detail := coalesce(err,'ok');
  insert into rls_results (test, passed, detail) values ('A creates an expense', passed, detail);
end $t$;

do $t$ declare s text; c uuid; begin
  select status::text, company_id into s, c from public.expenses where id = (select id from t_ids where k='expA');
  insert into rls_results (test, passed, detail) values ('Insert forced to pending and own company', s = 'pending' and c = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'status='||s||' company='||coalesce(c::text,'null'));
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  select id into v from t_ids where k='expA';
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    update public.expenses set status='approved' where id = v;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('A cannot approve own expense', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  select id into v from t_ids where k='expA';
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    update public.expenses set amount = 120 where id = v;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is null; detail := coalesce(err,'ok');
  insert into rls_results (test, passed, detail) values ('A can edit own pending expense', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  select id into v from t_ids where k='expA';
  perform set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    select count(*) into n from public.expenses where id = v;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := (err is null and n = 0); detail := coalesce(err, 'rows='||n);
  insert into rls_results (test, passed, detail) values ('B (same company) cannot see A expense', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  select id into v from t_ids where k='expA';
  perform set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    select count(*) into n from public.expenses where id = v;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := (err is null and n = 1); detail := coalesce(err, 'rows='||n);
  insert into rls_results (test, passed, detail) values ('M (A finance manager) sees A expense', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  select id into v from t_ids where k='expA';
  perform set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    select count(*) into n from public.expenses where id = v;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := (err is null and n = 0); detail := coalesce(err, 'rows='||n);
  insert into rls_results (test, passed, detail) values ('X (other company manager) cannot see A expense', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  select id into v from t_ids where k='expA';
  perform set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    update public.expenses set amount = 1 where id = v;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('M cannot change the amount', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  select id into v from t_ids where k='expA';
  perform set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    update public.expenses set status='approved' where id = v;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is null; detail := coalesce(err,'ok');
  insert into rls_results (test, passed, detail) values ('M approves A expense', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  select id into v from t_ids where k='expA';
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    update public.expenses set amount = 130 where id = v;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('A cannot edit an approved expense', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    insert into public.expenses (amount, category, expense_date) values (50,'taxi','2026-11-02') returning id into v2; update public.expenses set status='approved' where id = v2;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('M cannot approve own expense', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  select id into v from t_ids where k='expA';
  perform set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    update public.expenses set status='rejected' where id = v; get diagnostics n = row_count;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := (err is null and n = 0); detail := coalesce(err, 'rows='||n);
  insert into rls_results (test, passed, detail) values ('X manager update on A expense hits no row', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    update public.profiles set company_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' where id = '11111111-1111-4111-8111-111111111111';
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('A cannot move self to another company', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    update public.profiles set name = 'Alice E.' where id = '11111111-1111-4111-8111-111111111111';
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is null; detail := coalesce(err,'ok');
  insert into rls_results (test, passed, detail) values ('A can rename self', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    insert into public.user_roles (user_id, role) values ('11111111-1111-4111-8111-111111111111','admin');
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('A cannot grant self admin', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    insert into public.audit_logs (action, details, status) values ('login','test','success');
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is null; detail := coalesce(err,'ok');
  insert into rls_results (test, passed, detail) values ('A writes an audit entry', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    update public.audit_logs set details = 'tampered';
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('A cannot edit the audit log', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    select count(*) into n from public.audit_logs;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := (err is null and n = 0); detail := coalesce(err, 'rows='||n);
  insert into rls_results (test, passed, detail) values ('A cannot read the audit log', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    select count(*) into n from public.audit_logs;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := (err is null and n = 1); detail := coalesce(err, 'rows='||n);
  insert into rls_results (test, passed, detail) values ('M reads own company audit log', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    insert into public.bookings (type, item_name, booking_date, amount, customer_name, adult_confirmed) values ('hotel','Riad Yasmine','2026-12-01',1200,'Alice',true) returning id into v2; update public.bookings set status='confirmed' where id = v2;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('A books, cannot self-confirm', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    insert into public.bookings (type, item_name, booking_date, amount, customer_name, adult_confirmed) values ('activity','Desert tour','2026-12-02',800,'Alice',true) returning id into v2; update public.bookings set status='cancelled' where id = v2;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is null; detail := coalesce(err,'ok');
  insert into rls_results (test, passed, detail) values ('A can cancel own booking', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    insert into public.notifications (title, message) values ('hi','spam');
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('B cannot broadcast a notification', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    insert into public.virtual_cards (user_id, company_id, last_four, expiry, spend_limit) values ('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','1234','12/28',5000);
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('A cannot issue self a card', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    insert into public.virtual_cards (user_id, company_id, last_four, expiry, spend_limit) values ('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','1234','12/28',5000) returning id into v2; insert into public.virtual_cards (user_id, company_id, last_four, expiry, spend_limit) values ('44444444-4444-4444-8444-444444444444','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','9999','12/28',5000);
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('M cannot issue a card to another company user', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    insert into public.virtual_cards (user_id, company_id, last_four, expiry, spend_limit) values ('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','1234','12/28',5000);
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is null; detail := coalesce(err,'ok');
  insert into rls_results (test, passed, detail) values ('M issues A a card', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    update public.virtual_cards set status='frozen' where user_id = '11111111-1111-4111-8111-111111111111';
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is null; detail := coalesce(err,'ok');
  insert into rls_results (test, passed, detail) values ('A can freeze own card', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
  execute 'set local role authenticated';
  begin
    update public.virtual_cards set spend_limit = 99999 where user_id = '11111111-1111-4111-8111-111111111111';
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('A cannot raise own card limit', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  begin
    select count(*) into n from public.expenses;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is not null; detail := coalesce(err,'NOT BLOCKED');
  insert into rls_results (test, passed, detail) values ('Anonymous cannot read expenses', passed, detail);
end $t$;

do $t$ declare n int; v uuid; v2 uuid; err text; passed boolean; detail text;
begin
  
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  begin
    select count(*) into n from public.stalls;
  exception when others then err := sqlerrm; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  passed := err is null; detail := coalesce(err,'ok');
  insert into rls_results (test, passed, detail) values ('Anonymous can read stalls', passed, detail);
end $t$;
delete from public.audit_logs where user_id in ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444') or company_id in ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
delete from auth.users where id in ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444');
delete from public.companies where id in ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select n, test, passed, detail from rls_results order by n;
