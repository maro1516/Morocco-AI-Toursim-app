-- S1-09 / S1-07 / S1-14: Morocco destinations, seller applications, guest AI usage,
-- extra indexes and Realtime for live lists. Data is seeded separately
-- (supabase/seed/morocco_seed.sql, generated from data/*.json).

-- ---------- destinations (public read, curated by admins) ----------
create table public.cities (
  id          text primary key check (id ~ '^[a-z0-9-]{3,40}$'),
  name        text not null unique check (char_length(name) between 1 and 100),
  region      text not null check (char_length(region) between 1 and 100),
  category    text not null default '',
  description text not null default '',
  image_url   text,
  lat         double precision not null check (lat between 20 and 36.5),
  lng         double precision not null check (lng between -17.5 and -0.9),
  budget      text check (budget in ('$', '$$', '$$$')),
  unesco      boolean not null default false,
  tags        text[] not null default '{}',
  highlights  text[] not null default '{}',
  climate     jsonb,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create table public.places (
  id          text primary key check (char_length(id) between 3 and 80),
  city_id     text not null references public.cities(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 200),
  description text not null default '' check (char_length(description) <= 1000),
  category    text not null check (category in ('Activity', 'Hotel', 'Restaurant', 'Landmark')),
  price       numeric(10,2) not null default 0 check (price >= 0),
  image_url   text,
  lat         double precision check (lat between 20 and 36.5),
  lng         double precision check (lng between -17.5 and -0.9),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  check ((lat is null) = (lng is null))
);
create index places_city_idx on public.places(city_id, sort_order);
create index cities_region_idx on public.cities(region);

alter table public.cities enable row level security;
alter table public.places enable row level security;

create policy cities_select on public.cities for select to anon, authenticated using (true);
create policy cities_write  on public.cities for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy places_select on public.places for select to anon, authenticated using (true);
create policy places_insert on public.places for insert to authenticated
  with check ((select private.is_admin()) or (select private.has_role('hotel_manager')));
create policy places_update on public.places for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy places_delete on public.places for delete to authenticated
  using ((select private.is_admin()));

grant select on public.cities, public.places to anon;
grant select, insert, update, delete on public.cities, public.places to authenticated;

-- ---------- seller applications (reviewed before a stall goes live) ----------
create type public.application_status as enum ('pending', 'approved', 'rejected');

create table public.stall_applications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind          text not null check (kind in ('artisan', 'business', 'guide')),
  owner_name    text not null check (char_length(owner_name) between 1 and 200),
  stall_name    text not null check (char_length(stall_name) between 1 and 200),
  description   text not null check (char_length(description) between 1 and 2000),
  category      text check (char_length(category) <= 100),
  city          text check (char_length(city) <= 100),
  contact_email text check (contact_email is null or contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  status        public.application_status not null default 'pending',
  reviewed_by   uuid references auth.users(id) on delete set null,
  reviewed_at   timestamptz,
  stall_id      uuid references public.stalls(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index stall_applications_status_idx on public.stall_applications(status, created_at desc);
create index stall_applications_user_idx on public.stall_applications(user_id);
alter table public.stall_applications enable row level security;

-- Applicants create pending applications for themselves and can read them; admins see and review all.
create policy applications_insert on public.stall_applications for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and reviewed_by is null and stall_id is null);
create policy applications_select on public.stall_applications for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy applications_update on public.stall_applications for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, insert, update on public.stall_applications to authenticated;

-- Approve (create the live stall) or decline in one transaction. SECURITY INVOKER:
-- the caller's RLS applies, so only admins can succeed.
create or replace function public.review_stall_application(p_id uuid, p_approve boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  app public.stall_applications;
  new_stall uuid;
begin
  if not (select private.is_admin()) then
    raise exception 'only admins can review applications' using errcode = '42501';
  end if;
  select * into app from public.stall_applications where id = p_id for update;
  if not found then raise exception 'application not found'; end if;
  if app.status <> 'pending' then raise exception 'application already reviewed'; end if;

  if p_approve then
    insert into public.stalls (name, owner_name, category, description, location)
    values (app.stall_name, app.owner_name, coalesce(app.category, ''), app.description, app.city)
    returning id into new_stall;
  end if;

  update public.stall_applications
     set status = case when p_approve then 'approved' else 'rejected' end::public.application_status,
         reviewed_by = (select auth.uid()), reviewed_at = now(), stall_id = new_stall
   where id = p_id;
end $$;
revoke execute on function public.review_stall_application(uuid, boolean) from public, anon;
grant execute on function public.review_stall_application(uuid, boolean) to authenticated;

-- ---------- AI usage for guests (rate limited by a hashed client key) ----------
alter table public.ai_usage alter column user_id drop not null;
alter table public.ai_usage add column client_key text check (char_length(client_key) = 64);
alter table public.ai_usage add constraint ai_usage_owner_chk check (user_id is not null or client_key is not null);
create index ai_usage_client_time_idx on public.ai_usage(client_key, created_at desc) where client_key is not null;

-- ---------- indexes for list screens ----------
create index if not exists bookings_date_idx on public.bookings(booking_date desc);
create index if not exists audit_logs_time_idx on public.audit_logs(created_at desc);

-- ---------- Realtime for live lists (RLS still filters rows per user) ----------
alter publication supabase_realtime add table public.expenses, public.virtual_cards, public.stalls;
