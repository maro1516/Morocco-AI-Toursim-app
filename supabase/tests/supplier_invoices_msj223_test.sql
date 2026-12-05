-- MSJ-223 checks: supplier invoices (private storage, RLS per company, routing, no self-approval) and duplicates.
-- Run: supabase/tests/run-local.sh supabase/tests/supplier_invoices_msj223_test.sql
begin;
create temp table r223 (n serial, test text, passed boolean, detail text);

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
  insert into r223 (test, passed, detail) values (test, got like want, got);
$$;

-- Acme: F finance, M manager of T, T travel coordinator (submits), N no manager. Other: O finance.
insert into public.companies (id, name) values ('c3000000-0000-4000-8000-000000000001', 'Acme 223'), ('c3000000-0000-4000-8000-000000000002', 'Other 223');
insert into auth.users (id, email, aud, role) values
  ('c3100000-0000-4000-8000-000000000001', 'f@t223.local', 'authenticated', 'authenticated'),
  ('c3100000-0000-4000-8000-000000000002', 'm@t223.local', 'authenticated', 'authenticated'),
  ('c3100000-0000-4000-8000-000000000003', 't@t223.local', 'authenticated', 'authenticated'),
  ('c3100000-0000-4000-8000-000000000004', 'n@t223.local', 'authenticated', 'authenticated'),
  ('c3100000-0000-4000-8000-000000000005', 'o@t223.local', 'authenticated', 'authenticated');
update public.profiles set company_id = 'c3000000-0000-4000-8000-000000000001' where id in
  ('c3100000-0000-4000-8000-000000000001','c3100000-0000-4000-8000-000000000002','c3100000-0000-4000-8000-000000000003','c3100000-0000-4000-8000-000000000004');
update public.profiles set company_id = 'c3000000-0000-4000-8000-000000000002' where id = 'c3100000-0000-4000-8000-000000000005';
update public.profiles set manager_id = 'c3100000-0000-4000-8000-000000000002' where id = 'c3100000-0000-4000-8000-000000000003';
insert into public.user_roles (user_id, role) values ('c3100000-0000-4000-8000-000000000001', 'finance_manager'), ('c3100000-0000-4000-8000-000000000005', 'finance_manager');
create temp table ids (k text primary key, id uuid);

select pg_temp.check('The invoices bucket is private', (select public::text from storage.buckets where id = 'invoices'), 'false');
-- Storage: own company folder only
select pg_temp.check('Upload into your company folder is allowed',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000003', $q$insert into storage.objects (bucket_id, name, owner) values ('invoices', 'c3000000-0000-4000-8000-000000000001/inv-1.pdf', 'c3100000-0000-4000-8000-000000000003') returning 'ok'$q$), 'ok');
select pg_temp.check('Upload into another company folder is refused',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000003', $q$insert into storage.objects (bucket_id, name, owner) values ('invoices', 'c3000000-0000-4000-8000-000000000002/x.pdf', 'c3100000-0000-4000-8000-000000000003')$q$), 'ERR:%row-level security%');
select pg_temp.check('The other company''s finance cannot read the file',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000005', $q$select count(*)::text from storage.objects where bucket_id = 'invoices'$q$), '0');
select pg_temp.check('A colleague without a role cannot read the file',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000004', $q$select count(*)::text from storage.objects where bucket_id = 'invoices'$q$), '0');
select pg_temp.check('Finance of the company can read the file',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000001', $q$select count(*)::text from storage.objects where bucket_id = 'invoices'$q$), '1');

-- Routing
insert into ids select 'I1', (pg_temp.as_user('c3100000-0000-4000-8000-000000000003',
  $q$insert into public.supplier_invoices (supplier, invoice_number, amount, tax_amount, invoice_date, due_date, file_path, file_hash)
     values ('Riad Yasmine SARL', 'F-2026-118', 300, 50, '2026-11-20', '2026-12-20', 'c3000000-0000-4000-8000-000000000001/inv-1.pdf', repeat('a', 64)) returning id::text$q$))::uuid;
select pg_temp.check('300 MAD (under the 500 limit) waits for the submitter''s manager',
  (select approval_path || '/' || approval_step || '/' || (approver_id = 'c3100000-0000-4000-8000-000000000002')::text from public.supplier_invoices where id = (select id from ids where k='I1')), 'manager/manager/true');
insert into ids select 'I2', (pg_temp.as_user('c3100000-0000-4000-8000-000000000003',
  $q$insert into public.supplier_invoices (supplier, amount, invoice_date) values ('Atlas Bus', 4200, '2026-11-21') returning id::text$q$))::uuid;
select pg_temp.check('4200 MAD needs the manager, then finance',
  (select approval_path from public.supplier_invoices where id = (select id from ids where k='I2')), 'manager_finance');
insert into ids select 'I3', (pg_temp.as_user('c3100000-0000-4000-8000-000000000004',
  $q$insert into public.supplier_invoices (supplier, amount, invoice_date) values ('Cafe Fes', 90, '2026-11-22') returning id::text$q$))::uuid;
select pg_temp.check('No manager: finance decides', (select approval_path from public.supplier_invoices where id = (select id from ids where k='I3')), 'finance');
select pg_temp.check('A file outside the company folder is refused',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000003', $q$insert into public.supplier_invoices (supplier, amount, invoice_date, file_path) values ('X', 1, '2026-11-22', 'c3000000-0000-4000-8000-000000000002/x.pdf')$q$), 'ERR:%company''s folder%');
select pg_temp.check('Tax cannot exceed the amount',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000003', $q$insert into public.supplier_invoices (supplier, amount, tax_amount, invoice_date) values ('X', 10, 20, '2026-11-22')$q$), 'ERR:%check constraint%');
select pg_temp.check('The due date cannot be before the invoice date',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000003', $q$insert into public.supplier_invoices (supplier, amount, invoice_date, due_date) values ('X', 10, '2026-11-22', '2026-11-01')$q$), 'ERR:%check constraint%');

-- RLS
select pg_temp.check('Submitter sees their invoices (2)', pg_temp.as_user('c3100000-0000-4000-8000-000000000003', $q$select count(*)::text from public.supplier_invoices$q$), '2');
select pg_temp.check('Finance sees all of the company''s (3)', pg_temp.as_user('c3100000-0000-4000-8000-000000000001', $q$select count(*)::text from public.supplier_invoices$q$), '3');
select pg_temp.check('The other company sees none', pg_temp.as_user('c3100000-0000-4000-8000-000000000005', $q$select count(*)::text from public.supplier_invoices$q$), '0');
select pg_temp.check('Nobody can update an invoice directly (status)',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000001', format($q$update public.supplier_invoices set status = 'approved' where id = '%s' returning 'changed'$q$, (select id from ids where k='I1'))), 'ok');
select pg_temp.check('… and the status is unchanged', (select status::text from public.supplier_invoices where id = (select id from ids where k='I1')), 'pending');

-- Decisions
select pg_temp.check('The submitter cannot decide their own invoice',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000003', format($q$select public.decide_invoice('%s', true)$q$, (select id from ids where k='I1'))), 'ERR:%cannot decide%');
select pg_temp.check('Finance cannot skip the manager step',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000001', format($q$select public.decide_invoice('%s', true)$q$, (select id from ids where k='I2'))), 'ERR:%cannot decide%');
select pg_temp.check('Manager approves the 4200 invoice: it moves to finance',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000002', format($q$select public.decide_invoice('%s', true)$q$, (select id from ids where k='I2'))), 'pending/finance');
select pg_temp.check('Finance approves it',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000001', format($q$select public.decide_invoice('%s', true)$q$, (select id from ids where k='I2'))), 'approved');
select pg_temp.check('Manager rejects the 300 invoice',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000002', format($q$select public.decide_invoice('%s', false)$q$, (select id from ids where k='I1'))), 'rejected');
select pg_temp.check('Decisions are audited and the submitter is told',
  (select count(*)::text from public.audit_logs where action = 'invoice.decide') || '/' ||
  (select count(*)::text from public.notifications where user_id = 'c3100000-0000-4000-8000-000000000003' and title like 'Supplier invoice%'), '3/2');

-- Duplicates (warnings)
select pg_temp.check('Same file: flagged',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000004', format($q$select reason from public.find_duplicate_invoices('Anything', 1, '2026-01-01', null, '%s')$q$, repeat('a', 64))), 'same_file');
select pg_temp.check('Same invoice number from the same supplier: flagged',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000004', $q$select reason from public.find_duplicate_invoices('RIAD YASMINE', 999, '2026-01-01', 'f-2026-118 ')$q$), 'same_number');
select pg_temp.check('Same supplier, amount and date: flagged',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000004', $q$select reason from public.find_duplicate_invoices('Atlas Bus Co', 4200, '2026-11-21')$q$), 'same_amount_date');
select pg_temp.check('A different invoice is not flagged',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000004', $q$select count(*)::text from public.find_duplicate_invoices('Atlas Bus', 4200, '2026-11-25')$q$), '0');
select pg_temp.check('Duplicates never reveal another company''s invoices',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000005', $q$select count(*)::text from public.find_duplicate_invoices('Atlas Bus', 4200, '2026-11-21')$q$), '0');
select pg_temp.check('A duplicate is still saved (warning only, never a silent block)',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000003', $q$insert into public.supplier_invoices (supplier, amount, invoice_date) values ('Atlas Bus', 4200, '2026-11-21') returning status::text$q$), 'pending');
insert into ids select 'X1', (pg_temp.as_user('c3100000-0000-4000-8000-000000000004',
  $q$insert into public.expenses (amount, category, merchant, expense_date) values (120, 'Meals', 'Cafe Clock Fes', '2026-11-22') returning id::text$q$))::uuid;
select pg_temp.check('Duplicate claim check finds my own similar claim',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000004', $q$select count(*)::text from public.find_duplicate_expenses('CAFE CLOCK', 120, '2026-11-22')$q$), '1');
select pg_temp.check('… but never a colleague''s',
  pg_temp.as_user('c3100000-0000-4000-8000-000000000003', $q$select count(*)::text from public.find_duplicate_expenses('CAFE CLOCK', 120, '2026-11-22')$q$), '0');

select n, test, passed, detail from r223 order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r223;
do $$ begin if exists (select 1 from r223 where not passed) then raise exception 'MSJ-223: % failing', (select count(*) from r223 where not passed); end if; end $$;
rollback;
