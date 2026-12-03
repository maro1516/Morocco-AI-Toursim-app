-- MSJ-61 feedback and rating · MSJ-121 weekly metrics for admins.

-- ---------- MSJ-61: anyone may leave a rating and a comment; only admins read them ----------
create table public.feedback (
  id         bigint generated always as identity primary key,
  user_id    uuid default auth.uid() references auth.users(id) on delete set null,
  rating     smallint not null check (rating between 1 and 5),
  message    text check (char_length(message) <= 1000),
  path       text check (char_length(path) <= 200),
  release    text check (char_length(release) <= 40),
  created_at timestamptz not null default now()
);
create index feedback_time_idx on public.feedback(created_at desc);
alter table public.feedback enable row level security;
-- user_id is always the caller (or null for guests): nobody can post feedback as someone else.
create policy feedback_insert on public.feedback for insert to anon, authenticated
  with check (user_id is not distinct from (select auth.uid()));
create policy feedback_select on public.feedback for select to authenticated
  using ((select private.is_admin()));
create policy feedback_delete on public.feedback for delete to authenticated
  using ((select private.is_admin()));

-- Kept 24 months, like other support records (privacy policy).
create or replace function private.purge_expired_feedback()
returns void language sql security definer set search_path = '' as $$
  delete from public.feedback where created_at < now() - interval '24 months';
$$;
revoke execute on function private.purge_expired_feedback() from public;
select cron.schedule('purge-expired-feedback', '20 3 * * *', 'select private.purge_expired_feedback()');

-- ---------- MSJ-121: one row per ISO week (Monday start), newest first ----------
-- Activation = new users who saved a trip or sent a booking request in their first 7 days.
-- Retention = users active (AI use, saved trip or booking) in the week and also the week before.
-- Revenue = confirmed booking amounts (bookings are requests; no payment is taken on the platform).
create or replace function public.weekly_metrics(p_weeks integer default 8)
returns table (week_start date, new_users bigint, activated_users bigint, consented_sessions bigint,
               itineraries_generated bigint, booking_requests bigint, bookings_confirmed bigint,
               confirmed_amount numeric, active_users bigint, retained_users bigint, ai_tokens bigint,
               feedback_count bigint, feedback_avg numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  return query
  with weeks as (
    select generate_series(date_trunc('week', now()) - make_interval(weeks => greatest(1, least(p_weeks, 52)) - 1),
                           date_trunc('week', now()), interval '1 week')::date as ws
  ),
  activity as (
    select user_id, created_at from public.ai_usage where user_id is not null
    union all select user_id, created_at from public.saved_itineraries
    union all select user_id, created_at from public.bookings
  ),
  active as (
    select distinct date_trunc('week', created_at)::date as ws, user_id from activity
  )
  select w.ws,
    (select count(*) from public.profiles p where p.created_at >= w.ws and p.created_at < w.ws + 7),
    (select count(*) from public.profiles p where p.created_at >= w.ws and p.created_at < w.ws + 7
       and (exists (select 1 from public.saved_itineraries s where s.user_id = p.id and s.created_at < p.created_at + interval '7 days')
         or exists (select 1 from public.bookings b where b.user_id = p.id and b.created_at < p.created_at + interval '7 days'))),
    (select count(distinct e.session_id) from public.analytics_events e where e.created_at >= w.ws and e.created_at < w.ws + 7),
    (select count(*) from public.analytics_events e where e.name = 'itinerary_generated' and e.created_at >= w.ws and e.created_at < w.ws + 7),
    (select count(*) from public.bookings b where b.created_at >= w.ws and b.created_at < w.ws + 7),
    (select count(*) from public.bookings b where b.status = 'confirmed' and b.created_at >= w.ws and b.created_at < w.ws + 7),
    (select coalesce(sum(b.amount), 0) from public.bookings b where b.status = 'confirmed' and b.created_at >= w.ws and b.created_at < w.ws + 7),
    (select count(*) from active a where a.ws = w.ws),
    (select count(*) from active a where a.ws = w.ws and exists (select 1 from active b where b.user_id = a.user_id and b.ws = w.ws - 7)),
    (select coalesce(sum(u.tokens), 0)::bigint from public.ai_usage u where u.created_at >= w.ws and u.created_at < w.ws + 7),
    (select count(*) from public.feedback f where f.created_at >= w.ws and f.created_at < w.ws + 7),
    (select round(avg(f.rating), 2) from public.feedback f where f.created_at >= w.ws and f.created_at < w.ws + 7)
  from weeks w
  order by w.ws desc;
end $$;
revoke execute on function public.weekly_metrics(integer) from public, anon;
grant execute on function public.weekly_metrics(integer) to authenticated;
