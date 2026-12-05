-- MSJ-221 (Perk benchmark): per diems and mileage, with the company's own rates. No default amount ships with the app:
-- each rate is entered by the company with its source (its policy, or an official rate and where it comes from).
-- * business_trips: an employee's declared work trip (city, dates). Per diems are claimed from a trip; duty of care
--   (MSJ-225) reads the same trips.
-- * claim_per_diem(trip): days × the company's rate for that city (else the country). Computed here, never sent by the browser.
-- * claim_mileage(km, from, to, date): km × the company's rate. Distance comes from a self-hosted OpenStreetMap router
--   or is typed by hand (docs/runbooks/mileage-routing.md).
-- A per diem or mileage claim can only be created by these functions, and its amount cannot be edited afterwards.

create table if not exists public.per_diem_rates (
  id         uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  country    text not null check (char_length(btrim(country)) between 2 and 80),
  city       text check (city is null or char_length(btrim(city)) between 1 and 80),
  daily_rate numeric(12,2) not null check (daily_rate > 0),
  currency   char(3) not null default 'MAD' check (currency ~ '^[A-Z]{3}$'),
  source     text not null check (char_length(btrim(source)) between 3 and 300),
  created_at timestamptz not null default now()
);
create unique index if not exists per_diem_rates_place_uidx
  on public.per_diem_rates (company_id, lower(btrim(country)), lower(btrim(coalesce(city, ''))));

create table if not exists public.company_expense_rates (
  company_id       uuid primary key references public.companies(id) on delete cascade,
  mileage_rate     numeric(8,3) check (mileage_rate > 0),
  mileage_currency char(3) not null default 'MAD' check (mileage_currency ~ '^[A-Z]{3}$'),
  mileage_source   text check (mileage_source is null or char_length(btrim(mileage_source)) between 3 and 300),
  updated_at       timestamptz not null default now(),
  check (mileage_rate is null or mileage_source is not null)
);
create trigger company_expense_rates_touch before update on public.company_expense_rates
  for each row execute function private.touch_updated_at();

create table if not exists public.business_trips (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id          uuid references public.companies(id) on delete cascade,
  country             text not null default 'Morocco' check (char_length(btrim(country)) between 2 and 80),
  city                text not null check (char_length(btrim(city)) between 1 and 80),
  start_date          date not null,
  end_date            date not null,
  purpose             text not null default '' check (char_length(purpose) <= 300),
  per_diem_expense_id uuid unique references public.expenses(id) on delete set null,
  created_at          timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date <= 365)
);
create index if not exists business_trips_company_dates_idx on public.business_trips(company_id, start_date, end_date);

alter table public.expenses
  add column if not exists kind text not null default 'standard' check (kind in ('standard', 'per_diem', 'mileage')),
  add column if not exists distance_km numeric(8,1) check (distance_km is null or distance_km > 0),
  add column if not exists trip_id uuid references public.business_trips(id) on delete set null;

-- ---------- RLS ----------
alter table public.per_diem_rates enable row level security;
create policy per_diem_rates_select on public.per_diem_rates for select to authenticated
  using (company_id = (select private.current_company_id()) or (select private.is_admin()));
create policy per_diem_rates_write on public.per_diem_rates for all to authenticated
  using ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'))
  with check ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'));

alter table public.company_expense_rates enable row level security;
create policy expense_rates_select on public.company_expense_rates for select to authenticated
  using (company_id = (select private.current_company_id()) or (select private.is_admin()));
create policy expense_rates_write on public.company_expense_rates for all to authenticated
  using ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'))
  with check ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'));

alter table public.business_trips enable row level security;
create policy trips_select on public.business_trips for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin())
         or private.is_company_role(company_id, 'finance_manager') or private.is_company_role(company_id, 'travel_manager'));
create policy trips_insert on public.business_trips for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy trips_update on public.business_trips for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy trips_delete on public.business_trips for delete to authenticated
  using (user_id = (select auth.uid()) and per_diem_expense_id is null);

create or replace function private.trips_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is null or private.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.user_id := (select auth.uid());
    new.company_id := private.current_company_id();
    new.per_diem_expense_id := null;
    return new;
  end if;
  if current_setting('app.rate_claim', true) = 'on' then return new; end if;
  if new.per_diem_expense_id is distinct from old.per_diem_expense_id or new.company_id is distinct from old.company_id then
    raise exception 'This is set by the system';
  end if;
  if old.per_diem_expense_id is not null
     and (new.start_date, new.end_date, new.city, new.country) is distinct from (old.start_date, old.end_date, old.city, old.country) then
    raise exception 'The per diem for this trip is already claimed; its dates and place can no longer change';
  end if;
  return new;
end $$;
create trigger trips_guard before insert or update on public.business_trips
  for each row execute function private.trips_guard();

-- ---------- Per diem and mileage claims are computed, never typed ----------
create or replace function private.expenses_rate_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_setting('app.rate_claim', true) = 'on' or (select auth.uid()) is null then return new; end if;
  if tg_op = 'INSERT' then
    if new.kind <> 'standard' or new.distance_km is not null or new.trip_id is not null then
      raise exception 'Per diem and mileage claims are calculated from your company''s rates; use the per diem or mileage form';
    end if;
    return new;
  end if;
  if (new.kind, new.distance_km, new.trip_id) is distinct from (old.kind, old.distance_km, old.trip_id)
     or (old.kind <> 'standard' and (new.amount, new.currency, new.expense_date) is distinct from (old.amount, old.currency, old.expense_date)) then
    raise exception 'The amount of a per diem or mileage claim comes from your company''s rate and cannot be edited';
  end if;
  return new;
end $$;
drop trigger if exists expenses_rate_guard on public.expenses;
create trigger expenses_rate_guard before insert or update on public.expenses
  for each row execute function private.expenses_rate_guard();

/** Days a trip counts for per diem: both the first and the last day. */
create or replace function public.per_diem_days(_start date, _end date)
returns integer language sql immutable set search_path = '' as $$
  select greatest(0, (_end - _start) + 1);
$$;

/** The company's rate for a place: the city's when set, else the country's. */
create or replace function private.per_diem_rate_for(_company uuid, _country text, _city text)
returns public.per_diem_rates language sql stable security definer set search_path = '' as $$
  select r.* from public.per_diem_rates r
   where r.company_id = _company and lower(btrim(r.country)) = lower(btrim(_country))
     and (r.city is null or lower(btrim(r.city)) = lower(btrim(_city)))
   order by (r.city is null)  -- city-specific first
   limit 1;
$$;

create or replace function public.claim_per_diem(_trip uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  tr public.business_trips;
  r public.per_diem_rates;
  d integer;
  new_id uuid;
begin
  select * into tr from public.business_trips where id = _trip;
  if not found or tr.user_id <> (select auth.uid()) then raise exception 'Not your trip'; end if;
  if tr.per_diem_expense_id is not null then raise exception 'The per diem for this trip is already claimed'; end if;
  if tr.company_id is null then raise exception 'Join a company to claim per diems'; end if;
  r := private.per_diem_rate_for(tr.company_id, tr.country, tr.city);
  if r.id is null then
    raise exception 'Your company has no per diem rate for % (%). Ask finance to add one.', tr.city, tr.country;
  end if;
  d := public.per_diem_days(tr.start_date, tr.end_date);
  perform set_config('app.rate_claim', 'on', true);
  insert into public.expenses (amount, currency, category, merchant, expense_date, kind, trip_id)
    values (round(d * r.daily_rate, 2), r.currency, 'Per diem',
            left(format('Per diem: %s, %s day%s × %s %s', tr.city, d, case when d = 1 then '' else 's' end, r.daily_rate, r.currency), 200),
            tr.start_date, 'per_diem', tr.id)
    returning id into new_id;
  update public.business_trips set per_diem_expense_id = new_id where id = tr.id;
  perform set_config('app.rate_claim', '', true);
  return new_id;
end $$;
revoke all on function public.claim_per_diem(uuid) from public, anon;
grant execute on function public.claim_per_diem(uuid) to authenticated;

create or replace function public.claim_mileage(_km numeric, _from text, _to text, _date date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  co uuid := private.current_company_id();
  rt public.company_expense_rates;
  new_id uuid;
begin
  if co is null then raise exception 'Join a company to claim mileage'; end if;
  if _km is null or _km <= 0 or _km > 5000 then raise exception 'Enter a distance between 0 and 5000 km'; end if;
  if char_length(btrim(coalesce(_from, ''))) = 0 or char_length(btrim(coalesce(_to, ''))) = 0 then raise exception 'Enter where you started and where you went'; end if;
  if _date is null or _date > current_date then raise exception 'The journey date cannot be in the future'; end if;
  select * into rt from public.company_expense_rates where company_id = co;
  if rt.mileage_rate is null then raise exception 'Your company has no mileage rate yet. Ask finance to add one.'; end if;
  perform set_config('app.rate_claim', 'on', true);
  insert into public.expenses (amount, currency, category, merchant, expense_date, kind, distance_km)
    values (round(round(_km, 1) * rt.mileage_rate, 2), rt.mileage_currency, 'Mileage',
            left(format('Mileage: %s → %s, %s km', btrim(_from), btrim(_to), round(_km, 1)), 200),
            _date, 'mileage', round(_km, 1))
    returning id into new_id;
  perform set_config('app.rate_claim', '', true);
  return new_id;
end $$;
revoke all on function public.claim_mileage(numeric, text, text, date) from public, anon;
grant execute on function public.claim_mileage(numeric, text, text, date) to authenticated;
