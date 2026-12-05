-- MSJ-291: IAM configuration in the backend.
-- Permissions are data: a catalogue (iam_permissions) and a role -> permission map (iam_role_permissions).
-- The app asks the database what the signed-in account may do (public.my_permissions()), and every
-- protected table checks private.has_permission(). Admin-only permissions can never be mapped to a
-- non-admin role (guard trigger), and admin / super_admin can only be held by allow-listed emails.
-- Owner request (4 Dec 2026): the only admin is m.chaabani@enim.ac.ma.

-- 1. Admin allow-list. Private schema: not exposed through the API. Changed only by a migration.
create table if not exists private.iam_admin_allowlist (
  email      text primary key check (email = lower(email)),
  note       text,
  created_at timestamptz not null default now()
);
insert into private.iam_admin_allowlist (email, note)
values ('m.chaabani@enim.ac.ma', 'Platform owner, sole admin (owner request 2026-12-04)')
on conflict (email) do nothing;

create or replace function private.is_admin_allowlisted(_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u join private.iam_admin_allowlist a on a.email = lower(u.email)
    where u.id = _user);
$$;
revoke all on function private.is_admin_allowlisted(uuid) from public;

-- 2. Catalogue and role map.
create table if not exists public.iam_permissions (
  key         text primary key check (key ~ '^[a-z_]+(\.[a-z_]+)+$'),
  description text not null,
  category    text not null default 'app',
  admin_only  boolean not null default false
);
create table if not exists public.iam_role_permissions (
  role       public.app_role not null,
  permission text not null references public.iam_permissions(key) on delete cascade,
  granted_by uuid references auth.users(id) on delete set null default auth.uid(),
  granted_at timestamptz not null default now(),
  primary key (role, permission)
);
create index if not exists iam_role_permissions_permission_idx on public.iam_role_permissions (permission);
create index if not exists iam_role_permissions_granted_by_idx on public.iam_role_permissions (granted_by);

insert into public.iam_permissions (key, description, category, admin_only) values
  ('admin.console',      'Open the admin console (users, bookings, applications)',            'admin',    true),
  ('admin.audit',        'Open the audit page',                                               'admin',    true),
  ('iam.read',           'See the IAM configuration (permissions, roles, environments)',      'admin',    true),
  ('iam.manage',         'Change which role holds which permission',                          'admin',    true),
  ('business_plan.read', 'Read the internal business plan and functional specification',     'internal', true),
  ('business_plan.edit', 'Edit the internal business plan',                                   'internal', true),
  ('view_as.use',        'View the app as another role (demo profiles, sample data)',         'internal', true),
  ('preview.features',   'Open prototype screens on sample data (eco-tourism, carbon offset)', 'internal', true)
on conflict (key) do update set description = excluded.description, category = excluded.category,
  admin_only = excluded.admin_only;

insert into public.iam_role_permissions (role, permission, granted_by)
select r.role, p.key, null
from public.iam_permissions p
cross join (values ('admin'::public.app_role), ('super_admin'::public.app_role)) as r(role)
on conflict (role, permission) do nothing;

-- 3. Checks used by RLS and by the app.
create or replace function private.has_permission(_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles ur
    join public.iam_role_permissions rp on rp.role = ur.role
    where ur.user_id = (select auth.uid()) and rp.permission = _key);
$$;
revoke all on function private.has_permission(text) from public;
grant execute on function private.has_permission(text) to authenticated;

create or replace function public.my_permissions()
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct rp.permission order by rp.permission), '{}')
  from public.user_roles ur
  join public.iam_role_permissions rp on rp.role = ur.role
  where ur.user_id = (select auth.uid());
$$;
revoke all on function public.my_permissions() from public, anon;
grant execute on function public.my_permissions() to authenticated;

-- 4. Guards.
-- An admin-only permission stays on admin roles, whoever edits the map.
create or replace function private.iam_role_permissions_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role not in ('admin', 'super_admin')
     and exists (select 1 from public.iam_permissions where key = new.permission and admin_only) then
    raise exception 'Permission % is admin-only and cannot be given to role %', new.permission, new.role;
  end if;
  return new;
end $$;
drop trigger if exists iam_role_permissions_guard on public.iam_role_permissions;
create trigger iam_role_permissions_guard before insert or update on public.iam_role_permissions
  for each row execute function private.iam_role_permissions_guard();

-- Admin and super admin go only to allow-listed emails (today: one account).
create or replace function private.admin_role_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role in ('admin', 'super_admin') and not private.is_admin_allowlisted(new.user_id) then
    raise exception 'Role % is reserved for allow-listed accounts', new.role;
  end if;
  return new;
end $$;
drop trigger if exists admin_role_guard on public.user_roles;
create trigger admin_role_guard before insert or update on public.user_roles
  for each row execute function private.admin_role_guard();

-- 5. The allow-listed owner gets admin + super_admin on sign-up, in every environment
-- (so a fresh preprod database bootstraps itself), and now if the account already exists.
create or replace function private.grant_allowlisted_admin()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.is_admin_allowlisted(new.id) then
    insert into public.user_roles (user_id, role)
    values (new.id, 'super_admin'), (new.id, 'admin')
    on conflict (user_id, role) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created_admin on auth.users;
create trigger on_auth_user_created_admin
  after insert on auth.users for each row execute function private.grant_allowlisted_admin();

insert into public.user_roles (user_id, role)
select u.id, r.role
from auth.users u
join private.iam_admin_allowlist a on a.email = lower(u.email)
cross join (values ('super_admin'::public.app_role), ('admin'::public.app_role)) as r(role)
on conflict (user_id, role) do nothing;

-- Anyone else holding admin today loses it (none on 2026-12-04; kept idempotent for other environments).
-- The last-super-admin guard is satisfied by the owner's rows inserted just above.
delete from public.user_roles ur
where ur.role in ('admin', 'super_admin') and not private.is_admin_allowlisted(ur.user_id);

-- 6. RLS: admins read the IAM config; only holders of iam.manage change it.
alter table public.iam_permissions enable row level security;
alter table public.iam_role_permissions enable row level security;

drop policy if exists iam_permissions_select on public.iam_permissions;
create policy iam_permissions_select on public.iam_permissions for select to authenticated
  using ((select private.has_permission('iam.read')));
drop policy if exists iam_role_permissions_select on public.iam_role_permissions;
create policy iam_role_permissions_select on public.iam_role_permissions for select to authenticated
  using ((select private.has_permission('iam.read')));
drop policy if exists iam_role_permissions_insert on public.iam_role_permissions;
create policy iam_role_permissions_insert on public.iam_role_permissions for insert to authenticated
  with check ((select private.has_permission('iam.manage')));
drop policy if exists iam_role_permissions_delete on public.iam_role_permissions;
create policy iam_role_permissions_delete on public.iam_role_permissions for delete to authenticated
  using ((select private.has_permission('iam.manage'))
         -- never lock the platform out: the admin role keeps iam.manage
         and not (role = 'admin' and permission = 'iam.manage'));

revoke all on public.iam_permissions, public.iam_role_permissions from anon;
grant select on public.iam_permissions to authenticated;
grant select, insert, delete on public.iam_role_permissions to authenticated;

-- Admin list for the IAM screen (emails of admin holders only, admins only).
create or replace function public.iam_admins()
returns table (email text, roles text[]) language sql stable security definer set search_path = '' as $$
  select u.email::text, array_agg(ur.role::text order by ur.role::text)
  from public.user_roles ur join auth.users u on u.id = ur.user_id
  where ur.role in ('admin', 'super_admin') and private.has_permission('iam.read')
  group by u.email;
$$;
revoke all on function public.iam_admins() from public, anon;
grant execute on function public.iam_admins() to authenticated;
