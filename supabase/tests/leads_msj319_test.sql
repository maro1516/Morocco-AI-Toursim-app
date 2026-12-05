-- MSJ-319 support and lead contact: state machine (MSJ-320), routing (MSJ-321), SLA (MSJ-322), contact log (MSJ-324).
begin;
create temp table r319 (n serial, test text, passed boolean, detail text);
grant all on r319 to anon, authenticated;
create function pg_temp.as_role(r text, who text, stmt text) returns text language plpgsql as $$
declare err text; res text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', nullif(who, ''), 'role', r)::text, true);
  execute format('set local role %I', r);
  begin
    if stmt ~* '^\s*select|returning' then execute stmt into res; else execute stmt; end if;
  exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return coalesce(err, res, 'ok');
end $$;
create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r319 (test, passed, detail) values (test, coalesce(got, '<null>') like want, coalesce(got, '<null>'));
$$;

insert into auth.users (id, email, aud, role) values
  ('a3190000-0000-4000-8000-000000000001', 'sales@t319.local',   'authenticated', 'authenticated'),
  ('a3190000-0000-4000-8000-000000000002', 'guide@t319.local',   'authenticated', 'authenticated'),
  ('a3190000-0000-4000-8000-000000000003', 'tourist@t319.local', 'authenticated', 'authenticated'),
  ('a3190000-0000-4000-8000-000000000004', 'guide2@t319.local',  'authenticated', 'authenticated');
insert into public.support_agents (user_id, team) values
  ('a3190000-0000-4000-8000-000000000001', 'commercial'),
  ('a3190000-0000-4000-8000-000000000002', 'guide'),
  ('a3190000-0000-4000-8000-000000000004', 'guide');
select id::text as owner_id from auth.users where email = 'm.chaabani@enim.ac.ma' \gset
\set owner '''':owner_id''''
\set sales '''a3190000-0000-4000-8000-000000000001'''
\set guide '''a3190000-0000-4000-8000-000000000002'''
\set tourist '''a3190000-0000-4000-8000-000000000003'''
\set guide2 '''a3190000-0000-4000-8000-000000000004'''

-- Intake and routing (MSJ-321)
select pg_temp.as_role('anon', '', 'select public.submit_lead(''tourist'', ''Desert tour in March?'', ''a@x.ma'')::text') as t_lead \gset
select pg_temp.as_role('anon', '', 'select public.submit_lead(''partner'', ''Riad wants a pilot'', ''riad@x.ma'')::text') as p_lead \gset
select pg_temp.as_role('anon', '', 'select public.submit_lead(''data_request'', ''Delete my data'', ''d@x.ma'')::text') as d_lead \gset
select pg_temp.as_role('anon', '', 'select public.submit_lead(''other'', ''Hello'', null, ''+212 600 000 000'')::text') as o_lead \gset
\set t '''':t_lead''''
\set p '''':p_lead''''
\set d '''':d_lead''''
\set o '''':o_lead''''
select pg_temp.check('1 tourist routed to guide',     (select team::text from public.leads where id = :t), 'guide');
select pg_temp.check('2 partner routed to commercial', (select team::text from public.leads where id = :p), 'commercial');
select pg_temp.check('3 data request routed to privacy', (select team::text from public.leads where id = :d), 'privacy');
select pg_temp.check('4 other is unrouted (founder)', (select team::text from public.leads where id = :o), 'founder');
select pg_temp.check('5 intake needs email or phone',
  pg_temp.as_role('anon', '', 'select public.submit_lead(''tourist'', ''hi'')::text'), 'ERR:%email or a phone%');
select pg_temp.check('6 caller cannot pick team or state',
  (select state::text || '/' || coalesce(owner_id::text, 'none') from public.leads where id = :p), 'new/none');

-- SLA (MSJ-322)
select pg_temp.check('7 form follows 24 h even for a partner',
  (select (extract(epoch from sla_due_at - created_at) / 3600)::int::text from public.leads where id = :p), '24');
select pg_temp.as_role('authenticated', :owner,
  'select public.staff_record_lead(''partner'', ''email'', ''Agency asks pricing'', ''agency@x.ma'')::text') as e_lead \gset
\set e '''':e_lead''''
select pg_temp.check('8 partner by email gets 48 h',
  (select (extract(epoch from sla_due_at - created_at) / 3600)::int::text from public.leads where id = :e), '48');
select pg_temp.check('9 tourist by WhatsApp gets 24 h', (select private.lead_sla_hours('tourist', 'whatsapp')::text), '24');

-- Visibility
select pg_temp.check('10 anon reads no lead', pg_temp.as_role('anon', '', 'select count(*)::text from public.leads'), 'ERR:%');
select pg_temp.check('11 tourist (not staff) reads no lead',
  pg_temp.as_role('authenticated', :tourist, 'select count(*)::text from public.leads'), '0');
select pg_temp.check('12 guide sees only guide leads',
  pg_temp.as_role('authenticated', :guide, 'select string_agg(team::text, '','') from public.leads'), 'guide');
select pg_temp.check('13 commercial sees only commercial leads',
  pg_temp.as_role('authenticated', :sales, 'select count(*)::text || string_agg(distinct team::text, '','') from public.leads'), '2commercial');
select pg_temp.check('14 admin sees privacy and founder leads',
  pg_temp.as_role('authenticated', :owner, 'select count(*)::text from public.leads where team in (''privacy'', ''founder'')'), '2');
select pg_temp.check('15 direct insert blocked',
  pg_temp.as_role('authenticated', :sales, 'insert into public.leads (sender, channel, team, message, email, sla_due_at) values (''b2b'', ''email'', ''commercial'', ''x'', ''z@x.ma'', now()) returning id::text'), 'ERR:%');
select pg_temp.check('16 direct update blocked (no policy, no grant)',
  pg_temp.as_role('authenticated', :sales, format('update public.leads set state = ''booked'' where id = %L returning id::text', :p)), 'ERR:%permission denied%');

-- State machine (MSJ-320)
select pg_temp.check('17 outbound before assignment refused',
  pg_temp.as_role('authenticated', :owner, format('select public.log_lead_contact(%L, ''outbound'', ''hi'', ''email'')::text', :p)), 'ERR:%Assign the lead%');
select pg_temp.check('18 guide cannot claim a commercial lead',
  pg_temp.as_role('authenticated', :guide, format('select public.assign_lead(%L, %L)::text', :p, :guide)), 'ERR:%not found%');
select pg_temp.check('19 agent claims a new lead of their team',
  pg_temp.as_role('authenticated', :sales, format('select public.assign_lead(%L, %L)::text', :p, :sales)), 'assigned');
select pg_temp.check('20 B2B lead cannot be handed to a guide',
  pg_temp.as_role('authenticated', :sales, format('select public.assign_lead(%L, %L, ''guide'')::text', :p, :guide)), 'ERR:%leads_guide_not_b2b%');
select pg_temp.check('21 cannot jump to qualified before contact',
  pg_temp.as_role('authenticated', :sales, format('select public.move_lead(%L, ''qualified'')::text', :p)), 'ERR:%assigned to qualified%');
select pg_temp.check('22 first outbound moves to contacted',
  pg_temp.as_role('authenticated', :sales, format('select public.log_lead_contact(%L, ''outbound'', ''Sent pilot offer'', ''email'', ''commercial.first_reply'')::text', :p)), 'contacted');
select pg_temp.check('23 reply time stamped', (select (first_response_at is not null)::text from public.leads where id = :p), 'true');
select pg_temp.check('24 other agent cannot move my lead',
  pg_temp.as_role('authenticated', :guide, format('select public.move_lead(%L, ''lost'', ''x'')::text', :p)), 'ERR:%');
select pg_temp.check('25 owner changes only while Assigned',
  pg_temp.as_role('authenticated', :owner, format('select public.assign_lead(%L, %L)::text', :p, :owner)), 'ERR:%contacted to assigned%');
select pg_temp.check('26 qualified',
  pg_temp.as_role('authenticated', :sales, format('select public.move_lead(%L, ''qualified'')::text', :p)), 'qualified');
select pg_temp.check('27 booked',
  pg_temp.as_role('authenticated', :sales, format('select public.move_lead(%L, ''booked'')::text', :p)), 'booked');
select pg_temp.check('28 booked is final',
  pg_temp.as_role('authenticated', :owner, format('select public.move_lead(%L, ''lost'', ''x'')::text', :p)), 'ERR:%closed%');
select pg_temp.check('29 lost needs a reason',
  pg_temp.as_role('authenticated', :owner, format('select public.move_lead(%L, ''lost'')::text', :o)), 'ERR:%leads_lost_reason%');
select pg_temp.check('30 new → lost with reason (spam)',
  pg_temp.as_role('authenticated', :owner, format('select public.move_lead(%L, ''lost'', ''spam'')::text', :o)), 'lost');
-- Hand-over commercial → guide while Assigned (a tourist recorded by sales).
select pg_temp.as_role('authenticated', :sales,
  'select public.staff_record_lead(''tourist'', ''phone'', ''Family trip'', null, ''+212 611 111 111'')::text') as h_lead \gset
\set h '''':h_lead''''
select pg_temp.check('31 guide claims a new tourist lead',
  pg_temp.as_role('authenticated', :guide, format('select public.assign_lead(%L, %L)::text', :h, :guide)), 'assigned');
select pg_temp.check('32 owner hands over to another guide while Assigned',
  pg_temp.as_role('authenticated', :guide, format('select public.assign_lead(%L, %L)::text', :h, :guide2)), 'assigned');
select pg_temp.check('33 a traveller cannot own a lead',
  pg_temp.as_role('authenticated', :owner, format('select public.assign_lead(%L, %L)::text', :h, :tourist)), 'ERR:%cannot own%');
select pg_temp.check('34 privacy lead: agent cannot own it',
  pg_temp.as_role('authenticated', :owner, format('select public.assign_lead(%L, %L)::text', :d, :sales)), 'ERR:%cannot own%');

-- Contact log (MSJ-324)
select pg_temp.check('35 every state change logged',
  (select count(*)::text from public.lead_contacts where lead_id = :p and kind = 'state'), '4');
select pg_temp.check('36 inbound + outbound logged',
  (select string_agg(kind, ',' order by id) from public.lead_contacts where lead_id = :p and kind <> 'state'), 'inbound,outbound');
select pg_temp.check('37 log is append-only, even for superuser',
  (select pg_temp.as_role('postgres', '', format('delete from public.lead_contacts where lead_id = %L', :p))), 'ERR:%append-only%');
select pg_temp.check('38 guide cannot read the commercial log',
  pg_temp.as_role('authenticated', :guide, format('select count(*)::text from public.lead_contacts where lead_id = %L', :p)), '0');
select pg_temp.check('38b staff cannot write the log directly',
  pg_temp.as_role('authenticated', :sales, format('insert into public.lead_contacts (lead_id, kind, summary) values (%L, ''note'', ''x'') returning id::text', :p)), 'ERR:%permission denied%');
select pg_temp.check('38c can_see_lead is false (not null) for an unowned lead of another team',
  pg_temp.as_role('authenticated', :guide, 'select private.can_see_lead(null, ''commercial'')::text'), 'false');
select pg_temp.check('39 origin and message frozen',
  pg_temp.as_role('postgres', '', format('update public.leads set message = ''edited'' where id = %L', :t)), 'ERR:%cannot be changed%');

-- SLA alert
alter table public.leads disable trigger leads_guard;
update public.leads set sla_due_at = now() - interval '2 hours' where id = :t;
alter table public.leads enable trigger leads_guard;
select pg_temp.check('40 overdue lead listed for its team',
  pg_temp.as_role('authenticated', :guide, 'select count(*)::text from public.lead_sla_breaches()'), '1');
select pg_temp.check('41 hourly alert sends once', (select private.alert_lead_sla_breaches()::text), '1');
select pg_temp.check('42 second run sends nothing', (select private.alert_lead_sla_breaches()::text), '0');
select pg_temp.check('43 guide got the overdue warning',
  (select count(*)::text from public.notifications where user_id = :guide and title = 'Reply overdue'), '1');
select pg_temp.check('44 cron jobs scheduled',
  (select count(*)::text from cron.job where jobname in ('alert-lead-sla-breaches', 'purge-expired-leads')), '2');

-- Abuse limit
select pg_temp.as_role('anon', '', 'select public.submit_lead(''tourist'', ''2'', ''a@x.ma'')::text') as x \gset
select pg_temp.as_role('anon', '', 'select public.submit_lead(''tourist'', ''3'', ''A@X.ma'')::text') as x \gset
select pg_temp.check('45 4th message per contact per hour refused',
  pg_temp.as_role('anon', '', 'select public.submit_lead(''tourist'', ''4'', ''a@x.ma'')::text'), 'ERR:%Too many%');
select pg_temp.check('46 IAM lists the support permissions as admin-only',
  (select string_agg(key, ',' order by key) from public.iam_permissions where category = 'support' and admin_only), 'leads.read_all,support.manage');

select n, test, passed, case when passed then '' else detail end as detail from r319 order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r319;
rollback;
