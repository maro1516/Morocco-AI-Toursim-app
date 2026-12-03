-- Super admin: the only role that can grant or remove 'admin' and 'super_admin'.
-- Admins keep managing every other role. A super admin is also an admin (both rows are held).
create or replace function private.is_super_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_role('super_admin');
$$;
revoke all on function private.is_super_admin() from public;
grant execute on function private.is_super_admin() to authenticated;

-- A super admin always counts as an admin, even if the admin row is removed by mistake.
create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_role('admin') or private.has_role('super_admin');
$$;

drop policy if exists user_roles_insert on public.user_roles;
create policy user_roles_insert on public.user_roles for insert to authenticated
  with check (
    case when role in ('admin', 'super_admin') then (select private.is_super_admin())
         else (select private.is_admin()) end
  );

drop policy if exists user_roles_delete on public.user_roles;
create policy user_roles_delete on public.user_roles for delete to authenticated
  using (
    case when role in ('admin', 'super_admin') then (select private.is_super_admin())
         else (select private.is_admin()) end
  );

-- Never leave the platform without a super admin.
create or replace function private.keep_one_super_admin()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'super_admin'
     and not exists (select 1 from public.user_roles where role = 'super_admin' and user_id <> old.user_id) then
    raise exception 'The last super admin cannot be removed';
  end if;
  return old;
end $$;
drop trigger if exists keep_one_super_admin on public.user_roles;
create trigger keep_one_super_admin before delete on public.user_roles
  for each row execute function private.keep_one_super_admin();
