-- GENERATED from iac/access/policy.json by scripts/access-policy.mjs (MSJ-366). Do not edit: run `npm run access:gen`.
-- Makes the IAM catalogue and the role -> permission map match the policy. Idempotent: running it
-- twice changes nothing the second time. Run as the database owner (SQL Editor or psql), preprod first.
-- Production: only with Marouane's approval (docs/runbooks/access-policy.md, MSJ-368 process).
-- Not touched: who holds which role (user_roles, memberships) and the admin allow-list.
begin;

-- 1. Catalogue: add or update every permission of the policy.
insert into public.iam_permissions (key, description, category, admin_only) values
  ('admin.audit', 'Open the audit page', 'admin', true),
  ('admin.console', 'Open the admin console (users, bookings, applications)', 'admin', true),
  ('business_plan.edit', 'Edit the internal business plan', 'internal', true),
  ('business_plan.read', 'Read the internal business plan and functional specification', 'internal', true),
  ('iam.manage', 'Change which role holds which permission', 'admin', true),
  ('iam.read', 'See the IAM configuration (permissions, roles, environments)', 'admin', true),
  ('leads.read_all', 'See every lead and contact log, including data requests and unrouted mail', 'support', true),
  ('preview.features', 'Open prototype screens on sample data (eco-tourism, carbon offset)', 'internal', true),
  ('support.manage', 'Add or remove commercial and guide support agents', 'support', true),
  ('view_as.use', 'View the app as another role (demo profiles, sample data)', 'internal', true)
on conflict (key) do update set description = excluded.description, category = excluded.category,
  admin_only = excluded.admin_only;

-- 2. Role map: exactly the grants of the policy.
create temp table _access_desired (role public.app_role, permission text) on commit drop;
insert into _access_desired (role, permission) values
  ('admin'::public.app_role, 'admin.audit'),
  ('admin'::public.app_role, 'admin.console'),
  ('admin'::public.app_role, 'business_plan.edit'),
  ('admin'::public.app_role, 'business_plan.read'),
  ('admin'::public.app_role, 'iam.manage'),
  ('admin'::public.app_role, 'iam.read'),
  ('admin'::public.app_role, 'leads.read_all'),
  ('admin'::public.app_role, 'preview.features'),
  ('admin'::public.app_role, 'support.manage'),
  ('admin'::public.app_role, 'view_as.use'),
  ('super_admin'::public.app_role, 'admin.audit'),
  ('super_admin'::public.app_role, 'admin.console'),
  ('super_admin'::public.app_role, 'business_plan.edit'),
  ('super_admin'::public.app_role, 'business_plan.read'),
  ('super_admin'::public.app_role, 'iam.manage'),
  ('super_admin'::public.app_role, 'iam.read'),
  ('super_admin'::public.app_role, 'leads.read_all'),
  ('super_admin'::public.app_role, 'preview.features'),
  ('super_admin'::public.app_role, 'support.manage'),
  ('super_admin'::public.app_role, 'view_as.use');

delete from public.iam_role_permissions rp
where not exists (select 1 from _access_desired d where d.role = rp.role and d.permission = rp.permission);

insert into public.iam_role_permissions (role, permission, granted_by)
select role, permission, null from _access_desired
on conflict (role, permission) do nothing;

-- 3. Permissions in the database but not in the policy are kept (other tables may reference them)
-- but no role holds them any more. Reported so someone adds them to the policy or drops them in a migration.
do $$
declare k text;
begin
  for k in select key from public.iam_permissions where key not in ('admin.audit', 'admin.console', 'business_plan.edit', 'business_plan.read', 'iam.manage', 'iam.read', 'leads.read_all', 'preview.features', 'support.manage', 'view_as.use') order by key loop
    raise notice 'MSJ-366: permission % is not in policy.json; no role holds it now', k;
  end loop;
end $$;

commit;
