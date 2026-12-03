-- MSJ-40 (S2-11) company onboarding: an admin creates a company and invites people by email with a role.
-- People who already have an account are linked at once; new people are linked when they sign up with
-- that email (the invite email itself is sent by the `account` Edge Function, admins only).
create table public.company_invites (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies(id) on delete cascade,
  email       text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  role        public.app_role not null check (role in ('employee', 'finance_manager', 'travel_manager')),
  invited_by  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  accepted_at timestamptz
);
create index company_invites_email_idx on public.company_invites(email) where accepted_at is null;
create index company_invites_company_idx on public.company_invites(company_id);
create index company_invites_invited_by_idx on public.company_invites(invited_by);
alter table public.company_invites enable row level security;
create policy company_invites_admin on public.company_invites for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, insert, update, delete on public.company_invites to authenticated;

-- Links a user to the company of an invite and grants its role.
create or replace function private.accept_invite(_user uuid, _invite public.company_invites)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set company_id = _invite.company_id where id = _user;
  insert into public.user_roles (user_id, role) values (_user, _invite.role) on conflict do nothing;
  update public.company_invites set accepted_at = now() where id = _invite.id;
end $$;
revoke execute on function private.accept_invite(uuid, public.company_invites) from public;

-- New sign-up with an invited email: runs after handle_new_user (trigger names fire alphabetically).
create or replace function private.apply_company_invite()
returns trigger language plpgsql security definer set search_path = '' as $$
declare inv public.company_invites;
begin
  select * into inv from public.company_invites
   where email = lower(new.email) and accepted_at is null order by created_at desc limit 1;
  if found then perform private.accept_invite(new.id, inv); end if;
  return new;
end $$;
create trigger on_auth_user_zz_invite
  after insert on auth.users for each row execute function private.apply_company_invite();

-- Admin: create a company.
create or replace function public.admin_create_company(p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  insert into public.companies(name) values (left(trim(p_name), 200)) returning id into c;
  return c;
end $$;

-- Admin: invite by email. Returns 'linked' when the account exists (done now), 'invited' otherwise.
create or replace function public.admin_invite_to_company(p_company uuid, p_email text, p_role public.app_role)
returns text language plpgsql security definer set search_path = '' as $$
declare e text := lower(trim(p_email)); inv public.company_invites; u uuid;
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  insert into public.company_invites(company_id, email, role) values (p_company, e, p_role) returning * into inv;
  select id into u from auth.users where lower(email) = e limit 1;
  if u is not null then perform private.accept_invite(u, inv); return 'linked'; end if;
  return 'invited';
end $$;

-- Admin: companies with member and pending-invite counts.
create or replace function public.admin_companies()
returns table (id uuid, name text, members bigint, pending_invites bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  return query select c.id, c.name,
    (select count(*) from public.profiles p where p.company_id = c.id),
    (select count(*) from public.company_invites i where i.company_id = c.id and i.accepted_at is null),
    c.created_at
  from public.companies c order by c.created_at desc;
end $$;

revoke execute on function public.admin_create_company(text), public.admin_invite_to_company(uuid, text, public.app_role),
  public.admin_companies() from public, anon;
grant execute on function public.admin_create_company(text), public.admin_invite_to_company(uuid, text, public.app_role),
  public.admin_companies() to authenticated;
