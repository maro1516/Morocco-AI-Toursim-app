-- MSJ-225 (Perk benchmark): duty of care. Travel and finance managers see where their company's people are travelling
-- for work, from declared business trips only (city and dates; never live location). Travellers can opt out.
-- Official advisories and the emergency sheet are static data in the app (data/advisories.json, data/sahara.json).
-- Processing recorded in docs/security/processing-register.md for the CNDP filing (MSJ-185).

alter table public.profiles add column if not exists duty_of_care_opt_out boolean not null default false;

/** Trips overlapping [from, to] of the caller's company, without opted-out people. Managers only. */
create or replace function public.company_travellers(_from date, _to date)
returns table (trip_id uuid, user_id uuid, traveller text, country text, city text, start_date date, end_date date)
language plpgsql stable security definer set search_path = '' as $$
declare co uuid := private.current_company_id();
begin
  if co is null or not (private.is_admin() or private.is_company_role(co, 'travel_manager') or private.is_company_role(co, 'finance_manager')) then
    raise exception 'Only travel or finance managers can see who is travelling';
  end if;
  if _from is null or _to is null or _to < _from or _to - _from > 366 then
    raise exception 'Choose a period of at most one year';
  end if;
  return query
    select t.id, t.user_id, coalesce(nullif(p.name, ''), p.email, '—'), t.country, t.city, t.start_date, t.end_date
      from public.business_trips t
      join public.profiles p on p.id = t.user_id
     where t.company_id = co
       and not p.duty_of_care_opt_out
       and t.start_date <= _to and t.end_date >= _from
     order by t.start_date, t.city;
end $$;
revoke all on function public.company_travellers(date, date) from public, anon;
grant execute on function public.company_travellers(date, date) to authenticated;

/** A traveller turns being shown on or off (only for themselves). */
create or replace function public.set_duty_of_care_opt_out(_opt_out boolean)
returns void language sql security definer set search_path = '' as $$
  update public.profiles set duty_of_care_opt_out = coalesce(_opt_out, false) where id = (select auth.uid());
$$;
revoke all on function public.set_duty_of_care_opt_out(boolean) from public, anon;
grant execute on function public.set_duty_of_care_opt_out(boolean) to authenticated;
