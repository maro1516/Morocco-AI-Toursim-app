-- Owner request in chat (2 Dec 2026): m.chaabani@enim.ac.ma is super admin and admin.
-- Idempotent; does nothing if the account is absent.
-- Revert (as another super admin): delete from public.user_roles where role in ('admin','super_admin')
--   and user_id = (select id from auth.users where lower(email) = 'm.chaabani@enim.ac.ma');
insert into public.user_roles (user_id, role)
select u.id, r.role
from auth.users u cross join (values ('super_admin'::public.app_role), ('admin'::public.app_role)) as r(role)
where lower(u.email) = 'm.chaabani@enim.ac.ma'
on conflict (user_id, role) do nothing;
