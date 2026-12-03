-- MSJ-248 checks: public reads only published gems whose week started; only admins write.
begin;
create temp table r48 (n serial, test text, passed boolean, detail text);
grant all on r48 to anon, authenticated;
create function pg_temp.as_role(r text, who text, stmt text) returns text language plpgsql as $$
declare err text; res text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', r)::text, true);
  execute format('set local role %I', r);
  begin
    if stmt ~* '^\s*select|returning' then execute stmt into res; else execute stmt; end if;
  exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return coalesce(err, res, 'ok');
end $$;
create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r48 (test, passed, detail) values (test, coalesce(got, '<null>') like want, coalesce(got, '<null>'));
$$;
insert into auth.users (id, email, aud, role) values ('e4800000-0000-4000-8000-000000000001', 'u@t48.local', 'authenticated', 'authenticated');
insert into public.hidden_gems (week_start, place, title_en, body_en, published) values
  (current_date - 3, 'Gem now', 'Now', 'A published gem whose week has started.', true),
  (current_date + 4, 'Gem next week', 'Next', 'Published but its week has not started yet.', true),
  (current_date - 10, 'Draft gem', 'Draft', 'Not published: nobody but admins sees it.', false);
select pg_temp.check('1 anon sees only the published, started gem',
  pg_temp.as_role('anon', '', 'select string_agg(place, '','') from public.hidden_gems'), 'Gem now');
select pg_temp.check('2 signed-in user sees the same',
  pg_temp.as_role('authenticated', 'e4800000-0000-4000-8000-000000000001', 'select string_agg(place, '','') from public.hidden_gems'), 'Gem now');
select pg_temp.check('3 non-admin cannot add a gem',
  pg_temp.as_role('authenticated', 'e4800000-0000-4000-8000-000000000001', $q$insert into public.hidden_gems (week_start, place, title_en, body_en, published) values (current_date + 11, 'x', 'x', 'twenty characters long body', true) returning id::text$q$), 'ERR:%');
select pg_temp.check('4 anon cannot add a gem',
  pg_temp.as_role('anon', '', $q$insert into public.hidden_gems (week_start, place, title_en, body_en) values (current_date + 18, 'x', 'x', 'twenty characters long body') returning id::text$q$), 'ERR:%');
select pg_temp.check('5 one gem per week', (select count(*)::text from pg_indexes where tablename = 'hidden_gems' and indexdef ilike '%unique%week_start%'), '1');
select n, test, case when passed then 'PASS' else 'FAIL' end, detail from r48 order by n;
select count(*) filter (where passed) || '/' || count(*) as summary from r48;
rollback;
