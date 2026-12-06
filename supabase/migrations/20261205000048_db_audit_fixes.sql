-- MSJ-369 / MSJ-370 (epic MSJ-359, audit 2026-12-05). No data change, no behaviour change.
--   1. Index the 12 foreign keys the performance advisor lists as uncovered.
--   2. Drop policy_groups_company_idx: covered by the unique (company_id, name).
--   3. One permissive SELECT policy per table: the FOR ALL "*_write" policies become
--      INSERT / UPDATE / DELETE policies with the same rule (advisor: multiple_permissive_policies).
--   4. profiles.name: keep one length rule (120, as the Profile screen allows).
-- Revert: drop the new indexes and *_insert/_update/_delete policies, recreate the FOR ALL policies
--         from migrations 003, 024, 025, 041, 042, 043 and the old profiles_name_check.

-- ---------- 1. Foreign key indexes ----------
create index if not exists blocked_properties_created_by_idx on public.blocked_properties (created_by);
create index if not exists bookings_cost_centre_idx         on public.bookings (cost_centre_id) where cost_centre_id is not null;
create index if not exists business_trips_user_idx          on public.business_trips (user_id, start_date desc);
create index if not exists card_transactions_created_by_idx on public.card_transactions (created_by);
create index if not exists card_transactions_user_idx       on public.card_transactions (user_id);
create index if not exists expenses_trip_idx                on public.expenses (trip_id) where trip_id is not null;
create index if not exists partners_city_idx                on public.partners (city_id);
create index if not exists profiles_policy_group_idx        on public.profiles (policy_group_id) where policy_group_id is not null;
create index if not exists report_schedules_created_by_idx  on public.report_schedules (created_by);
create index if not exists supplier_invoices_approver_idx   on public.supplier_invoices (approver_id) where approver_id is not null;
create index if not exists supplier_invoices_booking_idx    on public.supplier_invoices (booking_id) where booking_id is not null;
create index if not exists supplier_invoices_submitted_by_idx on public.supplier_invoices (submitted_by);

-- ---------- 2. Redundant index ----------
drop index if exists public.policy_groups_company_idx;

-- ---------- 3. Split FOR ALL write policies ----------
create function pg_temp.split_write(_table text, _policy text, _rule text) returns void language plpgsql as $$
begin
  execute format('drop policy if exists %I on public.%I', _policy, _table);
  execute format('create policy %I on public.%I for insert to authenticated with check (%s)', _policy || '_insert', _table, _rule);
  execute format('create policy %I on public.%I for update to authenticated using (%s) with check (%s)', _policy || '_update', _table, _rule, _rule);
  execute format('create policy %I on public.%I for delete to authenticated using (%s)', _policy || '_delete', _table, _rule);
end $$;

select pg_temp.split_write('cities',                'cities_write',        '(select private.is_admin())');
select pg_temp.split_write('hidden_gems',           'hidden_gems_admin',   '(select private.is_admin())');
select pg_temp.split_write('vat_rules',             'vat_rules_admin',     '(select private.is_admin())');
select pg_temp.split_write('company_card_rules',    'card_rules_write',    '(select private.is_admin()) or private.is_company_role(company_id, ''finance_manager''::app_role)');
select pg_temp.split_write('company_expense_rates', 'expense_rates_write', '(select private.is_admin()) or private.is_company_role(company_id, ''finance_manager''::app_role)');
select pg_temp.split_write('cost_centres',          'cost_centres_write',  '(select private.is_admin()) or private.is_company_role(company_id, ''finance_manager''::app_role)');
select pg_temp.split_write('per_diem_rates',        'per_diem_rates_write','(select private.is_admin()) or private.is_company_role(company_id, ''finance_manager''::app_role)');

-- Admins read every gem through the old FOR ALL policy; keep that on a signed-in-only SELECT policy
-- (anon cannot call private.is_admin), so each role still has exactly one SELECT policy.
drop policy if exists hidden_gems_read on public.hidden_gems;
create policy hidden_gems_read on public.hidden_gems for select to anon
  using (published and week_start <= current_date);
create policy hidden_gems_read_signed_in on public.hidden_gems for select to authenticated
  using ((published and week_start <= current_date) or (select private.is_admin()));

-- ---------- 4. profiles.name ----------
alter table public.profiles drop constraint if exists profiles_name_check;
alter table public.profiles drop constraint if exists profiles_name_len;
alter table public.profiles add constraint profiles_name_len check (char_length(name) <= 120);
