-- MSJ-79 A/B testing: exposure event and an admin results function.
alter table public.analytics_events drop constraint analytics_events_name_check;
alter table public.analytics_events add constraint analytics_events_name_check check (name in (
  'page_view', 'sign_up', 'sign_in', 'chat_question', 'itinerary_generated', 'itinerary_saved',
  'destination_opened', 'booking_requested', 'expense_submitted', 'seller_applied',
  'plan_from_destination', 'experiment_view'));

-- Per variant: consented sessions that saw the experiment, and how many of them reached the goal event
-- afterwards in the same session. Only sessions that accepted analytics are counted.
create or replace function public.experiment_results(p_exp text, p_goal text, p_days integer default 30)
returns table (variant text, sessions bigint, converted bigint, conversion_pct numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  return query
  with exp as (
    select e.session_id, e.props->>'variant' as v, min(e.created_at) as first_seen
    from public.analytics_events e
    where e.name = 'experiment_view' and e.props->>'exp' = p_exp
      and e.created_at > now() - make_interval(days => greatest(1, least(p_days, 365)))
    group by 1, 2
  )
  select x.v, count(*), count(*) filter (where exists (
      select 1 from public.analytics_events g
      where g.session_id = x.session_id and g.name = p_goal and g.created_at >= x.first_seen)),
    round(100.0 * count(*) filter (where exists (
      select 1 from public.analytics_events g
      where g.session_id = x.session_id and g.name = p_goal and g.created_at >= x.first_seen)) / nullif(count(*), 0), 1)
  from exp x group by x.v order by x.v;
end $$;
revoke execute on function public.experiment_results(text, text, integer) from public, anon;
grant execute on function public.experiment_results(text, text, integer) to authenticated;
