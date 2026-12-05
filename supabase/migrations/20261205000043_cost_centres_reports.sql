-- MSJ-222 (Perk benchmark): cost centres and projects with ERP codes, a spend summary computed in SQL, and
-- scheduled CSV reports for finance.
-- * Each expense and booking request can carry one cost centre of its own company (checked by trigger).
-- * spend_dashboard(from, to) runs with the caller's rights (RLS decides which claims count) and never adds
--   amounts in different currencies: MAD figures are reported, other currencies are counted separately.
-- * report_schedules: weekly or monthly CSV to a finance address. Sent by the Edge Function `spend-report`
--   (docs/runbooks/spend-reports.md); the e-mail carries only that company's figures.

create table if not exists public.cost_centres (
  id         uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  code       text not null check (code ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{0,39}$'),
  name       text not null check (char_length(btrim(name)) between 1 and 120),
  kind       text not null default 'cost_centre' check (kind in ('cost_centre', 'project')),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, code)
);

alter table public.expenses add column if not exists cost_centre_id uuid references public.cost_centres(id) on delete set null;
alter table public.bookings add column if not exists cost_centre_id uuid references public.cost_centres(id) on delete set null;
create index if not exists expenses_cost_centre_idx on public.expenses(cost_centre_id) where cost_centre_id is not null;

alter table public.cost_centres enable row level security;
create policy cost_centres_select on public.cost_centres for select to authenticated
  using (company_id = (select private.current_company_id()) or (select private.is_admin()));
create policy cost_centres_write on public.cost_centres for all to authenticated
  using ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'))
  with check ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'));

/** A claim or request may only be tagged with an active cost centre of its own company. */
create or replace function private.cost_centre_check()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.cost_centre_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.cost_centre_id is not distinct from old.cost_centre_id then return new; end if;
  if not exists (select 1 from public.cost_centres c where c.id = new.cost_centre_id and c.company_id = new.company_id and c.active) then
    raise exception 'Choose an active cost centre of your company';
  end if;
  return new;
end $$;
drop trigger if exists expenses_zz_cost_centre on public.expenses;
create trigger expenses_zz_cost_centre before insert or update of cost_centre_id, company_id on public.expenses
  for each row execute function private.cost_centre_check();
drop trigger if exists bookings_zz_cost_centre on public.bookings;
create trigger bookings_zz_cost_centre before insert or update of cost_centre_id, company_id on public.bookings
  for each row execute function private.cost_centre_check();

-- ---------- Spend summary (RLS applies: security invoker) ----------
create or replace function public.spend_dashboard(_from date default null, _to date default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with e as (
    select x.*, p.name as person, c.code as cc_code, c.name as cc_name
      from public.expenses x
      left join public.profiles p on p.id = x.user_id
      left join public.cost_centres c on c.id = x.cost_centre_id
     where x.status <> 'rejected'
       and (_from is null or x.expense_date >= _from) and (_to is null or x.expense_date <= _to)
  ), mad as (select * from e where currency = 'MAD')
  select jsonb_build_object(
    'currency', 'MAD',
    'total', coalesce((select sum(amount) from mad), 0),
    'claims', (select count(*) from mad),
    'compliance_rate', (select case when count(*) = 0 then null else round(100.0 * count(*) filter (where is_compliant) / count(*))::int end from mad),
    'other_currencies', coalesce((select jsonb_object_agg(currency, n) from (select currency, count(*) n from e where currency <> 'MAD' group by currency) o), '{}'::jsonb),
    'by_category', coalesce((select jsonb_agg(jsonb_build_object('key', category, 'total', s) order by s desc) from (select category, sum(amount) s from mad group by category) q), '[]'::jsonb),
    'by_cost_centre', coalesce((select jsonb_agg(jsonb_build_object('key', coalesce(cc_code || ' · ' || cc_name, '—'), 'total', s) order by s desc)
                                 from (select cc_code, cc_name, sum(amount) s from mad group by cc_code, cc_name) q), '[]'::jsonb),
    'top_spenders', coalesce((select jsonb_agg(jsonb_build_object('key', coalesce(nullif(person, ''), '—'), 'total', s) order by s desc)
                               from (select person, sum(amount) s from mad group by user_id, person order by s desc limit 5) q), '[]'::jsonb),
    'by_month', coalesce((select jsonb_agg(jsonb_build_object('key', m, 'total', s) order by m)
                           from (select to_char(expense_date, 'YYYY-MM') m, sum(amount) s from mad group by 1) q), '[]'::jsonb)
  );
$$;
revoke all on function public.spend_dashboard(date, date) from public, anon;
grant execute on function public.spend_dashboard(date, date) to authenticated;

-- ---------- Scheduled reports ----------
create table if not exists public.report_schedules (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies(id) on delete cascade,
  frequency       text not null check (frequency in ('weekly', 'monthly')),
  recipient_email text not null check (recipient_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(recipient_email) <= 200),
  last_sent_at    timestamptz,
  created_by      uuid default auth.uid() references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  unique (company_id, frequency, recipient_email)
);
alter table public.report_schedules enable row level security;
create policy report_schedules_rw on public.report_schedules for all to authenticated
  using ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'))
  with check ((select private.is_admin()) or private.is_company_role(company_id, 'finance_manager'));

/** Schedules whose period has passed since the last send (the Edge Function calls this with the service role). */
create or replace function private.due_report_schedules(_now timestamptz default now())
returns setof public.report_schedules language sql stable security definer set search_path = '' as $$
  select * from public.report_schedules s
   where s.last_sent_at is null
      or (s.frequency = 'weekly'  and s.last_sent_at <= _now - interval '7 days')
      or (s.frequency = 'monthly' and s.last_sent_at <= _now - interval '1 month');
$$;
revoke all on function private.due_report_schedules(timestamptz) from public, anon, authenticated;
grant execute on function private.due_report_schedules(timestamptz) to service_role;

-- The API exposes only the public schema, so the Edge Function reaches the list through this wrapper (service role only).
create or replace function public.due_report_schedules()
returns setof public.report_schedules language sql stable security definer set search_path = '' as $$
  select * from private.due_report_schedules(now());
$$;
revoke all on function public.due_report_schedules() from public, anon, authenticated;
grant execute on function public.due_report_schedules() to service_role;
