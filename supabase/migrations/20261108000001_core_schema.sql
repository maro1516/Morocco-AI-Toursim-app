-- Morocco AI Tour: core schema, roles and row-level security.
-- Replaces the Express in-memory store, the Django models and Firestore.
-- Rules mirror firestore.rules, plus company scoping for manager roles.

create schema if not exists private;
grant usage on schema private to authenticated, service_role;

-- ---------- Types ----------
create type public.app_role as enum (
  'admin','user','artisan','hotel_manager','employee','finance_manager',
  'travel_manager','trip_planner','agency_manager','editor','viewer');
create type public.booking_type   as enum ('hotel','activity','bazaar');
create type public.booking_status as enum ('pending','confirmed','cancelled');
create type public.expense_status as enum ('pending','approved','rejected');
create type public.card_status    as enum ('active','frozen');
create type public.trip_style     as enum ('adventure','relaxation','culture','business','history','art','coastal','culinary');
create type public.audit_status   as enum ('success','failure');

-- ---------- Identity ----------
create table public.companies (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 200),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text,
  name       text not null default '' check (char_length(name) <= 200),
  avatar_url text,
  favorites  text[] not null default '{}',
  company_id uuid references public.companies(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_company_idx on public.profiles(company_id);

-- Roles live in their own table so users can never edit them on their profile.
create table public.user_roles (
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       public.app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- ---------- Helpers (private schema: not exposed through the API) ----------
create or replace function private.has_role(_role public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles
                 where user_id = (select auth.uid()) and role = _role);
$$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_role('admin');
$$;

create or replace function private.current_company_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select company_id from public.profiles where id = (select auth.uid());
$$;

create or replace function private.is_company_role(_company uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select _company is not null
     and _company = private.current_company_id()
     and private.has_role(_role);
$$;

create or replace function private.user_in_company(_user uuid, _company uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = _user and company_id = _company);
$$;

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- New sign-ups get a profile and the default traveller role.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, name, avatar_url)
  values (new.id, new.email,
          left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), 200),
          new.raw_user_meta_data->>'avatar_url');
  insert into public.user_roles (user_id, role) values (new.id, 'user');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function private.handle_new_user();

-- Users may edit their name, avatar and favourites, never their email or company.
create or replace function private.profiles_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is null or private.is_admin() then return new; end if;
  if new.id <> old.id
     or new.email is distinct from old.email
     or new.company_id is distinct from old.company_id then
    raise exception 'Only an administrator can change email or company';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function private.profiles_guard();
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- ---------- Expenses ----------
create table public.expenses (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id   uuid references public.companies(id) on delete set null,
  amount       numeric(12,2) not null check (amount > 0),
  currency     char(3) not null default 'MAD' check (currency ~ '^[A-Z]{3}$'),
  category     text not null check (char_length(category) between 1 and 100),
  merchant     text not null default 'Unknown' check (char_length(merchant) <= 200),
  expense_date date not null,
  status       public.expense_status not null default 'pending',
  is_compliant boolean not null default true,
  receipt_path text,
  tax_amount   numeric(12,2) not null default 0 check (tax_amount >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index expenses_user_date_idx    on public.expenses(user_id, expense_date desc);
create index expenses_company_idx      on public.expenses(company_id, status);
create index expenses_category_idx     on public.expenses(category, expense_date);

-- Owners edit pending claims; company finance managers change status only;
-- nobody approves their own claim.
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
create trigger expenses_guard before insert or update on public.expenses
  for each row execute function private.expenses_guard();
create trigger expenses_touch before update on public.expenses
  for each row execute function private.touch_updated_at();

-- ---------- Virtual cards (metadata only: never store real card numbers) ----------
create table public.virtual_cards (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  company_id  uuid references public.companies(id) on delete cascade,
  last_four   char(4) not null check (last_four ~ '^[0-9]{4}$'),
  expiry      text not null check (expiry ~ '^(0[1-9]|1[0-2])/[0-9]{2}$'),
  spend_limit numeric(12,2) not null check (spend_limit >= 0),
  spent       numeric(12,2) not null default 0 check (spent >= 0),
  status      public.card_status not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index virtual_cards_user_idx    on public.virtual_cards(user_id, status);
create index virtual_cards_company_idx on public.virtual_cards(company_id);

-- Cardholders may only freeze or unfreeze.
create or replace function private.cards_guard()
returns trigger language plpgsql set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null or private.is_admin()
     or private.is_company_role(old.company_id, 'finance_manager') then return new; end if;
  if old.user_id <> me then raise exception 'Not your card'; end if;
  if (new.user_id, new.company_id, new.last_four, new.expiry, new.spend_limit, new.spent)
     is distinct from
     (old.user_id, old.company_id, old.last_four, old.expiry, old.spend_limit, old.spent) then
    raise exception 'Cardholders can only freeze or unfreeze a card';
  end if;
  return new;
end $$;
create trigger cards_guard before update on public.virtual_cards
  for each row execute function private.cards_guard();
create trigger cards_touch before update on public.virtual_cards
  for each row execute function private.touch_updated_at();

-- ---------- Bookings ----------
create table public.bookings (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company_id    uuid references public.companies(id) on delete set null,
  type          public.booking_type not null,
  item_name     text not null check (char_length(item_name) between 1 and 200),
  booking_date  timestamptz not null,
  amount        numeric(12,2) not null check (amount >= 0),
  currency      char(3) not null default 'MAD' check (currency ~ '^[A-Z]{3}$'),
  status        public.booking_status not null default 'pending',
  customer_name text not null check (char_length(customer_name) between 1 and 200),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index bookings_user_idx    on public.bookings(user_id, status);
create index bookings_company_idx on public.bookings(company_id, status);
create index bookings_type_idx    on public.bookings(type, status);

-- Travellers may only cancel; company travel managers manage the rest.
create or replace function private.bookings_guard()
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
  if private.is_company_role(old.company_id, 'travel_manager') then return new; end if;
  if old.user_id <> me then raise exception 'Not your booking'; end if;
  if new.status <> 'cancelled'
     or (new.user_id, new.company_id, new.type, new.item_name, new.booking_date,
         new.amount, new.currency, new.customer_name)
        is distinct from
        (old.user_id, old.company_id, old.type, old.item_name, old.booking_date,
         old.amount, old.currency, old.customer_name) then
    raise exception 'Travellers can only cancel a booking';
  end if;
  return new;
end $$;
create trigger bookings_guard before insert or update on public.bookings
  for each row execute function private.bookings_guard();
create trigger bookings_touch before update on public.bookings
  for each row execute function private.touch_updated_at();

-- ---------- Saved itineraries ----------
create table public.saved_itineraries (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title            text not null check (char_length(title) between 1 and 200),
  summary          text not null default '',
  items            jsonb not null default '[]',
  cultural_advice  jsonb not null default '[]',
  style            public.trip_style not null default 'culture',
  is_business_trip boolean not null default false,
  business_hours   smallint not null default 24 check (business_hours between 0 and 24),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index saved_itineraries_user_idx on public.saved_itineraries(user_id, created_at desc);
create trigger itineraries_touch before update on public.saved_itineraries
  for each row execute function private.touch_updated_at();

-- ---------- Audit log (append-only) ----------
create table public.audit_logs (
  id         bigint generated always as identity primary key,
  user_id    uuid default auth.uid() references auth.users(id) on delete set null,
  company_id uuid references public.companies(id) on delete set null,
  action     text not null check (char_length(action) between 1 and 200),
  details    text not null default '' check (char_length(details) <= 2000),
  status     public.audit_status not null,
  created_at timestamptz not null default now()
);
create index audit_logs_user_idx    on public.audit_logs(user_id, created_at desc);
create index audit_logs_company_idx on public.audit_logs(company_id, created_at desc);
create index audit_logs_action_idx  on public.audit_logs(action, status);

create or replace function private.audit_stamp()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is not null then
    new.user_id := (select auth.uid());
    new.company_id := private.current_company_id();
  end if;
  new.created_at := now();
  return new;
end $$;
create trigger audit_stamp before insert on public.audit_logs
  for each row execute function private.audit_stamp();

-- ---------- Marketplace and policies ----------
create table public.stalls (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 200),
  owner_name  text not null default '',
  category    text not null default '',
  description text not null default '',
  image_url   text,
  products    jsonb not null default '[]',
  rating      numeric(2,1) not null default 0 check (rating between 0 and 5),
  location    text,
  created_at  timestamptz not null default now()
);
create index stalls_category_idx on public.stalls(category);

create table public.travel_policies (
  id                        uuid primary key default gen_random_uuid(),
  company_id                uuid not null references public.companies(id) on delete cascade,
  max_hotel_price_per_night numeric(12,2) not null check (max_hotel_price_per_night >= 0),
  max_flight_price          numeric(12,2) not null check (max_flight_price >= 0),
  allowed_categories        text[] not null default '{}',
  created_at                timestamptz not null default now()
);
create index travel_policies_company_idx on public.travel_policies(company_id);

-- ---------- Notifications (replaces the open WebSocket broadcast) ----------
create table public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users(id) on delete cascade, -- null = everyone
  title      text not null check (char_length(title) between 1 and 200),
  message    text not null check (char_length(message) <= 2000),
  type       text not null default 'info' check (type in ('info','success','warning','error')),
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

create or replace function private.notifications_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is null or private.is_admin() then return new; end if;
  if (new.user_id, new.title, new.message, new.type, new.created_at)
     is distinct from (old.user_id, old.title, old.message, old.type, old.created_at) then
    raise exception 'You can only mark a notification as read';
  end if;
  return new;
end $$;
create trigger notifications_guard before update on public.notifications
  for each row execute function private.notifications_guard();

-- ---------- AI usage ledger (rate limiting in edge functions) ----------
create table public.ai_usage (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  endpoint   text not null,
  tokens     integer,
  created_at timestamptz not null default now()
);
create index ai_usage_user_time_idx on public.ai_usage(user_id, created_at desc);

-- ---------- Row-level security: one policy per action ----------
alter table public.companies         enable row level security;
alter table public.profiles          enable row level security;
alter table public.user_roles        enable row level security;
alter table public.expenses          enable row level security;
alter table public.virtual_cards     enable row level security;
alter table public.bookings          enable row level security;
alter table public.saved_itineraries enable row level security;
alter table public.audit_logs        enable row level security;
alter table public.stalls            enable row level security;
alter table public.travel_policies   enable row level security;
alter table public.notifications     enable row level security;
alter table public.ai_usage          enable row level security;

create policy companies_select on public.companies for select to authenticated
  using (id = (select private.current_company_id()) or (select private.is_admin()));
create policy companies_write on public.companies for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid())
         or (select private.is_admin())
         or (company_id is not null and company_id = (select private.current_company_id())
             and ((select private.has_role('finance_manager')) or (select private.has_role('travel_manager')))));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()))
  with check (id = (select auth.uid()) or (select private.is_admin()));
create policy profiles_delete on public.profiles for delete to authenticated
  using ((select private.is_admin()));

create policy user_roles_select on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy user_roles_insert on public.user_roles for insert to authenticated
  with check ((select private.is_admin()));
create policy user_roles_delete on public.user_roles for delete to authenticated
  using ((select private.is_admin()));

create policy expenses_select on public.expenses for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin())
         or private.is_company_role(company_id, 'finance_manager'));
create policy expenses_insert on public.expenses for insert to authenticated
  with check (user_id = (select auth.uid()) or (select private.is_admin()));
create policy expenses_update on public.expenses for update to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin())
         or private.is_company_role(company_id, 'finance_manager'))
  with check (user_id = (select auth.uid()) or (select private.is_admin())
         or private.is_company_role(company_id, 'finance_manager'));
create policy expenses_delete on public.expenses for delete to authenticated
  using ((user_id = (select auth.uid()) and status = 'pending') or (select private.is_admin()));

create policy cards_select on public.virtual_cards for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin())
         or private.is_company_role(company_id, 'finance_manager'));
create policy cards_insert on public.virtual_cards for insert to authenticated
  with check ((select private.is_admin())
         or (private.is_company_role(company_id, 'finance_manager')
             and private.user_in_company(user_id, company_id)));
create policy cards_update on public.virtual_cards for update to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin())
         or private.is_company_role(company_id, 'finance_manager'))
  with check (user_id = (select auth.uid()) or (select private.is_admin())
         or private.is_company_role(company_id, 'finance_manager'));
create policy cards_delete on public.virtual_cards for delete to authenticated
  using ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'));

create policy bookings_select on public.bookings for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin())
         or private.is_company_role(company_id, 'travel_manager'));
create policy bookings_insert on public.bookings for insert to authenticated
  with check (user_id = (select auth.uid()) or (select private.is_admin()));
create policy bookings_update on public.bookings for update to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin())
         or private.is_company_role(company_id, 'travel_manager'))
  with check (user_id = (select auth.uid()) or (select private.is_admin())
         or private.is_company_role(company_id, 'travel_manager'));
create policy bookings_delete on public.bookings for delete to authenticated
  using ((select private.is_admin()));

create policy itineraries_select on public.saved_itineraries for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy itineraries_insert on public.saved_itineraries for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy itineraries_update on public.saved_itineraries for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy itineraries_delete on public.saved_itineraries for delete to authenticated
  using (user_id = (select auth.uid()));

create policy audit_select on public.audit_logs for select to authenticated
  using ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'));
create policy audit_insert on public.audit_logs for insert to authenticated
  with check (user_id = (select auth.uid()));
-- No update or delete policy, and no privilege either: the log is append-only.
revoke update, delete, truncate on public.audit_logs from anon, authenticated;

create policy stalls_select on public.stalls for select to anon, authenticated using (true);
create policy stalls_insert on public.stalls for insert to authenticated with check ((select private.is_admin()));
create policy stalls_update on public.stalls for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy stalls_delete on public.stalls for delete to authenticated using ((select private.is_admin()));

create policy policies_select on public.travel_policies for select to authenticated
  using (company_id = (select private.current_company_id()) or (select private.is_admin()));
create policy policies_insert on public.travel_policies for insert to authenticated
  with check ((select private.is_admin()) or private.is_company_role(company_id, 'travel_manager'));
create policy policies_update on public.travel_policies for update to authenticated
  using ((select private.is_admin()) or private.is_company_role(company_id, 'travel_manager'))
  with check ((select private.is_admin()) or private.is_company_role(company_id, 'travel_manager'));
create policy policies_delete on public.travel_policies for delete to authenticated
  using ((select private.is_admin()) or private.is_company_role(company_id, 'travel_manager'));

create policy notifications_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) or user_id is null);
create policy notifications_insert on public.notifications for insert to authenticated
  with check ((select private.is_admin()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()))
  with check (user_id = (select auth.uid()) or (select private.is_admin()));

-- Users see their own AI usage; only edge functions (service role) write it.
create policy ai_usage_select on public.ai_usage for select to authenticated
  using (user_id = (select auth.uid()));

-- Helpers are callable by signed-in users (policies need them), nobody else.
revoke all on all functions in schema private from public, anon;
grant execute on function private.has_role(public.app_role), private.is_admin(),
  private.current_company_id(), private.is_company_role(uuid, public.app_role),
  private.user_in_company(uuid, uuid) to authenticated, service_role;

-- Live notifications through Supabase Realtime.
alter publication supabase_realtime add table public.notifications;

-- ---------- Receipt storage (private bucket, one folder per user) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

create policy receipts_select on storage.objects for select to authenticated
  using (bucket_id = 'receipts'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin())));
create policy receipts_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy receipts_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
