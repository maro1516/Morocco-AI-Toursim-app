-- MSJ-373 (epic MSJ-359, step 4 of the data-model plan, founder decision 2026-12-05: one Organisation).
-- One table for everyone we work with (client companies, riads, agencies, experience hosts, bazaars)
-- and one table for who belongs to which organisation with which role.
--
-- Increment 1 (this migration): organisations + memberships are filled from the existing tables and kept
-- in sync by triggers, so every screen, RPC and RLS rule keeps working unchanged. The writers move to
-- organisations in MSJ-374/375, then companies / partners / stalls / partner_members become views.
-- Platform roles (super_admin, admin, editor, viewer, user) stay in user_roles.
-- Revert: drop table public.memberships, public.organisations cascade; drop the private.org_sync_* functions.

-- ---------- 1. Tables ----------
create table if not exists public.organisations (
  id          uuid primary key,
  kind        text not null check (kind in ('client_company', 'riad', 'agency', 'experience', 'bazaar', 'restaurant')),
  name        text not null check (char_length(btrim(name)) between 1 and 200),
  city_id     text references public.cities(id) on delete set null,
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.organisations is
  'MSJ-373: every organisation we work with. Filled from companies, partners and stalls by triggers until those become views.';
create index if not exists organisations_kind_idx on public.organisations (kind, published);
create index if not exists organisations_city_idx on public.organisations (city_id) where city_id is not null;

create table if not exists public.memberships (
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  role            public.app_role not null,
  created_at      timestamptz not null default now(),
  primary key (organisation_id, user_id, role)
);
comment on table public.memberships is
  'MSJ-373: who belongs to which organisation, with a role per membership. Platform roles stay in user_roles.';
create index if not exists memberships_user_idx on public.memberships (user_id);

-- ---------- 2. Access ----------
alter table public.organisations enable row level security;
alter table public.memberships enable row level security;

create or replace function private.is_member(_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships where organisation_id = _org and user_id = (select auth.uid()));
$$;
revoke all on function private.is_member(uuid) from public, anon;
grant execute on function private.is_member(uuid) to authenticated;

-- Public listings (riads, agencies, bazaars) are visible when published; client companies never are.
create policy organisations_read_anon on public.organisations for select to anon
  using (published and kind <> 'client_company');
create policy organisations_read on public.organisations for select to authenticated
  using ((published and kind <> 'client_company') or (select private.is_admin()) or (select private.is_member(id)));
-- No write policy: rows come from the source tables through the triggers below.

create policy memberships_read on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

grant select on public.organisations to anon, authenticated;
grant select on public.memberships to authenticated;

-- ---------- 3. Sync from the source tables ----------
create or replace function private.org_upsert(_id uuid, _kind text, _name text, _city text, _published boolean, _created timestamptz)
returns void language sql security definer set search_path = '' as $$
  insert into public.organisations (id, kind, name, city_id, published, created_at)
  values (_id, _kind, left(btrim(_name), 200), _city, _published, coalesce(_created, now()))
  on conflict (id) do update set kind = excluded.kind, name = excluded.name, city_id = excluded.city_id,
                                 published = excluded.published, updated_at = now();
$$;

create or replace function private.org_sync_companies() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then delete from public.organisations where id = old.id; return old; end if;
  perform private.org_upsert(new.id, 'client_company', new.name, null, false, new.created_at);
  return new;
end $$;

create or replace function private.org_sync_partners() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then delete from public.organisations where id = old.id; return old; end if;
  perform private.org_upsert(new.id, new.kind, new.name, new.city_id, new.published, new.created_at);
  return new;
end $$;

create or replace function private.org_sync_stalls() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then delete from public.organisations where id = old.id; return old; end if;
  perform private.org_upsert(new.id, 'bazaar', new.name, null, true, new.created_at);
  return new;
end $$;

-- A user's client-company memberships = their company (profiles.company_id) × their business roles.
-- Someone in a company with no business role is an employee.
create or replace function private.org_sync_company_memberships(_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  delete from public.memberships m using public.organisations o
   where m.organisation_id = o.id and o.kind = 'client_company' and m.user_id = _user;
  select company_id into c from public.profiles where id = _user;
  if c is null or not exists (select 1 from public.organisations where id = c) then return; end if;
  insert into public.memberships (organisation_id, user_id, role)
  select c, _user, r.role from public.user_roles r
   where r.user_id = _user and r.role in ('employee', 'finance_manager', 'travel_manager', 'trip_planner')
  on conflict do nothing;
  if not found then
    insert into public.memberships (organisation_id, user_id, role) values (c, _user, 'employee') on conflict do nothing;
  end if;
end $$;

create or replace function private.org_sync_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.org_sync_company_memberships(new.id);
  return new;
end $$;

create or replace function private.org_sync_user_roles() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.org_sync_company_memberships(coalesce(new.user_id, old.user_id));
  return coalesce(new, old);
end $$;

-- Partner members manage their riad or agency: hotel_manager for a riad, agency_manager otherwise.
create or replace function private.org_partner_role(_partner uuid) returns public.app_role
language sql stable security definer set search_path = '' as $$
  select (case when kind = 'riad' then 'hotel_manager' else 'agency_manager' end)::public.app_role
  from public.partners where id = _partner;
$$;

create or replace function private.org_sync_partner_members() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.memberships where organisation_id = old.partner_id and user_id = old.user_id;
    return old;
  end if;
  insert into public.memberships (organisation_id, user_id, role)
  values (new.partner_id, new.user_id, private.org_partner_role(new.partner_id)) on conflict do nothing;
  return new;
end $$;

revoke all on function private.org_upsert(uuid, text, text, text, boolean, timestamptz), private.org_sync_company_memberships(uuid),
  private.org_partner_role(uuid) from public, anon, authenticated;

create trigger zz_org_sync after insert or update or delete on public.companies
  for each row execute function private.org_sync_companies();
create trigger zz_org_sync after insert or update or delete on public.partners
  for each row execute function private.org_sync_partners();
create trigger zz_org_sync after insert or update or delete on public.stalls
  for each row execute function private.org_sync_stalls();
create trigger zz_org_sync after insert or update of company_id on public.profiles
  for each row execute function private.org_sync_profile();
create trigger zz_org_sync after insert or delete on public.user_roles
  for each row execute function private.org_sync_user_roles();
create trigger zz_org_sync after insert or delete on public.partner_members
  for each row execute function private.org_sync_partner_members();

-- ---------- 4. Backfill ----------
select private.org_upsert(id, 'client_company', name, null, false, created_at) from public.companies;
select private.org_upsert(id, kind, name, city_id, published, created_at) from public.partners;
select private.org_upsert(id, 'bazaar', name, null, true, created_at) from public.stalls;
select private.org_sync_company_memberships(id) from public.profiles where company_id is not null;
insert into public.memberships (organisation_id, user_id, role)
select partner_id, user_id, private.org_partner_role(partner_id) from public.partner_members on conflict do nothing;
