-- MSJ-226 (Perk benchmark): second factor (TOTP) required for admin, super admin and finance rights.
-- Supabase Auth puts the session's assurance level in the JWT claim `aal` (aal1 = password only, aal2 = with a second
-- factor). Once enforcement is on, every admin and finance check in RLS and in the RPCs is false for an aal1 session,
-- so the admin console and finance actions are unreachable without the second factor. Ordinary rights are unchanged.
-- Safe rollout: enforcement starts OFF and can only be switched on by an admin whose own session is aal2, so the
-- person switching it on has proven they can pass it. Recovery: docs/runbooks/mfa-recovery.md.
-- Passkeys: Supabase Auth offers TOTP and phone factors, not passkeys (checked 2026-12-05); see the runbook.

create table if not exists private.security_settings (
  key        text primary key check (key in ('mfa_required_for_privileged')),
  enabled    boolean not null default false,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
insert into private.security_settings (key, enabled) values ('mfa_required_for_privileged', false) on conflict do nothing;

/** The current session passed a second factor. */
create or replace function private.session_is_aal2()
returns boolean language sql stable set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2';
$$;

/** Privileged rights are usable: enforcement off, or this session passed a second factor. No auth (cron, service) is not gated. */
create or replace function private.privileged_mfa_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is null
      or private.session_is_aal2()
      or not coalesce((select enabled from private.security_settings where key = 'mfa_required_for_privileged'), false);
$$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select (private.has_role('admin') or private.has_role('super_admin')) and private.privileged_mfa_ok();
$$;

create or replace function private.is_super_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_role('super_admin') and private.privileged_mfa_ok();
$$;

create or replace function private.is_company_role(_company uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select _company is not null
     and _company = private.current_company_id()
     and private.has_role(_role)
     and (_role <> 'finance_manager' or private.privileged_mfa_ok());
$$;

/** For the UI: is enforcement on, and does this session meet it? */
create or replace function public.mfa_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'required', coalesce((select enabled from private.security_settings where key = 'mfa_required_for_privileged'), false),
    'aal2', private.session_is_aal2(),
    'privileged', private.has_role('admin') or private.has_role('super_admin') or private.has_role('finance_manager'));
$$;
revoke all on function public.mfa_status() from public, anon;
grant execute on function public.mfa_status() to authenticated;

/** Admin switch. Turning it on (or off) needs an admin session that has itself passed a second factor. */
create or replace function public.set_mfa_enforcement(_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (private.has_role('admin') or private.has_role('super_admin')) then
    raise exception 'Only an administrator can change this';
  end if;
  if not private.session_is_aal2() then
    raise exception 'Sign in with your second factor first, so you cannot lock yourself out';
  end if;
  update private.security_settings set enabled = coalesce(_on, false), updated_by = (select auth.uid()), updated_at = now()
   where key = 'mfa_required_for_privileged';
  insert into public.audit_logs (action, details, status) values ('security.mfa_enforcement', case when _on then 'on' else 'off' end, 'success');
end $$;
revoke all on function public.set_mfa_enforcement(boolean) from public, anon;
grant execute on function public.set_mfa_enforcement(boolean) to authenticated;
