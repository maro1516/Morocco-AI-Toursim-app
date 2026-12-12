-- MSJ-500: how each partner pays the platform once the pilot ends.
-- The owner chose a mixed model on 2026-12-12: a monthly subscription for shops (bazaars, restaurants),
-- a commission on each confirmed booking for the others (riads, agencies, experiences, chauffeurs).
-- No amount is set here: an admin enters each partner's terms. With no terms, the partner is in the free pilot.
-- Additive only. Rollback: supabase/rollback/20261212100000_partner_billing_terms.rollback.sql

-- ---------- 1. Default model by kind (mirrored in services/billing.ts) ----------
create or replace function private.default_billing_model(_kind text)
returns text language sql immutable set search_path = '' as $$
  select case
    when _kind in ('bazaar', 'restaurant') then 'subscription'
    when _kind = 'client_company' then 'none'
    else 'commission' end;
$$;
grant execute on function private.default_billing_model(text) to authenticated;

-- ---------- 2. Terms, one row per period ----------
create table if not exists public.billing_terms (
  id               uuid primary key default gen_random_uuid(),
  organisation_id  uuid not null references public.organisations(id) on delete cascade,
  model            text not null check (model in ('pilot_free', 'commission', 'subscription')),
  commission_bps   integer check (commission_bps between 0 and 5000),
  monthly_fee_mad  numeric(10, 2) check (monthly_fee_mad >= 0 and monthly_fee_mad <= 100000),
  starts_on        date not null,
  ends_on          date,
  note             text check (char_length(note) <= 280),
  set_by           uuid references auth.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  -- Each model carries exactly its own amount.
  constraint billing_terms_amount_fits_model check (
    (model = 'commission'   and commission_bps is not null and monthly_fee_mad is null) or
    (model = 'subscription' and monthly_fee_mad is not null and commission_bps is null) or
    (model = 'pilot_free'   and commission_bps is null and monthly_fee_mad is null)),
  constraint billing_terms_period check (ends_on is null or ends_on >= starts_on)
);
comment on table public.billing_terms is 'MSJ-500: what each partner pays the platform, by period. Written only by public.admin_set_billing_terms().';
-- At most one open period per organisation.
create unique index if not exists billing_terms_one_open on public.billing_terms (organisation_id) where ends_on is null;
create index if not exists billing_terms_org_idx on public.billing_terms (organisation_id, starts_on desc);
create index if not exists billing_terms_set_by_idx on public.billing_terms (set_by);

alter table public.billing_terms enable row level security;
create policy billing_terms_read on public.billing_terms for select to authenticated
  using ((select private.is_admin()) or (select private.is_member(organisation_id)));
-- No write policy: rows come from public.admin_set_billing_terms().
revoke all on public.billing_terms from anon, authenticated;
grant select on public.billing_terms to authenticated;

-- ---------- 3. Admin sets new terms; the open period ends the day before ----------
create or replace function public.admin_set_billing_terms(_org uuid, _model text, _commission_bps integer default null,
                                                          _monthly_fee_mad numeric default null, _starts_on date default null,
                                                          _note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  k text;
  start_day date := coalesce(_starts_on, current_date);
  open_start date;
  tid uuid;
begin
  if not private.is_admin() then raise exception 'admins only'; end if;
  select kind into k from public.organisations where id = _org;
  if k is null then raise exception 'unknown organisation'; end if;
  if k = 'client_company' then raise exception 'client companies are not billed as partners'; end if;
  if start_day < current_date then raise exception 'terms cannot start in the past'; end if;

  select starts_on into open_start from public.billing_terms where organisation_id = _org and ends_on is null for update;
  if open_start is not null then
    if start_day <= open_start then raise exception 'new terms must start after %', open_start; end if;
    update public.billing_terms set ends_on = start_day - 1 where organisation_id = _org and ends_on is null;
  end if;

  insert into public.billing_terms (organisation_id, model, commission_bps, monthly_fee_mad, starts_on, note, set_by)
  values (_org, _model, _commission_bps, _monthly_fee_mad, start_day,
          nullif(left(btrim(coalesce(_note, '')), 280), ''), (select auth.uid()))
  returning id into tid;

  perform private.emit_event('billing.terms_set', 'organisation', _org, _org, null,
                             jsonb_build_object('model', _model, 'starts_on', start_day));
  return tid;
end $$;
revoke all on function public.admin_set_billing_terms(uuid, text, integer, numeric, date, text) from public, anon;
grant execute on function public.admin_set_billing_terms(uuid, text, integer, numeric, date, text) to authenticated;

-- ---------- 4. Terms in force today, for the partner space and the admin queue ----------
create or replace view public.billing_terms_current with (security_invoker = true) as
  select o.id as organisation_id, o.kind,
         private.default_billing_model(o.kind) as default_model,
         coalesce(t.model, 'pilot_free') as model,
         t.commission_bps, t.monthly_fee_mad, t.starts_on, t.ends_on,
         (select n.starts_on from public.billing_terms n
           where n.organisation_id = o.id and n.starts_on > current_date order by n.starts_on limit 1) as next_starts_on,
         (select n.model from public.billing_terms n
           where n.organisation_id = o.id and n.starts_on > current_date order by n.starts_on limit 1) as next_model
    from public.organisations o
    left join public.billing_terms t
      on t.organisation_id = o.id and t.starts_on <= current_date and (t.ends_on is null or t.ends_on >= current_date)
   where o.kind <> 'client_company'
     and ((select private.is_admin()) or (select private.is_member(o.id)));
revoke all on public.billing_terms_current from anon;
grant select on public.billing_terms_current to authenticated;
