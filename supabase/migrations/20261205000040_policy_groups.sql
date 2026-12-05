-- MSJ-219 (Perk benchmark): travel policy per employee group, plus a company block list of properties.
-- Rules live in the database:
--   * an employee in a group is checked against the group's caps and categories, otherwise the company policy;
--   * a claim at a blocked property is out of policy;
--   * a hotel booking request for a blocked property is refused with a clear message.
-- Only travel managers, finance managers and admins manage groups and the block list; employees cannot pick their group.

create table if not exists public.policy_groups (
  id                        uuid primary key default gen_random_uuid(),
  company_id                uuid not null references public.companies(id) on delete cascade,
  name                      text not null check (char_length(btrim(name)) between 1 and 80),
  max_hotel_price_per_night numeric(12,2) not null check (max_hotel_price_per_night >= 0),
  max_flight_price          numeric(12,2) not null check (max_flight_price >= 0),
  allowed_categories        text[] not null default '{}',
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  unique (company_id, name)
);
create index if not exists policy_groups_company_idx on public.policy_groups(company_id);
create trigger policy_groups_touch before update on public.policy_groups
  for each row execute function private.touch_updated_at();

alter table public.profiles
  add column if not exists policy_group_id uuid references public.policy_groups(id) on delete set null;

create table if not exists public.blocked_properties (
  id         uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 2 and 200),
  reason     text not null default '' check (char_length(reason) <= 300),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists blocked_properties_company_idx on public.blocked_properties(company_id);

-- ---------- Who manages policy ----------
create or replace function private.is_policy_manager(_company uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin()
      or private.is_company_role(_company, 'travel_manager')
      or private.is_company_role(_company, 'finance_manager');
$$;

alter table public.policy_groups enable row level security;
create policy policy_groups_select on public.policy_groups for select to authenticated
  using (company_id = (select private.current_company_id()) or (select private.is_admin()));
create policy policy_groups_insert on public.policy_groups for insert to authenticated
  with check (private.is_policy_manager(company_id));
create policy policy_groups_update on public.policy_groups for update to authenticated
  using (private.is_policy_manager(company_id)) with check (private.is_policy_manager(company_id));
create policy policy_groups_delete on public.policy_groups for delete to authenticated
  using (private.is_policy_manager(company_id));

alter table public.blocked_properties enable row level security;
create policy blocked_properties_select on public.blocked_properties for select to authenticated
  using (company_id = (select private.current_company_id()) or (select private.is_admin()));
create policy blocked_properties_insert on public.blocked_properties for insert to authenticated
  with check (private.is_policy_manager(company_id));
create policy blocked_properties_delete on public.blocked_properties for delete to authenticated
  using (private.is_policy_manager(company_id));

-- ---------- Employees cannot choose their own group ----------
create or replace function private.profiles_policy_group_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.policy_group_id is not distinct from old.policy_group_id then return new; end if;
  -- The group was deleted (foreign key sets null): the employee goes back to the company policy.
  if new.policy_group_id is null
     and not exists (select 1 from public.policy_groups where id = old.policy_group_id) then return new; end if;
  if (select auth.uid()) is null or private.is_admin()
     or current_setting('app.policy_group_set', true) = 'on' then return new; end if;
  raise exception 'Only a travel or finance manager can change a policy group';
end $$;
drop trigger if exists profiles_policy_group_guard on public.profiles;
create trigger profiles_policy_group_guard before update on public.profiles
  for each row execute function private.profiles_policy_group_guard();

create or replace function public.set_policy_group(_user uuid, _group uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare co uuid;
begin
  select company_id into co from public.profiles where id = _user;
  if co is null or not private.is_policy_manager(co) then
    raise exception 'Only a travel or finance manager of this company can assign a policy group';
  end if;
  if _group is not null and not exists (select 1 from public.policy_groups where id = _group and company_id = co) then
    raise exception 'The policy group must belong to the same company';
  end if;
  perform set_config('app.policy_group_set', 'on', true);
  update public.profiles set policy_group_id = _group where id = _user;
  perform set_config('app.policy_group_set', '', true);
  insert into public.audit_logs (action, details, status, company_id)
    values ('policy_group.assign', format('user %s → group %s', _user, coalesce(_group::text, 'company default')), 'success', co);
end $$;
revoke all on function public.set_policy_group(uuid, uuid) from public, anon;
grant execute on function public.set_policy_group(uuid, uuid) to authenticated;

-- ---------- Matching a property name against the block list ----------
create or replace function private.norm_property(_name text)
returns text language sql immutable set search_path = '' as $$
  select lower(btrim(regexp_replace(coalesce(_name, ''), '\s+', ' ', 'g')));
$$;

/** The block-list entry a property name hits for a company, or null. Contains-match both ways on normalised names. */
create or replace function private.blocked_property(_company uuid, _name text)
returns public.blocked_properties language sql stable security definer set search_path = '' as $$
  select b.* from public.blocked_properties b
   where b.company_id = _company
     and char_length(private.norm_property(_name)) >= 2
     and (position(private.norm_property(b.name) in private.norm_property(_name)) > 0)
   order by char_length(b.name) desc
   limit 1;
$$;

/** For the UI: is this property blocked for my company? Returns the reason, or null. */
create or replace function public.check_blocked_property(_name text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(b.reason, ''), 'Blocked by your company')
    from private.blocked_property(private.current_company_id(), _name) b
   where b.id is not null;
$$;
revoke all on function public.check_blocked_property(text) from public, anon;
grant execute on function public.check_blocked_property(text) to authenticated;

-- ---------- Policy check: the employee's group first, then the company policy; block list always ----------
create or replace function private.expenses_policy_check()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  p_hotel numeric; p_flight numeric; p_cats text[];
  g public.policy_groups;
  p public.travel_policies;
  cat text := private.policy_category(new.category);
begin
  select pg.* into g from public.profiles pr join public.policy_groups pg on pg.id = pr.policy_group_id
   where pr.id = new.user_id and pg.company_id = new.company_id;
  if found then
    p_hotel := g.max_hotel_price_per_night; p_flight := g.max_flight_price; p_cats := g.allowed_categories;
  else
    select * into p from public.travel_policies
     where company_id = new.company_id order by created_at desc limit 1;
    if found then
      p_hotel := p.max_hotel_price_per_night; p_flight := p.max_flight_price; p_cats := p.allowed_categories;
    end if;
  end if;

  if p_hotel is null then
    new.is_compliant := true;            -- no group and no company policy: nothing to break
  else
    new.is_compliant :=
      (cardinality(p_cats) = 0 or cat = any (p_cats))
      and not (cat = 'Hotel'  and new.amount > p_hotel)
      and not (cat = 'Flight' and new.amount > p_flight);
  end if;

  if new.company_id is not null and (private.blocked_property(new.company_id, new.merchant)).id is not null then
    new.is_compliant := false;
  end if;
  return new;
end $$;

-- ---------- Booking a blocked property is refused (runs after bookings_guard has set company_id) ----------
create or replace function private.bookings_block_list()
returns trigger language plpgsql security definer set search_path = '' as $$
declare b public.blocked_properties;
begin
  if new.type <> 'hotel' or new.company_id is null then return new; end if;
  b := private.blocked_property(new.company_id, new.item_name);
  if b.id is not null then
    raise exception 'Your company has blocked "%". Choose another place to stay, or ask your travel manager.', b.name
      using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists bookings_zz_block_list on public.bookings;
create trigger bookings_zz_block_list before insert on public.bookings
  for each row execute function private.bookings_block_list();

-- A change of merchant can hit the block list, so it re-runs the check too.
drop trigger if exists expenses_policy_check on public.expenses;
create trigger expenses_policy_check before insert or update of amount, category, company_id, merchant on public.expenses
  for each row execute function private.expenses_policy_check();
