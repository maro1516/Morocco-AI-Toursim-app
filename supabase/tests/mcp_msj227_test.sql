-- MSJ-227 checks: MCP call log, rate limit, privacy of the log, and that the MCP reads see only what RLS allows.
-- Run: supabase/tests/run-local.sh supabase/tests/mcp_msj227_test.sql
begin;
create temp table r227 (n serial, test text, passed boolean, detail text);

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
  insert into r227 (test, passed, detail) values (test, got like want, got);
$$;

insert into public.companies (id, name) values ('f7000000-0000-4000-8000-000000000001', 'Acme 227');
insert into auth.users (id, email, aud, role) values
  ('f7100000-0000-4000-8000-000000000001', 'a@t227.local', 'authenticated', 'authenticated'),
  ('f7100000-0000-4000-8000-000000000002', 'b@t227.local', 'authenticated', 'authenticated');
update public.profiles set company_id = 'f7000000-0000-4000-8000-000000000001' where id::text like 'f71%';
select pg_temp.as_user('f7100000-0000-4000-8000-000000000001', $q$insert into public.expenses (amount, category, merchant, expense_date) values (90,'Meals','Cafe A','2026-11-01')$q$);
select pg_temp.as_user('f7100000-0000-4000-8000-000000000002', $q$insert into public.expenses (amount, category, merchant, expense_date) values (70,'Meals','Cafe B','2026-11-01')$q$);

create function pg_temp.as_visitor(stmt text) returns text language plpgsql as $$
declare err text;
begin
  perform set_config('request.jwt.claims', '', true);
  begin execute stmt; exception when others then err := 'ERR: ' || sqlerrm; end;
  return coalesce(err, 'ok');
end $$;
select pg_temp.check('Visitors cannot log a call', pg_temp.as_visitor($q$select public.log_mcp_call('my_expenses')$q$), 'ERR:%Sign in first%');
select pg_temp.check('A signed-in user logs a call',
  coalesce(nullif(pg_temp.as_user('f7100000-0000-4000-8000-000000000001', $q$select public.log_mcp_call('my_expenses', 'claude')::text$q$), ''), 'ok'), 'ok');
select pg_temp.check('Tool names are checked',
  pg_temp.as_user('f7100000-0000-4000-8000-000000000001', $q$select public.log_mcp_call('drop table x')::text$q$), 'ERR:%Unknown tool%');
select pg_temp.check('Nobody writes the log directly',
  pg_temp.as_user('f7100000-0000-4000-8000-000000000001', $q$insert into public.mcp_calls (tool) values ('my_trips')$q$), 'ERR:%row-level security%');
select pg_temp.check('People see only their own calls',
  pg_temp.as_user('f7100000-0000-4000-8000-000000000002', $q$select count(*)::text from public.mcp_calls$q$), '0');
-- Rate limit: 29 more calls in the same minute are fine, the 31st is refused
do $$ begin
  for i in 1..29 loop
    perform pg_temp.as_user('f7100000-0000-4000-8000-000000000001', $q$select public.log_mcp_call('my_trips')::text$q$);
  end loop;
end $$;
select pg_temp.check('30 calls in a minute are accepted', (select count(*)::text from public.mcp_calls where user_id = 'f7100000-0000-4000-8000-000000000001'), '30');
select pg_temp.check('The 31st call in a minute is refused',
  pg_temp.as_user('f7100000-0000-4000-8000-000000000001', $q$select public.log_mcp_call('my_trips')::text$q$), 'ERR:%rate_limited%');
select pg_temp.check('Another user is not slowed down by it',
  coalesce(nullif(pg_temp.as_user('f7100000-0000-4000-8000-000000000002', $q$select public.log_mcp_call('my_trips')::text$q$), ''), 'ok'), 'ok');
-- What the MCP tools read is plain RLS with the user's token
select pg_temp.check('my_expenses with A''s token returns only A''s claims',
  pg_temp.as_user('f7100000-0000-4000-8000-000000000001', $q$select string_agg(merchant, ',') from public.expenses$q$), 'Cafe A');
select pg_temp.check('pending approvals: an employee without reports sees none',
  pg_temp.as_user('f7100000-0000-4000-8000-000000000001', $q$select count(*)::text from public.approval_queue$q$), '0');
select pg_temp.check('Retention job is scheduled (90 days)', (select count(*)::text from cron.job where jobname = 'mcp-calls-retention'), '1');

select n, test, passed, detail from r227 order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r227;
do $$ begin if exists (select 1 from r227 where not passed) then raise exception 'MSJ-227: % failing', (select count(*) from r227 where not passed); end if; end $$;
rollback;
