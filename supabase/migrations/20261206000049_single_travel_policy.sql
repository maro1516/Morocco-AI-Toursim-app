-- MSJ-367 (epic MSJ-359, step 2 of the data-model plan): one source for travel policy.
-- Before: the company policy lived in travel_policies (Spend screen) and per-group caps in policy_groups
-- (Company tools), and expenses_policy_check read both. Now the company policy is the company's default
-- policy group: an employee is checked against their group, otherwise the company's default group.
-- travel_policies stays (read-only, no write policy) until the cleanup step MSJ-375 drops it.
-- Revert: recreate the travel_policies write policies from 001 and expenses_policy_check from 040,
--         drop column policy_groups.is_default (the copied default groups can stay or be deleted).

-- ---------- 1. Default group per company ----------
alter table public.policy_groups add column if not exists is_default boolean not null default false;
create unique index if not exists policy_groups_one_default_uidx on public.policy_groups (company_id) where is_default;
comment on column public.policy_groups.is_default is
  'MSJ-367: the company policy. Applies to employees with no group. At most one per company.';

-- ---------- 2. Copy each company's latest travel_policies row into its default group ----------
insert into public.policy_groups (company_id, name, max_hotel_price_per_night, max_flight_price, allowed_categories, is_default, created_at)
select distinct on (tp.company_id)
       tp.company_id,
       case when exists (select 1 from public.policy_groups g where g.company_id = tp.company_id and g.name = 'Company policy')
            then 'Company policy (default)' else 'Company policy' end,
       tp.max_hotel_price_per_night, tp.max_flight_price, tp.allowed_categories, true, tp.created_at
from public.travel_policies tp
where not exists (select 1 from public.policy_groups g where g.company_id = tp.company_id and g.is_default)
order by tp.company_id, tp.created_at desc;

-- ---------- 3. Policy check reads policy_groups only ----------
create or replace function private.expenses_policy_check()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  g public.policy_groups;
  cat text := private.policy_category(new.category);
begin
  -- The employee's own group (same company) wins; otherwise the company's default group.
  select pg.* into g from public.profiles pr join public.policy_groups pg on pg.id = pr.policy_group_id
   where pr.id = new.user_id and pg.company_id = new.company_id;
  if not found then
    select * into g from public.policy_groups where company_id = new.company_id and is_default;
  end if;

  if g.id is null then
    new.is_compliant := true;            -- no group and no company policy: nothing to break
  else
    new.is_compliant :=
      (cardinality(g.allowed_categories) = 0 or cat = any (g.allowed_categories))
      and not (cat = 'Hotel'  and new.amount > g.max_hotel_price_per_night)
      and not (cat = 'Flight' and new.amount > g.max_flight_price);
  end if;

  if new.company_id is not null and (private.blocked_property(new.company_id, new.merchant)).id is not null then
    new.is_compliant := false;
  end if;
  return new;
end $$;

-- ---------- 4. Nothing writes travel_policies any more ----------
drop policy if exists policies_insert on public.travel_policies;
drop policy if exists policies_update on public.travel_policies;
drop policy if exists policies_delete on public.travel_policies;
comment on table public.travel_policies is 'Retired by MSJ-367: read-only copy, replaced by policy_groups.is_default. Dropped in MSJ-375.';
