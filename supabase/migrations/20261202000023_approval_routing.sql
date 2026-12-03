-- MSJ-218 (Perk benchmark): multi-level approval routing, bulk decisions, an approval queue.
-- Routing is decided by the database, never by the browser:
--   not compliant, or no manager assigned      -> finance only
--   amount under the company's MAD limit        -> manager only
--   at or above the limit, or not in MAD        -> manager, then finance
-- A decision moves the claim along; it is written to the audit log and notifies the owner.

-- ---------- Who approves: a manager per employee ----------
alter table public.profiles
  add column if not exists manager_id uuid references auth.users(id) on delete set null;
alter table public.profiles drop constraint if exists profiles_manager_not_self;
alter table public.profiles add constraint profiles_manager_not_self
  check (manager_id is null or manager_id <> id);
create index if not exists profiles_manager_idx on public.profiles(manager_id);

-- Employees must not be able to pick their own approver: only set_approval_manager() may change it.
create or replace function private.profiles_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is null or private.is_admin() then return new; end if;
  if new.id <> old.id
     or new.email is distinct from old.email
     or new.company_id is distinct from old.company_id then
    raise exception 'Only an administrator can change email or company';
  end if;
  if new.manager_id is distinct from old.manager_id
     and current_setting('app.approval_decision', true) is distinct from 'on' then
    raise exception 'Only a finance manager can assign an approver';
  end if;
  return new;
end $$;

-- ---------- Company rules: the amount (MAD) above which a manager is not enough ----------
create table if not exists public.company_approval_rules (
  company_id    uuid primary key references public.companies(id) on delete cascade,
  manager_limit numeric(12,2) not null default 500 check (manager_limit >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger company_approval_rules_touch before update on public.company_approval_rules
  for each row execute function private.touch_updated_at();
alter table public.company_approval_rules enable row level security;
create policy approval_rules_select on public.company_approval_rules for select to authenticated
  using (company_id = (select private.current_company_id()) or (select private.is_admin()));
create policy approval_rules_insert on public.company_approval_rules for insert to authenticated
  with check ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'));
create policy approval_rules_update on public.company_approval_rules for update to authenticated
  using ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'))
  with check ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'));

-- ---------- Claims: where each pending claim is waiting ----------
alter table public.expenses
  add column if not exists approval_path text not null default 'manager'
    check (approval_path in ('manager', 'finance', 'manager_finance')),
  add column if not exists approval_step text check (approval_step in ('manager', 'finance')),
  add column if not exists approver_id uuid references auth.users(id) on delete set null;
alter table public.expenses drop constraint if exists expenses_approval_state_chk;
alter table public.expenses add constraint expenses_approval_state_chk check (
  (status = 'pending' or (approval_step is null and approver_id is null))
  and (approval_step is distinct from 'manager' or approver_id is not null)
  and (approval_step is distinct from 'finance' or approver_id is null)
);
create index if not exists expenses_approver_pending_idx on public.expenses(approver_id) where status = 'pending';

-- Only the system (routing and the decision functions below) moves a claim through its approval stages.
create or replace function private.expenses_guard()
returns trigger language plpgsql set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null or private.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.user_id := me;
    new.company_id := private.current_company_id();
    new.status := 'pending';
    return new;
  end if;
  if current_setting('app.approval_decision', true) = 'on' then return new; end if;
  if (new.approval_path, new.approval_step, new.approver_id)
     is distinct from (old.approval_path, old.approval_step, old.approver_id) then
    raise exception 'Approval routing is set by the system';
  end if;
  if old.user_id <> me and private.is_company_role(old.company_id, 'finance_manager') then
    if (new.user_id, new.company_id, new.amount, new.currency, new.category, new.merchant,
        new.expense_date, new.is_compliant, new.receipt_path, new.tax_amount)
       is distinct from
       (old.user_id, old.company_id, old.amount, old.currency, old.category, old.merchant,
        old.expense_date, old.is_compliant, old.receipt_path, old.tax_amount) then
      raise exception 'Finance managers may only change the status of a claim';
    end if;
    return new;
  end if;
  if old.user_id <> me then raise exception 'Not your expense'; end if;
  if old.status <> 'pending' then raise exception 'Only pending expenses can be edited'; end if;
  if new.status <> old.status or new.user_id <> old.user_id
     or new.company_id is distinct from old.company_id then
    raise exception 'You cannot change the status or owner of your own claim';
  end if;
  return new;
end $$;

-- Runs after the compliance check (trigger names sort in that order) and decides the route.
create or replace function private.expenses_route()
returns trigger language plpgsql security definer set search_path = '' as $$
declare limit_mad numeric(12,2); mgr uuid;
begin
  if new.status <> 'pending' then
    new.approval_step := null; new.approver_id := null; return new;
  end if;
  -- Same inputs (a decision moved the claim on): keep the stage it is waiting at.
  if tg_op = 'UPDATE' and (new.amount, new.currency, new.is_compliant, new.user_id, new.company_id)
       is not distinct from (old.amount, old.currency, old.is_compliant, old.user_id, old.company_id) then
    return new;
  end if;
  if new.company_id is null then   -- personal expense: no company approval
    new.approval_path := 'manager'; new.approval_step := null; new.approver_id := null; return new;
  end if;
  select coalesce((select manager_limit from public.company_approval_rules where company_id = new.company_id), 500)
    into limit_mad;
  select manager_id into mgr from public.profiles where id = new.user_id;
  if not new.is_compliant or mgr is null then
    new.approval_path := 'finance';
  elsif new.currency <> 'MAD' or new.amount >= limit_mad then
    new.approval_path := 'manager_finance';   -- no FX rates in the database: be conservative
  else
    new.approval_path := 'manager';
  end if;
  if new.approval_path = 'finance' then
    new.approval_step := 'finance'; new.approver_id := null;
  else
    new.approval_step := 'manager'; new.approver_id := mgr;
  end if;
  return new;
end $$;
revoke execute on function private.expenses_route() from public;
drop trigger if exists expenses_route on public.expenses;
create trigger expenses_route before insert or update on public.expenses
  for each row execute function private.expenses_route();

-- Rows that were pending before this migration get a route now.
update public.expenses set amount = amount where status = 'pending';

-- ---------- Visibility: a manager sees the claims of the people they approve ----------
create or replace function private.is_manager_of(_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = _user and manager_id = (select auth.uid()));
$$;
grant execute on function private.is_manager_of(uuid) to authenticated;

drop policy if exists expenses_select on public.expenses;
create policy expenses_select on public.expenses for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin())
         or private.is_company_role(company_id, 'finance_manager')
         or (select private.is_manager_of(user_id)));

-- What the signed-in person can decide right now. Security invoker: expenses RLS still applies.
create or replace view public.approval_queue with (security_invoker = true) as
  select * from public.expenses
  where status = 'pending'
    and user_id <> (select auth.uid())
    and ((approval_step = 'manager' and approver_id = (select auth.uid()))
         or (approval_step = 'finance' and private.is_company_role(company_id, 'finance_manager')));
revoke all on public.approval_queue from anon;
grant select on public.approval_queue to authenticated;

-- ---------- Decisions: one place decides, RPCs are the only way in ----------
create or replace function private.can_decide_expense(e public.expenses, me uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select me is not null
     and e.status = 'pending'
     and e.user_id <> me
     and ((e.approval_step = 'manager' and e.approver_id = me)
          or (e.approval_step = 'finance' and private.is_company_role(e.company_id, 'finance_manager')));
$$;

create or replace function private.apply_expense_decision(e public.expenses, p_approve boolean)
returns public.expenses language plpgsql security definer set search_path = '' as $$
declare r public.expenses;
begin
  if not p_approve then
    update public.expenses set status = 'rejected', approval_step = null, approver_id = null
     where id = e.id returning * into r;
  elsif e.approval_step = 'manager' and e.approval_path = 'manager_finance' then
    update public.expenses set approval_step = 'finance', approver_id = null
     where id = e.id returning * into r;
  else
    update public.expenses set status = 'approved', approval_step = null, approver_id = null
     where id = e.id returning * into r;
  end if;
  insert into public.audit_logs (action, details, status) values (
    case when p_approve then 'expense.approve' else 'expense.reject' end,
    format('expense %s, %s %s, stage %s, path %s', e.id, e.amount, e.currency, e.approval_step, e.approval_path),
    'success');
  return r;
end $$;
revoke execute on function private.apply_expense_decision(public.expenses, boolean) from public;
revoke execute on function private.can_decide_expense(public.expenses, uuid) from public;

create or replace function public.decide_expense(p_id uuid, p_approve boolean)
returns public.expenses language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); e public.expenses; r public.expenses;
begin
  select * into e from public.expenses where id = p_id for update;
  if not found or not private.can_decide_expense(e, me) then
    raise exception 'You cannot decide this claim' using errcode = '42501';
  end if;
  perform set_config('app.approval_decision', 'on', true);
  r := private.apply_expense_decision(e, p_approve);
  perform set_config('app.approval_decision', 'off', true);
  return r;
end $$;

-- Bulk: decides only the claims this person may decide; everything else is skipped, not an error.
create or replace function public.decide_expenses(p_ids uuid[], p_approve boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); e public.expenses; done int := 0; asked int;
begin
  if p_ids is null or cardinality(p_ids) = 0 then return jsonb_build_object('decided', 0, 'skipped', 0); end if;
  if cardinality(p_ids) > 200 then raise exception 'Decide at most 200 claims at once'; end if;
  select count(distinct x) into asked from unnest(p_ids) as x;
  perform set_config('app.approval_decision', 'on', true);
  for e in select * from public.expenses where id = any(p_ids) order by created_at for update loop
    if private.can_decide_expense(e, me) then
      perform private.apply_expense_decision(e, p_approve);
      done := done + 1;
    end if;
  end loop;
  perform set_config('app.approval_decision', 'off', true);
  return jsonb_build_object('decided', done, 'skipped', asked - done);
end $$;

-- Finance managers name each employee's approver. The manager must sit in the same company.
create or replace function public.set_approval_manager(p_user uuid, p_manager uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare target_company uuid;
begin
  select company_id into target_company from public.profiles where id = p_user;
  if target_company is null then raise exception 'That person is not in a company'; end if;
  if not (private.is_admin() or private.is_company_role(target_company, 'finance_manager')) then
    raise exception 'Only finance managers can assign approvers' using errcode = '42501';
  end if;
  if p_manager is not null and not exists (
       select 1 from public.profiles where id = p_manager and company_id = target_company) then
    raise exception 'The approver must belong to the same company';
  end if;
  perform set_config('app.approval_decision', 'on', true);
  update public.profiles set manager_id = p_manager where id = p_user;
  if p_manager is null then
    -- No approver left: their waiting claims go straight to finance.
    update public.expenses set approval_path = 'finance', approval_step = 'finance', approver_id = null
     where user_id = p_user and status = 'pending' and approval_step = 'manager';
  else
    update public.expenses set approver_id = p_manager
     where user_id = p_user and status = 'pending' and approval_step = 'manager';
  end if;
  perform set_config('app.approval_decision', 'off', true);
end $$;

revoke execute on function public.decide_expense(uuid, boolean)            from public, anon;
revoke execute on function public.decide_expenses(uuid[], boolean)         from public, anon;
revoke execute on function public.set_approval_manager(uuid, uuid)         from public, anon;
grant  execute on function public.decide_expense(uuid, boolean)            to authenticated;
grant  execute on function public.decide_expenses(uuid[], boolean)         to authenticated;
grant  execute on function public.set_approval_manager(uuid, uuid)         to authenticated;
