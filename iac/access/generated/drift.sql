-- GENERATED from iac/access/policy.json by scripts/access-policy.mjs (MSJ-366). Do not edit: run `npm run access:gen`.
-- Read-only. Lists every difference between this database and the policy; no row = no drift.
-- Returns counts only, never an e-mail address.
with desired_permissions (key, description, category, admin_only) as (values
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
), desired_grants (role, permission) as (values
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
  ('super_admin'::public.app_role, 'view_as.use')
)
select 'missing_permission' as kind, d.key as subject, null::text as detail
  from desired_permissions d left join public.iam_permissions p on p.key = d.key where p.key is null
union all
select 'permission_changed', d.key,
       concat_ws('; ',
         case when p.description is distinct from d.description then 'description' end,
         case when p.category is distinct from d.category then 'category' end,
         case when p.admin_only is distinct from d.admin_only then 'admin_only' end)
  from desired_permissions d join public.iam_permissions p on p.key = d.key
 where (p.description, p.category, p.admin_only) is distinct from (d.description, d.category, d.admin_only)
union all
select 'extra_permission', p.key, null from public.iam_permissions p
 where not exists (select 1 from desired_permissions d where d.key = p.key)
union all
select 'missing_grant', d.role::text, d.permission from desired_grants d
 where not exists (select 1 from public.iam_role_permissions rp where rp.role = d.role and rp.permission = d.permission)
union all
select 'extra_grant', rp.role::text, rp.permission from public.iam_role_permissions rp
 where not exists (select 1 from desired_grants d where d.role = rp.role and d.permission = rp.permission)
union all
select 'deprecated_role_holders', ur.role::text, count(*)::text from public.user_roles ur
 where ur.role in ('editor'::public.app_role, 'viewer'::public.app_role) group by ur.role
union all
select 'admin_not_allowlisted', ur.role::text, count(*)::text from public.user_roles ur
 where ur.role in ('super_admin'::public.app_role, 'admin'::public.app_role) and not private.is_admin_allowlisted(ur.user_id) group by ur.role
order by 1, 2, 3;
