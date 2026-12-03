-- S2-05 policy compliance in Postgres · S2-04 metrics RPCs · S3-11 AI cost summary
-- S2-02 client error log · S2-13 consent-gated analytics · S2-09 drop unused GraphQL.

-- ---------- S2-09: the app uses PostgREST only; GraphQL exposed table names to anon ----------
drop extension if exists pg_graphql;

-- ---------- S2-05: compliance is decided by the database, never the browser ----------
-- Maps free-text categories (form or receipt AI) to policy categories.
create or replace function private.policy_category(_category text)
returns text language sql immutable set search_path = '' as $$
  select case lower(trim(_category))
    when 'accommodation' then 'Hotel' when 'hotel' then 'Hotel'
    when 'meals' then 'Meal' when 'meal' then 'Meal' when 'client entertainment' then 'Meal' when 'restaurant' then 'Meal'
    when 'transport' then 'Transport' when 'flight' then 'Flight'
    else initcap(trim(_category)) end;
$$;

-- Runs after expenses_guard (trigger names fire alphabetically), so company_id is final.
create or replace function private.expenses_policy_check()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  p public.travel_policies;
  cat text := private.policy_category(new.category);
begin
  select * into p from public.travel_policies
   where company_id = new.company_id order by created_at desc limit 1;
  if not found then
    new.is_compliant := true;            -- no company policy: nothing to break
  else
    new.is_compliant :=
      (cardinality(p.allowed_categories) = 0 or cat = any (p.allowed_categories))
      and not (cat = 'Hotel'  and new.amount > p.max_hotel_price_per_night)
      and not (cat = 'Flight' and new.amount > p.max_flight_price);
  end if;
  return new;
end $$;
create trigger expenses_policy_check before insert or update of amount, category, company_id on public.expenses
  for each row execute function private.expenses_policy_check();

-- ---------- S2-04: dashboard figures computed in SQL (RLS decides which rows count) ----------
create or replace function public.spend_summary()
returns table (total numeric, expense_count bigint, pending_count bigint, compliance_rate integer, by_category jsonb)
language sql stable security invoker set search_path = '' as $$
  with e as (select * from public.expenses)
  select coalesce(sum(amount), 0),
         count(*),
         count(*) filter (where status = 'pending'),
         case when count(*) = 0 then 100 else round(100.0 * count(*) filter (where is_compliant) / count(*))::int end,
         coalesce((select jsonb_object_agg(category, s) from (select category, sum(amount) s from e group by category) c), '{}'::jsonb)
  from e;
$$;

create or replace function public.platform_metrics()
returns table (users bigint, bookings_pending bigint, bookings_confirmed bigint, confirmed_revenue numeric,
               applications_pending bigint, ai_calls_30d bigint, active_users_30d bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  return query select
    (select count(*) from public.profiles),
    (select count(*) from public.bookings where status = 'pending'),
    (select count(*) from public.bookings where status = 'confirmed'),
    (select coalesce(sum(amount), 0) from public.bookings where status = 'confirmed'),
    (select count(*) from public.stall_applications where status = 'pending'),
    (select count(*) from public.ai_usage where created_at > now() - interval '30 days'),
    (select count(distinct user_id) from public.ai_usage where created_at > now() - interval '30 days');
end $$;

-- ---------- S3-11: AI cost per active user (price set by the owner, not guessed) ----------
create table public.app_settings (
  key        text primary key check (key ~ '^[a-z0-9_]{3,60}$'),
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
create policy app_settings_admin on public.app_settings for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, insert, update, delete on public.app_settings to authenticated;
insert into public.app_settings (key, value) values ('ai_usd_per_million_tokens', 'null'::jsonb);

create or replace function public.ai_cost_summary(p_days integer default 30)
returns table (calls bigint, tokens bigint, signed_in_users bigint, guest_keys bigint,
               usd_per_million_tokens numeric, est_cost_usd numeric, est_cost_per_user_usd numeric)
language plpgsql stable security definer set search_path = '' as $$
declare rate numeric;
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  select nullif(value::text, 'null')::numeric into rate from public.app_settings where key = 'ai_usd_per_million_tokens';
  return query
  with u as (select * from public.ai_usage where created_at > now() - make_interval(days => greatest(1, least(p_days, 365))))
  select count(*), coalesce(sum(tokens), 0)::bigint, count(distinct user_id), count(distinct client_key), rate,
         round(coalesce(sum(tokens), 0) / 1e6 * rate, 4),
         round(coalesce(sum(tokens), 0) / 1e6 * rate / nullif(count(distinct user_id) + count(distinct client_key), 0), 4)
  from u;
end $$;

-- ---------- S2-02: client error log (anyone may report; only admins read) ----------
create table public.client_errors (
  id         bigint generated always as identity primary key,
  user_id    uuid default auth.uid() references auth.users(id) on delete set null,
  message    text not null check (char_length(message) between 1 and 500),
  stack      text check (char_length(stack) <= 4000),
  url        text check (char_length(url) <= 500),
  release    text check (char_length(release) <= 40),
  user_agent text check (char_length(user_agent) <= 300),
  created_at timestamptz not null default now()
);
create index client_errors_time_idx on public.client_errors(created_at desc);
alter table public.client_errors enable row level security;
create policy client_errors_insert on public.client_errors for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
create policy client_errors_select on public.client_errors for select to authenticated
  using ((select private.is_admin()));
grant insert on public.client_errors to anon, authenticated;
grant select on public.client_errors to authenticated;

-- ---------- S2-13: product analytics, sent only after the visitor consents ----------
create table public.analytics_events (
  id         bigint generated always as identity primary key,
  session_id text not null check (session_id ~ '^[0-9a-f-]{36}$'),
  user_id    uuid default auth.uid() references auth.users(id) on delete set null,
  name       text not null check (name in (
               'page_view', 'sign_up', 'sign_in', 'chat_question', 'itinerary_generated', 'itinerary_saved',
               'destination_opened', 'booking_requested', 'expense_submitted', 'seller_applied')),
  props      jsonb not null default '{}' check (pg_column_size(props) <= 2000),
  path       text check (char_length(path) <= 200),
  created_at timestamptz not null default now()
);
create index analytics_events_name_time_idx on public.analytics_events(name, created_at desc);
alter table public.analytics_events enable row level security;
create policy analytics_insert on public.analytics_events for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
create policy analytics_select on public.analytics_events for select to authenticated
  using ((select private.is_admin()));
grant insert on public.analytics_events to anon, authenticated;
grant select on public.analytics_events to authenticated;

-- Activation per journey: distinct sessions reaching each step.
create or replace function public.analytics_funnel(p_days integer default 30)
returns table (name text, sessions bigint, events bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  return query select e.name, count(distinct e.session_id), count(*)
  from public.analytics_events e
  where e.created_at > now() - make_interval(days => greatest(1, least(p_days, 365)))
  group by e.name order by 2 desc;
end $$;

revoke execute on function public.platform_metrics(), public.ai_cost_summary(integer), public.analytics_funnel(integer),
  public.spend_summary() from public, anon;
grant execute on function public.platform_metrics(), public.ai_cost_summary(integer), public.analytics_funnel(integer),
  public.spend_summary() to authenticated;
