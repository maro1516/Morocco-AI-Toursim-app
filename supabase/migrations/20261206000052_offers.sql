-- MSJ-374 (epic MSJ-359, step 5 of the data-model plan): everything bookable is an Offer of an Organisation.
-- Needs 050 (organisations).
-- Increment 1 (this migration): offers are filled from listings (rooms, experiences) and from the bazaar
-- products kept as JSON in stalls.products, and kept in sync by triggers; bookings.offer_id links a booking
-- to what was booked (from listing_id, or a unique product-name match for bazaar requests). Screens are unchanged.
-- Increment 2 (later): writers move to offers and offer_id becomes required for new bookings.
-- Prices: a listing price is the partner's own (MAD). A bazaar product price comes from old JSON with no
-- currency or source, so it is copied with price_verified = false and must not be shown as a price.
-- Revert: alter table public.bookings drop column offer_id; drop table public.offers; drop the private.offer_* functions.

-- ---------- 1. Table ----------
create table if not exists public.offers (
  id               uuid primary key,
  organisation_id  uuid not null references public.organisations(id) on delete cascade,
  kind             text not null check (kind in ('room', 'experience', 'product')),
  name             text not null check (char_length(btrim(name)) between 1 and 200),
  capacity         integer check (capacity is null or capacity between 1 and 50),
  price_amount     numeric(10,2) check (price_amount is null or price_amount >= 0),
  currency         char(3) not null default 'MAD' check (currency ~ '^[A-Z]{3}$'),
  price_verified   boolean not null default false,
  published        boolean not null default false,
  source           text not null check (source in ('listing', 'stall_product')),
  source_ref       text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
comment on table public.offers is
  'MSJ-374: what can be booked (room, experience, product) and who offers it. Filled from listings and stalls.products by triggers.';
comment on column public.offers.price_verified is 'False when the price has no trusted source: never show it as a price.';
create index if not exists offers_org_idx on public.offers (organisation_id, kind);

alter table public.offers enable row level security;
create policy offers_read_anon on public.offers for select to anon using (published);
create policy offers_read on public.offers for select to authenticated
  using (published or (select private.is_admin()) or (select private.is_member(organisation_id)));
grant select on public.offers to anon, authenticated;
-- No write policy: rows come from listings and stalls through the triggers below.

-- ---------- 2. Sync ----------
create or replace function private.offer_from_listing() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then delete from public.offers where id = old.id; return old; end if;
  insert into public.offers (id, organisation_id, kind, name, capacity, price_amount, currency, price_verified, published, source, created_at)
  values (new.id, new.partner_id, new.kind, new.name, new.capacity, new.price_mad, 'MAD', new.price_mad is not null, new.published, 'listing', new.created_at)
  on conflict (id) do update set organisation_id = excluded.organisation_id, kind = excluded.kind, name = excluded.name,
    capacity = excluded.capacity, price_amount = excluded.price_amount, price_verified = excluded.price_verified,
    published = excluded.published, updated_at = now();
  return new;
end $$;

create or replace function private.offer_product_id(_stall uuid, _ref text) returns uuid
language sql immutable set search_path = '' as $$
  select md5(_stall::text || '/' || coalesce(_ref, ''))::uuid;
$$;

create or replace function private.offers_from_stall(_stall uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.offers where organisation_id = _stall and source = 'stall_product';
  insert into public.offers (id, organisation_id, kind, name, price_amount, currency, price_verified, published, source, source_ref)
  select private.offer_product_id(s.id, coalesce(p->>'id', p->>'name')), s.id, 'product', left(btrim(p->>'name'), 200),
         case when (p->>'price') ~ '^[0-9]+(\.[0-9]+)?$' then (p->>'price')::numeric end, 'MAD', false, true,
         'stall_product', coalesce(p->>'id', p->>'name')
    from public.stalls s, jsonb_array_elements(case when jsonb_typeof(s.products) = 'array' then s.products else '[]'::jsonb end) p
   where s.id = _stall and nullif(btrim(p->>'name'), '') is not null
  on conflict (id) do nothing;
end $$;

create or replace function private.offer_from_stall() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then return old; end if;   -- the organisation delete cascades to its offers
  perform private.offers_from_stall(new.id);
  return new;
end $$;

revoke all on function private.offers_from_stall(uuid) from public, anon, authenticated;

-- After zz_org_sync (alphabetical order), so the organisation row exists.
create trigger zzz_offer_sync after insert or update or delete on public.listings
  for each row execute function private.offer_from_listing();
create trigger zzz_offer_sync after insert or update of name, products on public.stalls
  for each row execute function private.offer_from_stall();

-- ---------- 3. Bookings point to the offer ----------
alter table public.bookings add column if not exists offer_id uuid references public.offers(id) on delete set null;
create index if not exists bookings_offer_idx on public.bookings (offer_id) where offer_id is not null;

create or replace function private.booking_offer() returns trigger language plpgsql security definer set search_path = '' as $$
declare o uuid; n int;
begin
  if new.offer_id is not null then return new; end if;
  if new.listing_id is not null then
    new.offer_id := new.listing_id;
  elsif new.type = 'bazaar' then
    -- Only a unique product-name match counts; otherwise leave it unlinked rather than guess.
    select min(id::text)::uuid, count(*) into o, n from public.offers
     where kind = 'product' and lower(btrim(name)) = lower(btrim(new.item_name));
    if n = 1 then new.offer_id := o; end if;
  end if;
  return new;
end $$;
create trigger bookings_zz_offer before insert or update of listing_id, item_name, offer_id on public.bookings
  for each row execute function private.booking_offer();

-- ---------- 4. Backfill ----------
insert into public.offers (id, organisation_id, kind, name, capacity, price_amount, currency, price_verified, published, source, created_at)
select l.id, l.partner_id, l.kind, l.name, l.capacity, l.price_mad, 'MAD', l.price_mad is not null, l.published, 'listing', l.created_at
from public.listings l where exists (select 1 from public.organisations o where o.id = l.partner_id)
on conflict (id) do nothing;
select private.offers_from_stall(id) from public.stalls;
-- Existing bookings: only rows that get a link are touched.
update public.bookings set offer_id = listing_id
 where offer_id is null and listing_id is not null and exists (select 1 from public.offers o where o.id = listing_id);
update public.bookings b set offer_id = m.id
  from (select lower(btrim(name)) k, min(id::text)::uuid id from public.offers where kind = 'product' group by 1 having count(*) = 1) m
 where b.offer_id is null and b.type = 'bazaar' and lower(btrim(b.item_name)) = m.k;
