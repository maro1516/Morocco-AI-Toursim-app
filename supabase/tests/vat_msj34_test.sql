-- MSJ-34 checks: VAT rules and the vat_lines view (rates, deductibility, ICE, isolation).
-- One transaction, rolled back at the end. Run with execute_sql or supabase/tests/run-local.sh.
begin;
create temp table r34 (n serial, test text, passed boolean, detail text);
grant all on r34 to authenticated;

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
  insert into r34 (test, passed, detail) values (test, coalesce(got, '<null>') like want, coalesce(got, '<null>'));
$$;

insert into auth.users (id, email, aud, role) values
  ('e3400000-0000-4000-8000-000000000001', 'a@t34.local', 'authenticated', 'authenticated'),
  ('e3400000-0000-4000-8000-000000000002', 'b@t34.local', 'authenticated', 'authenticated');

create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.add(k text, amount numeric, cur text, cat text, tax numeric, ice text) returns void language plpgsql as $$
begin
  insert into ids select k, (pg_temp.as_user('e3400000-0000-4000-8000-000000000001', format(
    'insert into public.expenses (amount, currency, category, merchant, expense_date, tax_amount, supplier_ice) values (%s, %L, %L, %L, %L, %s, %L) returning id::text',
    amount, cur, cat, 'Shop ' || k, '2026-11-10', tax, ice)))::uuid;
end $$;
select pg_temp.add('MEAL', 110, 'MAD', 'Meals', 0, null);
select pg_temp.add('OK',   120, 'MAD', 'Other', 0, '001234567000089');
select pg_temp.add('NOICE',120, 'MAD', 'Other', 0, null);
select pg_temp.add('PEND', 120, 'MAD', 'Other', 0, '001234567000089');
select pg_temp.add('USD',  50,  'USD', 'Other', 0, '001234567000089');
select pg_temp.add('RCPT', 165, 'MAD', 'Other', 15, '001234567000089');
select pg_temp.add('UNK',  240, 'MAD', 'Hotel', 0, null);
select pg_temp.add('TRAN', 300, 'MAD', 'Transport', 0, '001234567000089');

-- Approve as the system (finance approval flow is covered by the MSJ-218 suite).
set local session_replication_role = replica;
update public.expenses set status = 'approved' where id in (select id from ids where k <> 'PEND');
set local session_replication_role = origin;

create function pg_temp.line(k text, col text) returns text language plpgsql as $$
declare v text;
begin
  execute format('select (%s)::text from public.vat_lines where id = %L', col, (select id from ids where ids.k = line.k)) into v;
  return v;
end $$;
-- Read the view as the owner.
create function pg_temp.owner_line(k text, col text) returns text language sql as $$
  select pg_temp.as_user('e3400000-0000-4000-8000-000000000001',
    format('select (%s)::text from public.vat_lines where id = %L', col, (select id from ids where ids.k = owner_line.k)));
$$;

select pg_temp.check('1 rules readable by a signed-in user',
  pg_temp.as_user('e3400000-0000-4000-8000-000000000001', 'select count(*)::text from public.vat_rules'), '5');
select pg_temp.check('2 non-admin cannot change a rule',
  pg_temp.as_user('e3400000-0000-4000-8000-000000000001', $q$update public.vat_rules set deductible = true where category = 'Meals' returning category$q$), 'ok');
select pg_temp.check('2b Meals rule unchanged', (select deductible::text from public.vat_rules where category = 'Meals'), 'false');
select pg_temp.check('3 meal VAT computed at 10 %', pg_temp.owner_line('MEAL', 'vat_amount'), '10.00');
select pg_temp.check('4 meal VAT not deductible (art. 106)', pg_temp.owner_line('MEAL', 'deductible'), 'false');
select pg_temp.check('4b meal reason cites the exclusion', pg_temp.owner_line('MEAL', 'reason'), 'Excluded from deduction%106%');
select pg_temp.check('5 approved Other with ICE: 20 % VAT', pg_temp.owner_line('OK', 'vat_amount'), '20.00');
select pg_temp.check('6 approved Other with ICE: deductible', pg_temp.owner_line('OK', 'deductible'), 'true');
select pg_temp.check('7 missing ICE: not deductible', pg_temp.owner_line('NOICE', 'reason'), 'Missing supplier ICE%');
select pg_temp.check('8 pending claim: waiting', pg_temp.owner_line('PEND', 'reason'), 'Waiting for approval');
select pg_temp.check('9 foreign currency: no Moroccan VAT', pg_temp.owner_line('USD', 'vat_amount') || ' / ' || pg_temp.owner_line('USD', 'reason'), '0 / Paid in USD%');
select pg_temp.check('10 receipt VAT wins over the rate', pg_temp.owner_line('RCPT', 'vat_amount') || ' ' || pg_temp.owner_line('RCPT', 'vat_from_receipt'), '15.00 true');
select pg_temp.check('11 unknown category: flagged, 20 %, not deductible',
  pg_temp.owner_line('UNK', 'no_rule') || ' ' || pg_temp.owner_line('UNK', 'vat_rate') || ' ' || pg_temp.owner_line('UNK', 'deductible'), 'true 20% false');
select pg_temp.check('12 passenger transport not deductible even with ICE', pg_temp.owner_line('TRAN', 'deductible'), 'false');
select pg_temp.check('13 invalid ICE rejected',
  pg_temp.as_user('e3400000-0000-4000-8000-000000000001', $q$insert into public.expenses (amount, category, merchant, expense_date, supplier_ice) values (10,'Other','x','2026-11-10','12345') returning id::text$q$), 'ERR:%supplier_ice%');
select pg_temp.check('14 another user sees none of these lines',
  pg_temp.as_user('e3400000-0000-4000-8000-000000000002', 'select count(*)::text from public.vat_lines'), '0');
select pg_temp.check('15 anon cannot read the view',
  (select has_table_privilege('anon', 'public.vat_lines', 'select')::text), 'false');

select n, test, case when passed then 'PASS' else 'FAIL' end as result, detail from r34 order by n;
select count(*) filter (where passed) || '/' || count(*) as summary from r34;
rollback;
