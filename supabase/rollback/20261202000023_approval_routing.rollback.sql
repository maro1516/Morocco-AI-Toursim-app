-- ROLLBACK for migration 20261202000023_approval_routing (MSJ-218).
-- Restores the definitions that were live on 2026-12-02 before the migration was applied
-- (read from production pg_proc / pg_policies). Run only if the migration must be undone.
-- Data note: approval routing columns on expenses are dropped, so any claim routing state
-- written since the migration is lost. Claims themselves (status, amounts) are kept.
begin;

-- 0. The policy depends on private.is_manager_of(), so restore it first
-- 3. Restore the live expenses_select policy (without the manager clause)
drop policy if exists expenses_select on public.expenses;
create policy expenses_select on public.expenses for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin())
         or private.is_company_role(company_id, 'finance_manager'::app_role));

-- 1. Reading and deciding paths (nothing depends on them after this)
drop view if exists public.approval_queue;
drop function if exists public.decide_expense(uuid, boolean);
drop function if exists public.decide_expenses(uuid[], boolean);
drop function if exists public.set_approval_manager(uuid, uuid);
drop function if exists private.apply_expense_decision(public.expenses, boolean);
drop function if exists private.can_decide_expense(public.expenses, uuid);
drop function if exists private.is_manager_of(uuid);

-- 2. Routing trigger and its function
drop trigger if exists expenses_route on public.expenses;
drop function if exists private.expenses_route();


-- 4. Restore the live expenses_guard (before approval routing)
create or replace function private.expenses_guard()
returns trigger language plpgsql set search_path = '' as $function$
declare me uuid := (select auth.uid());
begin
  if me is null or private.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.user_id := me;
    new.company_id := private.current_company_id();
    new.status := 'pending';
    return new;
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
end $function$;

-- 5. Restore the live profiles_guard (before manager assignment)
create or replace function private.profiles_guard()
returns trigger language plpgsql set search_path = '' as $function$
begin
  if (select auth.uid()) is null or private.is_admin() then return new; end if;
  if new.id <> old.id
     or new.email is distinct from old.email
     or new.company_id is distinct from old.company_id then
    raise exception 'Only an administrator can change email or company';
  end if;
  return new;
end $function$;

-- 6. Company rules table
drop table if exists public.company_approval_rules;

-- 7. Expense routing columns and their check constraint
alter table public.expenses drop constraint if exists expenses_approval_state_chk;
drop index if exists public.expenses_approver_pending_idx;
alter table public.expenses
  drop column if exists approver_id,
  drop column if exists approval_step,
  drop column if exists approval_path;

-- 8. Manager column on profiles
drop index if exists public.profiles_manager_idx;
alter table public.profiles drop constraint if exists profiles_manager_not_self;
alter table public.profiles drop column if exists manager_id;

commit;
