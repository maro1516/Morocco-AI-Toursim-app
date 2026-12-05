-- MSJ-369 / MSJ-370 checks: FK indexes, one permissive SELECT policy, write rules unchanged, profiles.name.
-- One transaction, rolled back at the end. Run with supabase/tests/run-local.sh.
begin;
create temp table r369 (n serial, test text, passed boolean, detail text);

-- Every public foreign key has an index whose leading column is the FK column.
insert into r369 (test, passed, detail)
select 'no unindexed foreign keys', count(*) = 0, coalesce(string_agg(c.conrelid::regclass || '.' || a.attname, ', '), 'none')
from pg_constraint c
join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
where c.contype = 'f' and c.connamespace = 'public'::regnamespace and array_length(c.conkey, 1) = 1
  and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1]);

-- At most one permissive policy per (table, role, SELECT) on the tables the advisor listed.
insert into r369 (test, passed, detail)
select 'single permissive select policy', count(*) = 0, coalesce(string_agg(t, ', '), 'none') from (
  select p.tablename || ':' || r as t
  from pg_policies p, unnest(p.roles) r
  where p.schemaname = 'public' and p.permissive = 'PERMISSIVE' and p.cmd in ('SELECT', 'ALL')
    and p.tablename in ('cities','company_card_rules','company_expense_rates','cost_centres','hidden_gems','per_diem_rates','vat_rules')
  group by p.tablename, r having count(*) > 1) x;

insert into r369 (test, passed, detail)
select 'write policies split in three', count(*) = 21, count(*)::text
from pg_policies where schemaname = 'public' and policyname ~ '_(insert|update|delete)$'
  and tablename in ('cities','company_card_rules','company_expense_rates','cost_centres','hidden_gems','per_diem_rates','vat_rules');

insert into r369 (test, passed, detail)
select 'redundant policy_groups index dropped', not exists (select 1 from pg_indexes where indexname = 'policy_groups_company_idx'), '';

-- Write rule still enforced: a non-admin cannot add a city; the admin can.
insert into auth.users (id, email, aud, role) values ('e3690000-0000-4000-8000-000000000001', 'x@t369.local', 'authenticated', 'authenticated');
do $$
declare ok boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', 'e3690000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.cities (id, name, region, lat, lng) values ('t369-city', 'T369', 'Test', 31, -7);
    ok := false;
  exception when others then ok := true; end;
  reset role;
  insert into r369 (test, passed, detail) values ('non-admin cannot write cities', ok, '');

  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000aa', 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.cities (id, name, region, lat, lng) values ('t369-city', 'T369', 'Test', 31, -7);
    ok := true;
  exception when others then ok := false; end;
  reset role;
  insert into r369 (test, passed, detail) values ('admin can write cities', ok, '');
end $$;

-- profiles.name: 120 allowed, 121 refused.
do $$
declare ok120 boolean := true; ok121 boolean := false;
begin
  begin update public.profiles set name = repeat('a', 120) where id = 'e3690000-0000-4000-8000-000000000001'; exception when others then ok120 := false; end;
  begin update public.profiles set name = repeat('a', 121) where id = 'e3690000-0000-4000-8000-000000000001'; exception when check_violation then ok121 := true; end;
  insert into r369 (test, passed, detail) values ('profiles.name 120 ok', ok120, ''), ('profiles.name 121 refused', ok121, '');
end $$;
insert into r369 (test, passed, detail)
select 'one name length constraint', count(*) = 1, count(*)::text from pg_constraint
where conrelid = 'public.profiles'::regclass and conname like 'profiles_name%';

select test, case when passed then 'PASS' else 'FAIL' end as result, detail from r369 order by n;
rollback;
