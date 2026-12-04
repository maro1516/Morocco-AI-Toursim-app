-- MSJ-292 checks: save RPC, stale-copy refusal, shape validation, version history, permissions.
begin;
create temp table r92 (n serial, test text, passed boolean, detail text);
grant all on r92 to anon, authenticated;
create function pg_temp.as_role(r text, who text, stmt text) returns text language plpgsql as $$
declare err text; res text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', r)::text, true);
  execute format('set local role %I', r);
  begin execute stmt into res; exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return coalesce(err, res, 'ok');
end $$;
create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r92 (test, passed, detail) values (test, coalesce(got, '<null>') like want, coalesce(got, '<null>'));
$$;
insert into auth.users (id, email, aud, role) values ('a9200000-0000-4000-8000-000000000002', 'reader@t92.local', 'authenticated', 'authenticated');
select id::text as owner_id from auth.users where email = 'm.chaabani@enim.ac.ma' \gset
select updated_at::text as v0 from public.internal_documents where slug = 'business-plan' \gset
\set owner '''':owner_id''''
\set user '''a9200000-0000-4000-8000-000000000002'''
\set good '''{"sections":[{"id":"s1","title":"Model","blocks":[{"type":"p","text":"New text"},{"type":"table","head":["A","B"],"rows":[["1","2"]]},{"type":"checklist","items":[{"text":"x","done":true}]},{"type":"list","items":[{"label":"L:","text":"t"}]}]}]}'''

select pg_temp.check('1 owner saves with the current version',
  pg_temp.as_role('authenticated', :owner, format('select (public.save_internal_document(''business-plan'', ''Plan v2'', %L::jsonb, %L::timestamptz) is not null)::text', :good, :'v0')), 'true');
select pg_temp.check('2 the previous version is kept',
  (select title || '|' || (body->'sections'->0->>'title') from public.internal_document_versions where slug = 'business-plan' order by id desc limit 1), 'Business plan%|1. Business model');
select pg_temp.check('3 saving again on the old copy is refused',
  pg_temp.as_role('authenticated', :owner, format('select public.save_internal_document(''business-plan'', ''Plan v3'', %L::jsonb, %L::timestamptz)::text', :good, :'v0')), 'ERR:%changed since you opened it%');
select updated_at::text as v1 from public.internal_documents where slug = 'business-plan' \gset
select pg_temp.check('4 a malformed body is refused (bad block type)',
  pg_temp.as_role('authenticated', :owner, format('select public.save_internal_document(''business-plan'', ''x y z'', %L::jsonb, %L::timestamptz)::text', '{"sections":[{"id":"s1","title":"T","blocks":[{"type":"script","text":"x"}]}]}', :'v1')), 'ERR:%expected format%');
select pg_temp.check('5 a table row with the wrong column count is refused',
  pg_temp.as_role('authenticated', :owner, format('select public.save_internal_document(''business-plan'', ''x y z'', %L::jsonb, %L::timestamptz)::text', '{"sections":[{"id":"s1","title":"T","blocks":[{"type":"table","head":["A","B"],"rows":[["1"]]}]}]}', :'v1')), 'ERR:%expected format%');
select pg_temp.check('6 a direct update with a bad body hits the check constraint',
  pg_temp.as_role('authenticated', :owner, 'update public.internal_documents set body = ''{"sections":5}'' where slug = ''business-plan'' returning slug'), 'ERR:%internal_documents_body_shape%');
select pg_temp.check('7 a traveller cannot save',
  pg_temp.as_role('authenticated', :user, format('select public.save_internal_document(''business-plan'', ''hacked'', %L::jsonb, %L::timestamptz)::text', :good, :'v1')), 'ERR:%Not allowed%');
select pg_temp.check('8 a traveller sees no versions',
  pg_temp.as_role('authenticated', :user, 'select count(*)::text from public.internal_document_versions'), '0');
select pg_temp.check('9 anon cannot call the save RPC',
  pg_temp.as_role('anon', '', format('select public.save_internal_document(''business-plan'', ''hacked'', %L::jsonb, now())::text', :good)), 'ERR:%');
select pg_temp.check('10 the owner sees the version history',
  pg_temp.as_role('authenticated', :owner, 'select count(*)::text from public.internal_document_versions'), '1');
select pg_temp.check('11 saved_by records the editor',
  (select (updated_by::text = :owner)::text from public.internal_documents where slug = 'business-plan'), 'true');
select pg_temp.check('12 the seeded business plan passes the shape check',
  (select private.valid_internal_doc(body)::text from public.internal_document_versions order by id limit 1), 'true');

select n, test, passed, case when passed then '' else detail end as detail from r92 order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r92;
rollback;
