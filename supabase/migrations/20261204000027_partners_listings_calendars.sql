-- MSJ-259 (booking epic MSJ-257): the inventory the booking engine needs. No data is seeded: partners,
-- listings, prices and open days are entered by real partners only.
-- NOT APPLIED BY THE AGENT: listed for owner approval (MSJ-233).
-- Revert: drop table public.listing_days, public.listings, public.partner_private, public.partner_members, public.partners cascade;
--         drop function private.is_partner_member(uuid); drop function private.partner_guard(); drop function private.listing_guard();

-- ---------- Tables ----------
create table public.partners (
  id                      uuid primary key default gen_random_uuid(),
  name                    text not null check (char_length(name) between 2 and 120),
  kind                    text not null check (kind in ('riad', 'agency', 'experience')),
  city_id                 text references public.cities(id) on delete set null,
  answer_window_minutes   integer not null default 60 check (answer_window_minutes between 5 and 1440),
  mode                    text not null default 'request' check (mode in ('instant', 'request')),
  published               boolean not null default false,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
comment on table public.partners is 'MSJ-259: riads, agencies and experience hosts who keep their calendar in the app. Published by an admin.';

-- Contact details are not public: only the partner's own members and admins read them.
create table public.partner_private (
  partner_id     uuid primary key references public.partners(id) on delete cascade,
  contact_email  text not null check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_email) <= 254),
  updated_at     timestamptz not null default now()
);

create table public.partner_members (
  partner_id  uuid not null references public.partners(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (partner_id, user_id)
);
create index partner_members_user_idx on public.partner_members (user_id);

create table public.listings (
  id          uuid primary key default gen_random_uuid(),
  partner_id  uuid not null references public.partners(id) on delete cascade,
  kind        text not null check (kind in ('room', 'experience')),
  name        text not null check (char_length(name) between 2 and 120),
  capacity    integer not null check (capacity between 1 and 50),
  -- Set by the partner; null until they set it. The app never shows a price the partner did not enter.
  price_mad   numeric(10,2) check (price_mad is null or price_mad >= 0),
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index listings_partner_idx on public.listings (partner_id);

create table public.listing_days (
  listing_id  uuid not null references public.listings(id) on delete cascade,
  day         date not null,
  units_open  integer not null check (units_open >= 0),
  updated_at  timestamptz not null default now(),
  primary key (listing_id, day)
);

-- ---------- Helpers ----------
create or replace function private.is_partner_member(p uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.partner_members m where m.partner_id = p and m.user_id = (select auth.uid()));
$$;
revoke all on function private.is_partner_member(uuid) from public;
grant execute on function private.is_partner_member(uuid) to authenticated;

-- Guards: members edit their own partner but cannot publish it or change what kind it is (admins approve);
-- a listing cannot be moved to another partner.
create or replace function private.partner_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not (select private.is_admin()) and (new.published is distinct from old.published or new.kind is distinct from old.kind) then
    raise exception 'only an admin can publish a partner or change its kind' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function private.listing_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.partner_id is distinct from old.partner_id and not (select private.is_admin()) then
    raise exception 'a listing cannot move to another partner' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger partners_guard before update on public.partners for each row execute function private.partner_guard();
create trigger listings_guard before update on public.listings for each row execute function private.listing_guard();
create trigger partners_touch before update on public.partners for each row execute function private.touch_updated_at();
create trigger partner_private_touch before update on public.partner_private for each row execute function private.touch_updated_at();
create trigger listings_touch before update on public.listings for each row execute function private.touch_updated_at();
create trigger listing_days_touch before update on public.listing_days for each row execute function private.touch_updated_at();

-- ---------- RLS (one permissive policy per action and role, MSJ-271) ----------
alter table public.partners enable row level security;
alter table public.partner_private enable row level security;
alter table public.partner_members enable row level security;
alter table public.listings enable row level security;
alter table public.listing_days enable row level security;

-- Visitors (anon) see published rows only; signed-in users also see their own partner and, for admins, all.
create policy partners_read_anon on public.partners for select to anon using (published);
create policy partners_read on public.partners for select to authenticated
  using (published or (select private.is_admin()) or (select private.is_partner_member(id)));
create policy partners_insert on public.partners for insert to authenticated with check ((select private.is_admin()));
create policy partners_update on public.partners for update to authenticated
  using ((select private.is_admin()) or (select private.is_partner_member(id)))
  with check ((select private.is_admin()) or (select private.is_partner_member(id)));
create policy partners_delete on public.partners for delete to authenticated using ((select private.is_admin()));

create policy partner_private_all on public.partner_private for all to authenticated
  using ((select private.is_admin()) or (select private.is_partner_member(partner_id)))
  with check ((select private.is_admin()) or (select private.is_partner_member(partner_id)));

create policy partner_members_read on public.partner_members for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy partner_members_insert on public.partner_members for insert to authenticated with check ((select private.is_admin()));
create policy partner_members_delete on public.partner_members for delete to authenticated using ((select private.is_admin()));

create policy listings_read_anon on public.listings for select to anon
  using (published and exists (select 1 from public.partners p where p.id = partner_id and p.published));
create policy listings_read on public.listings for select to authenticated
  using (
    (published and exists (select 1 from public.partners p where p.id = partner_id and p.published))
    or (select private.is_admin()) or (select private.is_partner_member(partner_id))
  );
create policy listings_insert on public.listings for insert to authenticated
  with check ((select private.is_admin()) or (select private.is_partner_member(partner_id)));
create policy listings_update on public.listings for update to authenticated
  using ((select private.is_admin()) or (select private.is_partner_member(partner_id)))
  with check ((select private.is_admin()) or (select private.is_partner_member(partner_id)));
create policy listings_delete on public.listings for delete to authenticated
  using ((select private.is_admin()) or (select private.is_partner_member(partner_id)));

-- A day's open or closed state is public for published listings (that is what "live availability" shows).
create policy listing_days_read_anon on public.listing_days for select to anon
  using (exists (select 1 from public.listings l join public.partners p on p.id = l.partner_id where l.id = listing_id and l.published and p.published));
create policy listing_days_read on public.listing_days for select to authenticated
  using (exists (
    select 1 from public.listings l join public.partners p on p.id = l.partner_id
    where l.id = listing_id and ((l.published and p.published) or (select private.is_admin()) or (select private.is_partner_member(l.partner_id)))
  ));
create policy listing_days_insert on public.listing_days for insert to authenticated
  with check (exists (select 1 from public.listings l where l.id = listing_id and ((select private.is_admin()) or (select private.is_partner_member(l.partner_id)))));
create policy listing_days_update on public.listing_days for update to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and ((select private.is_admin()) or (select private.is_partner_member(l.partner_id)))))
  with check (exists (select 1 from public.listings l where l.id = listing_id and ((select private.is_admin()) or (select private.is_partner_member(l.partner_id)))));
create policy listing_days_delete on public.listing_days for delete to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and ((select private.is_admin()) or (select private.is_partner_member(l.partner_id)))));

grant select on public.partners, public.listings, public.listing_days to anon, authenticated;
grant insert, update, delete on public.partners, public.listings, public.listing_days, public.partner_private, public.partner_members to authenticated;
grant select on public.partner_private, public.partner_members to authenticated;
