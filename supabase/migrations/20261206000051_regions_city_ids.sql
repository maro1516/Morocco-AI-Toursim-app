-- MSJ-372 (epic MSJ-359, step 3 of the data-model plan): one geographic reference.
--   * regions: the 12 regions of Morocco, cities.region_id points to them (cities.region text stays, the seed writes it).
--   * city_id (FK cities) next to the free-text city on business_trips, per_diem_rates, stall_applications, stalls,
--     hidden_gems (+ place_id FK places). Filled from the text by a name match (case and accents ignored) on insert
--     and update, so screens that still send text keep working. Text that matches no Moroccan city (a per diem
--     abroad, a typo) keeps city_id null and the text stays the record.
-- Revert: drop the city_id / place_id / region_id columns, the private.resolve_* functions, the triggers and public.regions.

-- ---------- 1. Name matching ----------
create or replace function private.norm_place(_t text) returns text
language sql immutable set search_path = '' as $$
  select nullif(regexp_replace(lower(translate(btrim(coalesce(_t, '')),
    'ÂÀÄÁÉÈÊËÎÏÍÔÖÓÛÙÜÚÇâàäáéèêëîïíôöóûùüúç', 'AAAAEEEEIIIOOOUUUUCaaaaeeeeiiiooouuuuc')), '[^a-z0-9]+', '-', 'g'), '');
$$;

create or replace function private.resolve_city(_t text) returns text
language sql stable security definer set search_path = '' as $$
  select c.id from public.cities c
   where private.norm_place(c.name) = private.norm_place(_t) or c.id = btrim(_t)
   order by c.sort_order limit 1;
$$;

create or replace function private.resolve_place(_t text, _city text) returns text
language sql stable security definer set search_path = '' as $$
  select p.id from public.places p
   where private.norm_place(p.name) = private.norm_place(_t) and (_city is null or p.city_id = _city)
   order by p.sort_order limit 1;
$$;

-- ---------- 2. Regions ----------
create table if not exists public.regions (
  id   text primary key check (id ~ '^[a-z0-9-]{3,60}$'),
  name text not null unique check (char_length(name) between 1 and 100),
  created_at timestamptz not null default now()
);
comment on table public.regions is 'MSJ-372: the 12 regions of Morocco. cities.region_id points here.';
alter table public.regions enable row level security;
create policy regions_read on public.regions for select to anon, authenticated using (true);
create policy regions_insert on public.regions for insert to authenticated with check ((select private.is_admin()));
create policy regions_update on public.regions for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy regions_delete on public.regions for delete to authenticated using ((select private.is_admin()));
grant select on public.regions to anon, authenticated;

insert into public.regions (id, name)
select distinct private.norm_place(region), region from public.cities
on conflict do nothing;

alter table public.cities add column if not exists region_id text references public.regions(id) on update cascade;
update public.cities set region_id = private.norm_place(region) where region_id is null;
create index if not exists cities_region_id_idx on public.cities (region_id);

-- The seed writes region text: create the region if needed and keep region_id in step.
create or replace function private.cities_region() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.regions (id, name) values (private.norm_place(new.region), new.region) on conflict do nothing;
  new.region_id := private.norm_place(new.region);
  return new;
end $$;
create trigger cities_region before insert or update of region on public.cities
  for each row execute function private.cities_region();

-- ---------- 3. city_id beside the free-text city ----------
alter table public.business_trips     add column if not exists city_id text references public.cities(id) on delete set null;
alter table public.per_diem_rates     add column if not exists city_id text references public.cities(id) on delete set null;
alter table public.stall_applications add column if not exists city_id text references public.cities(id) on delete set null;
alter table public.stalls             add column if not exists city_id text references public.cities(id) on delete set null;
alter table public.hidden_gems        add column if not exists city_id text references public.cities(id) on delete set null;
alter table public.hidden_gems        add column if not exists place_id text references public.places(id) on delete set null;

create index if not exists business_trips_city_idx     on public.business_trips (city_id) where city_id is not null;
create index if not exists per_diem_rates_city_idx     on public.per_diem_rates (city_id) where city_id is not null;
create index if not exists stall_applications_city_idx on public.stall_applications (city_id) where city_id is not null;
create index if not exists stalls_city_idx             on public.stalls (city_id) where city_id is not null;
create index if not exists hidden_gems_city_idx        on public.hidden_gems (city_id) where city_id is not null;
create index if not exists hidden_gems_place_idx       on public.hidden_gems (place_id) where place_id is not null;

-- One trigger function per text column name; city_id is resolved when the caller did not set it.
create or replace function private.fill_city_from_city() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.city_id is null or (tg_op = 'UPDATE' and new.city is distinct from old.city and new.city_id is not distinct from old.city_id) then
    new.city_id := private.resolve_city(new.city);
  end if;
  return new;
end $$;

create or replace function private.fill_city_from_location() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.city_id is null or (tg_op = 'UPDATE' and new.location is distinct from old.location and new.city_id is not distinct from old.city_id) then
    new.city_id := private.resolve_city(new.location);
  end if;
  return new;
end $$;

create or replace function private.fill_gem_place() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.city_id is null or (tg_op = 'UPDATE' and new.city_name is distinct from old.city_name and new.city_id is not distinct from old.city_id) then
    new.city_id := private.resolve_city(new.city_name);
  end if;
  if new.place_id is null or (tg_op = 'UPDATE' and new.place is distinct from old.place and new.place_id is not distinct from old.place_id) then
    new.place_id := private.resolve_place(new.place, new.city_id);
  end if;
  return new;
end $$;

-- Per diem rates abroad keep city text only: resolve only for Morocco.
create or replace function private.fill_per_diem_city() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.norm_place(new.country) in ('morocco', 'maroc', 'ma') then
    if new.city_id is null or (tg_op = 'UPDATE' and new.city is distinct from old.city and new.city_id is not distinct from old.city_id) then
      new.city_id := private.resolve_city(new.city);
    end if;
  else
    new.city_id := null;
  end if;
  return new;
end $$;

revoke all on function private.resolve_city(text), private.resolve_place(text, text) from public, anon;

create trigger fill_city before insert or update of city, city_id on public.business_trips
  for each row execute function private.fill_city_from_city();
create trigger fill_city before insert or update of city, city_id on public.stall_applications
  for each row execute function private.fill_city_from_city();
create trigger fill_city before insert or update of country, city, city_id on public.per_diem_rates
  for each row execute function private.fill_per_diem_city();
create trigger fill_city before insert or update of location, city_id on public.stalls
  for each row execute function private.fill_city_from_location();
create trigger fill_city before insert or update of city_name, place, city_id, place_id on public.hidden_gems
  for each row execute function private.fill_gem_place();

-- ---------- 4. Backfill ----------
update public.business_trips     set city_id = private.resolve_city(city) where city_id is null;
update public.stall_applications set city_id = private.resolve_city(city) where city_id is null and city is not null;
update public.per_diem_rates     set city_id = private.resolve_city(city)
 where city_id is null and private.norm_place(country) in ('morocco', 'maroc', 'ma');
update public.stalls             set city_id = private.resolve_city(location) where city_id is null and location is not null;
update public.hidden_gems        set city_id = private.resolve_city(city_name) where city_id is null and city_name is not null;
update public.hidden_gems        set place_id = private.resolve_place(place, city_id) where place_id is null;
