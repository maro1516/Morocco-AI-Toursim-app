-- MSJ-110 + MSJ-121: booking e-mails and the weekly metrics e-mail.
--   * booking_email_log: one row per (request reference, e-mail event) once that e-mail has been sent, so the
--     Edge Function `booking-email` never sends the same e-mail twice. Written only by the service role.
--   * weekly_metrics: booking requests and confirmations now also count the no-account requests of migration 053
--     (guest_booking_requests), which is where every real request has landed since 7 Dec. Same signature as
--     migration 011, so the admin dashboard keeps working. The service role may call it too, for the
--     Monday e-mail sent by the Edge Function `weekly-report`.
-- NOT APPLIED BY THE AGENT to production: owner approval, through the MSJ-368 process.
-- Rollback: supabase/rollback/20261213000100_booking_emails_weekly_report.rollback.sql

create table public.booking_email_log (
  ref      text not null,
  event    text not null check (event in ('requested', 'admin_new', 'approved', 'time_proposed', 'declined', 'confirmed')),
  sent_at  timestamptz not null default now(),
  primary key (ref, event)
);
alter table public.booking_email_log enable row level security;
-- No policy: only the service role (which bypasses RLS) reads and writes the log.
revoke all on public.booking_email_log from anon, authenticated;

create or replace function public.weekly_metrics(p_weeks integer default 8)
returns table (week_start date, new_users bigint, activated_users bigint, consented_sessions bigint,
               itineraries_generated bigint, booking_requests bigint, bookings_confirmed bigint,
               confirmed_amount numeric, active_users bigint, retained_users bigint, ai_tokens bigint,
               feedback_count bigint, feedback_avg numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not ((select private.is_admin()) or (select auth.role()) = 'service_role') then
    raise exception 'admins only' using errcode = '42501';
  end if;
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
    (select count(*) from public.bookings b where b.created_at >= w.ws and b.created_at < w.ws + 7)
      + (select count(*) from public.guest_booking_requests g where g.created_at >= w.ws and g.created_at < w.ws + 7),
    (select count(*) from public.bookings b where b.status = 'confirmed' and b.created_at >= w.ws and b.created_at < w.ws + 7)
      + (select count(*) from public.guest_booking_requests g where g.status = 'confirmed' and g.created_at >= w.ws and g.created_at < w.ws + 7),
    -- Guest requests carry no amount (the host sets the price and is paid on site), so only platform bookings add here.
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
grant execute on function public.weekly_metrics(integer) to authenticated, service_role;
