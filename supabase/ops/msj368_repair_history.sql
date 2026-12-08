-- MSJ-368: realign the production migration history with the file names in supabase/migrations/.
-- Touches ONLY supabase_migrations.schema_migrations (the history table), never the schema or the data.
-- Why: migrations were applied through the dashboard/MCP, which records the time of application as the
-- version (e.g. 20261204192420_iam) instead of the file's version (20261204000030_iam). `supabase db push`
-- then sees every file as not applied and would replay them all.
-- Checked 2026-12-05/06 (read-only): for every row, the recorded SQL equals the file once comments are
-- removed, except 002 (file later guarded with to_regprocedure, same effect in prod) and 018 (applied in
-- two steps, the file holds both).
-- What it does, in one transaction:
--   1. copies the history table to supabase_migrations.schema_migrations_bak_msj368 (rollback source);
--   2. renames the 39 versions below (old timestamp → file version), checking each name;
--   3. drops the row 20261202113858 approval_notifications_own_action: no file of its own, its change is
--      already in 20261202000018_approval_notifications.sql (the row stays in the backup);
--   4. records 20261201000008_owner_admin as applied: run by hand in the SQL editor, effect verified
--      (the owner has the admin role in public.user_roles);
--   5. checks the result: same row count as before, every version is a file version. Otherwise everything
--      is rolled back.
-- 2026-12-08: prod has 50 rows (the 40 timestamped ones below + 033, 034, 048-055 already recorded with
-- their file versions). After the repair nothing is pending: `supabase db push` has nothing to replay. Rollback: msj368_repair_history.rollback.sql.
-- Run by the owner only (docs/runbooks/migration-history.md).

begin;

create temp table msj368_before on commit drop as
  select count(*)::int as n from supabase_migrations.schema_migrations;

create table supabase_migrations.schema_migrations_bak_msj368 as
  select * from supabase_migrations.schema_migrations;

create temp table msj368_map (old_version text primary key, new_version text not null, name text not null) on commit drop;
insert into msj368_map values
  ('20261108130600', '20261108000001', 'core_schema'),
  ('20261108130733', '20261108000002', 'harden_api_exposure'),
  ('20261201013303', '20261201000003', 'destinations_applications_ai'),
  ('20261201014503', '20261201000004', 'rules_metrics_telemetry'),
  ('20261201014801', '20261201000005', 'fix_ai_cost_summary'),
  ('20261201015118', '20261201000006', 'retention_jobs'),
  ('20261201121951', '20261201000007', 'profile_details'),
  ('20261201162306', '20261201000009', 'booking_adult_confirmation'),
  ('20261201202041', '20261201000010', 'analytics_plan_from_destination'),
  ('20261202110845', '20261202000011', 'feedback_weekly_metrics'),
  ('20261202110916', '20261202000012', 'feedback_grants'),
  ('20261202111823', '20261202000013', 'fk_indexes'),
  ('20261202112649', '20261202000014', 'avatars_bucket'),
  ('20261202113310', '20261202000015', 'company_invites'),
  ('20261202113458', '20261202000016', 'company_invites_retention'),
  ('20261202113734', '20261202000017', 'card_auto_freeze'),
  ('20261202113824', '20261202000018', 'approval_notifications'),
  ('20261202114144', '20261202000019', 'experiments'),
  ('20261202184821', '20261202000020', 'super_admin_role'),
  ('20261202184932', '20261202000021', 'super_admin_rules'),
  ('20261202184941', '20261202000022', 'owner_super_admin'),
  ('20261202214331', '20261202000023', 'approval_routing'),
  ('20261203171842', '20261203000024', 'vat_report'),
  ('20261203171856', '20261203000025', 'hidden_gems'),
  ('20261204192420', '20261204000030', 'iam'),
  ('20261204192839', '20261204000031', 'internal_documents'),
  ('20261204193535', '20261204000026', 'places_camp_and_venue_photos'),
  ('20261204193616', '20261204000032', 'internal_documents_editor'),
  ('20261204210211', '20261204000027', 'partners_listings_calendars'),
  ('20261204210217', '20261204000028', 'booking_status_declined_expired'),
  ('20261204210241', '20261204000029', 'request_booking_rpc'),
  ('20261205121423', '20261205000040', 'policy_groups'),
  ('20261205121520', '20261205000041', 'card_transactions'),
  ('20261205121709', '20261205000042', 'per_diem_mileage'),
  ('20261205123042', '20261205000043', 'cost_centres_reports'),
  ('20261205123125', '20261205000044', 'supplier_invoices'),
  ('20261205123141', '20261205000045', 'duty_of_care'),
  ('20261205123156', '20261205000046', 'mfa_enforcement'),
  ('20261205123206', '20261205000047', 'mcp_calls');

do $$
declare n int;
begin
  -- Every mapped row must exist with the expected name, and the target versions must be free.
  select count(*) into n from msj368_map m
    join supabase_migrations.schema_migrations s on s.version = m.old_version and s.name = m.name;
  if n <> (select count(*) from msj368_map) then
    raise exception 'MSJ-368: history differs from the 2026-12-06 snapshot (% of % rows match). Nothing changed.', n, (select count(*) from msj368_map);
  end if;
  if exists (select 1 from supabase_migrations.schema_migrations s join msj368_map m on s.version = m.new_version) then
    raise exception 'MSJ-368: a target version already exists. Nothing changed.';
  end if;
end $$;

update supabase_migrations.schema_migrations s
   set version = m.new_version
  from msj368_map m
 where s.version = m.old_version and s.name = m.name;

delete from supabase_migrations.schema_migrations
 where version = '20261202113858' and name = 'approval_notifications_own_action';

insert into supabase_migrations.schema_migrations (version, name, statements, created_by)
values ('20261201000008', 'owner_admin', array[$msj368$
-- NOT APPLIED BY THE AGENT: raising privileges needs the owner. Marouane runs it in the Supabase SQL editor.
-- The platform owner's account gets the admin role, so he can review every tool and
-- preview each role's menu ("View as"). Idempotent; does nothing if the account is absent.
-- Revert: delete from public.user_roles where role = 'admin' and user_id = (select id from auth.users where email = 'm.chaabani@enim.ac.ma');
insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role from auth.users where lower(email) = 'm.chaabani@enim.ac.ma'
on conflict (user_id, role) do nothing;
$msj368$], 'msj-368 repair: applied by hand in the SQL editor before this date');

do $$
declare n int; bad int;
begin
  select count(*) into n from supabase_migrations.schema_migrations;
  select count(*) into bad from supabase_migrations.schema_migrations
   where version !~ '^2026\d{4}0000\d\d$';
  if n <> (select b.n from msj368_before b) or bad <> 0 then
    raise exception 'MSJ-368: unexpected result (% rows, % not file versions). Rolled back.', n, bad;
  end if;
end $$;

commit;
