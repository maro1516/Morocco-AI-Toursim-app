-- NOT APPLIED BY THE AGENT: raising privileges needs the owner. Marouane runs it in the Supabase SQL editor.
-- The platform owner's account gets the admin role, so he can review every tool and
-- preview each role's menu ("View as"). Idempotent; does nothing if the account is absent.
-- Revert: delete from public.user_roles where role = 'admin' and user_id = (select id from auth.users where email = 'm.chaabani@enim.ac.ma');
insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role from auth.users where lower(email) = 'm.chaabani@enim.ac.ma'
on conflict (user_id, role) do nothing;
