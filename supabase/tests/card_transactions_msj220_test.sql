-- MSJ-220 checks: card transactions, matching, block until receipt, who may do what. One transaction, rolled back.
-- Run: supabase/tests/run-local.sh supabase/tests/card_transactions_msj220_test.sql
begin;
create temp table r220 (n serial, test text, passed boolean, detail text);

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
create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r220 (test, passed, detail) values (test, got like want, got);
$$;

-- Fixture: Acme with F (finance) and E (cardholder), Other with O (finance). E holds card C1, O's colleague holds C2.
insert into public.companies (id, name) values
  ('f1000000-0000-4000-8000-000000000001', 'Acme 220'), ('f1000000-0000-4000-8000-000000000002', 'Other 220');
insert into auth.users (id, email, aud, role) values
  ('f2000000-0000-4000-8000-000000000001', 'f@t220.local', 'authenticated', 'authenticated'),
  ('f2000000-0000-4000-8000-000000000002', 'e@t220.local', 'authenticated', 'authenticated'),
  ('f2000000-0000-4000-8000-000000000003', 'o@t220.local', 'authenticated', 'authenticated');
update public.profiles set company_id = 'f1000000-0000-4000-8000-000000000001' where id in ('f2000000-0000-4000-8000-000000000001','f2000000-0000-4000-8000-000000000002');
update public.profiles set company_id = 'f1000000-0000-4000-8000-000000000002' where id = 'f2000000-0000-4000-8000-000000000003';
insert into public.user_roles (user_id, role) values
  ('f2000000-0000-4000-8000-000000000001', 'finance_manager'), ('f2000000-0000-4000-8000-000000000003', 'finance_manager');
insert into public.virtual_cards (id, user_id, company_id, last_four, expiry, spend_limit) values
  ('f3000000-0000-4000-8000-000000000001', 'f2000000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000001', '4417', '12/28', 20000),
  ('f3000000-0000-4000-8000-000000000002', 'f2000000-0000-4000-8000-000000000003', 'f1000000-0000-4000-8000-000000000002', '9001', '12/28', 20000);

create temp table ids (k text primary key, id uuid);

-- 1-4: who may enter transactions; no card numbers anywhere
select pg_temp.check('The transactions table has no column that could hold a card number',
  (select count(*)::text from information_schema.columns where table_schema = 'public' and table_name = 'card_transactions'
     and column_name ~* '(^pan$|card_?num|card_?no|cvv|cvc)'), '0');
select pg_temp.check('Cardholder cannot enter a transaction',
  pg_temp.as_user('f2000000-0000-4000-8000-000000000002', $q$insert into public.card_transactions (card_id, amount, merchant, txn_date) values ('f3000000-0000-4000-8000-000000000001', 100, 'Cafe Atlas', current_date)$q$), 'ERR:%row-level security%');
select pg_temp.check('Finance of another company cannot use this card',
  pg_temp.as_user('f2000000-0000-4000-8000-000000000003', $q$insert into public.card_transactions (card_id, amount, merchant, txn_date) values ('f3000000-0000-4000-8000-000000000001', 100, 'Cafe Atlas', current_date)$q$), 'ERR:%must belong to your company%');

-- An expense first, then the transaction: matched on insert
insert into ids select 'E1', (pg_temp.as_user('f2000000-0000-4000-8000-000000000002',
  $q$insert into public.expenses (amount, category, merchant, expense_date, receipt_path) values (240, 'Meals', 'Café Atlas Marrakech', current_date - 1, 'r/e1.jpg') returning id::text$q$))::uuid;
insert into ids select 'T1', (pg_temp.as_user('f2000000-0000-4000-8000-000000000001',
  $q$insert into public.card_transactions (card_id, amount, merchant, txn_date) values ('f3000000-0000-4000-8000-000000000001', 240, 'CAFE ATLAS', current_date) returning id::text$q$))::uuid;
select pg_temp.check('Finance enters a transaction; it matches the claim (amount, ±2 days, similar merchant)',
  (select (expense_id = (select id from ids where k='E1'))::text from public.card_transactions where id = (select id from ids where k='T1')), 'true');
select pg_temp.check('The transaction takes the card''s owner and company',
  (select (user_id = 'f2000000-0000-4000-8000-000000000002' and company_id = 'f1000000-0000-4000-8000-000000000001')::text from public.card_transactions where id = (select id from ids where k='T1')), 'true');

-- 6-8: non-matches
insert into ids select 'T2', (pg_temp.as_user('f2000000-0000-4000-8000-000000000001',
  $q$insert into public.card_transactions (card_id, amount, merchant, txn_date) values ('f3000000-0000-4000-8000-000000000001', 240, 'Cafe Atlas', current_date - 10) returning id::text$q$))::uuid;
select pg_temp.check('Same amount but 9 days apart: not matched',
  (select coalesce(expense_id::text, 'none') from public.card_transactions where id = (select id from ids where k='T2')), 'none');
insert into ids select 'T3', (pg_temp.as_user('f2000000-0000-4000-8000-000000000001',
  $q$insert into public.card_transactions (card_id, amount, merchant, txn_date) values ('f3000000-0000-4000-8000-000000000001', 980, 'Riad Yasmine', current_date - 20) returning id::text$q$))::uuid;
select pg_temp.check('No claim yet for the riad: unmatched',
  (select coalesce(expense_id::text, 'none') from public.card_transactions where id = (select id from ids where k='T3')), 'none');
select pg_temp.check('Cardholder sees their own transactions',
  pg_temp.as_user('f2000000-0000-4000-8000-000000000002', $q$select count(*)::text from public.card_transactions$q$), '3');
select pg_temp.check('Finance of another company sees none of them',
  pg_temp.as_user('f2000000-0000-4000-8000-000000000003', $q$select count(*)::text from public.card_transactions where company_id = 'f1000000-0000-4000-8000-000000000001'$q$), '0');

-- 10-15: block until receipts are in
select pg_temp.check('Cardholder cannot set the block rule',
  pg_temp.as_user('f2000000-0000-4000-8000-000000000002', $q$insert into public.company_card_rules (company_id, block_after_days) values ('f1000000-0000-4000-8000-000000000001', 7)$q$), 'ERR:%row-level security%');
select pg_temp.check('Finance sets "block after 7 days"',
  pg_temp.as_user('f2000000-0000-4000-8000-000000000001', $q$insert into public.company_card_rules (company_id, block_after_days) values ('f1000000-0000-4000-8000-000000000001', 7) returning 'ok'$q$), 'ok');
select pg_temp.check('The card is frozen at once: two transactions older than 7 days have no receipt',
  (select status::text || '/' || receipt_blocked::text from public.virtual_cards where id = 'f3000000-0000-4000-8000-000000000001'), 'frozen/true');
select pg_temp.check('The cardholder is told why',
  (select count(*)::text from public.notifications where user_id = 'f2000000-0000-4000-8000-000000000002' and title = 'Card paused: receipts missing'), '1');
select pg_temp.check('Cardholder cannot unfreeze a receipt-blocked card',
  pg_temp.as_user('f2000000-0000-4000-8000-000000000002', $q$update public.virtual_cards set status = 'active' where id = 'f3000000-0000-4000-8000-000000000001'$q$), 'ERR:%stays paused until the missing receipts%');
select pg_temp.check('Finance cannot lift the block by hand either',
  pg_temp.as_user('f2000000-0000-4000-8000-000000000001', $q$update public.virtual_cards set receipt_blocked = false where id = 'f3000000-0000-4000-8000-000000000001'$q$), 'ERR:%set by the database%');

-- 16-19: receipts arrive → unblocked
insert into ids select 'E2', (pg_temp.as_user('f2000000-0000-4000-8000-000000000002',
  $q$insert into public.expenses (amount, category, merchant, expense_date, receipt_path) values (980, 'Hotel', 'Riad Yasmine Fes', current_date - 19, 'r/e2.jpg') returning id::text$q$))::uuid;
select pg_temp.check('The riad claim matches its waiting transaction',
  (select (expense_id = (select id from ids where k='E2'))::text from public.card_transactions where id = (select id from ids where k='T3')), 'true');
select pg_temp.check('Still frozen: the 10-day-old café charge has no claim yet',
  (select status::text from public.virtual_cards where id = 'f3000000-0000-4000-8000-000000000001'), 'frozen');
-- A claim without receipt for T2, then the receipt is added
insert into ids select 'E3', (pg_temp.as_user('f2000000-0000-4000-8000-000000000002',
  $q$insert into public.expenses (amount, category, merchant, expense_date) values (240, 'Meals', 'Cafe Atlas', current_date - 10) returning id::text$q$))::uuid;
select pg_temp.check('A matched claim without a receipt does not lift the block',
  (select status::text from public.virtual_cards where id = 'f3000000-0000-4000-8000-000000000001'), 'frozen');
select pg_temp.check('Adding the receipt lifts the block',
  pg_temp.as_user('f2000000-0000-4000-8000-000000000002', format($q$update public.expenses set receipt_path = 'r/e3.jpg' where id = '%s'$q$, (select id from ids where k='E3'))), 'ok');
select pg_temp.check('Card active again, block cleared',
  (select status::text || '/' || receipt_blocked::text from public.virtual_cards where id = 'f3000000-0000-4000-8000-000000000001'), 'active/false');
select pg_temp.check('The cardholder is told the card works again',
  (select count(*)::text from public.notifications where user_id = 'f2000000-0000-4000-8000-000000000002' and title = 'Card active again'), '1');

-- 22-25: manual matching rules, daily job
insert into ids select 'EF', (pg_temp.as_user('f2000000-0000-4000-8000-000000000001',
  $q$insert into public.expenses (amount, category, merchant, expense_date) values (55, 'Meals', 'Somewhere', current_date) returning id::text$q$))::uuid;
select pg_temp.check('Finance cannot match a transaction to someone else''s claim',
  pg_temp.as_user('f2000000-0000-4000-8000-000000000001', format($q$update public.card_transactions set expense_id = '%s' where id = '%s'$q$, (select id from ids where k='EF'), (select id from ids where k='T1'))), 'ERR:%cardholder''s own expense%');
select pg_temp.check('The daily job is scheduled', (select count(*)::text from cron.job where jobname = 'receipt-blocks-daily'), '1');
select pg_temp.check('The daily job runs and keeps the card active', (select (private.run_receipt_blocks() >= 1)::text || '/' ||
  (select status::text from public.virtual_cards where id = 'f3000000-0000-4000-8000-000000000001')), 'true/active');
select pg_temp.check('Employees cannot call the daily job',
  pg_temp.as_user('f2000000-0000-4000-8000-000000000002', $q$select private.run_receipt_blocks()::text$q$), 'ERR:%permission denied%');
select pg_temp.check('Removing the rule (no blocking) is allowed for finance',
  pg_temp.as_user('f2000000-0000-4000-8000-000000000001', $q$update public.company_card_rules set block_after_days = null where company_id = 'f1000000-0000-4000-8000-000000000001'$q$), 'ok');

select n, test, passed, detail from r220 order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r220;
do $$ begin if exists (select 1 from r220 where not passed) then raise exception 'MSJ-220: % failing', (select count(*) from r220 where not passed); end if; end $$;
rollback;
