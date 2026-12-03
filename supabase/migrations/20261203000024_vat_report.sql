-- MSJ-34: Moroccan VAT (TVA) report computed in Postgres from real expenses.
-- Replaces the mock "VAT recovery" screen, which showed invented figures and treated hotel and
-- meal VAT as recoverable. Rules (Code Général des Impôts 2026, after the 2024-2026 reform):
--   * two rates: 20 % standard (art. 98), 10 % reduced (art. 99: hotels, restaurants, road transport);
--   * art. 106-I excludes from deduction: mission, reception and representation costs, hotel stays,
--     restaurant meals and passenger transport (unless a permanent staff-transport contract exists);
--   * deduction needs a compliant invoice: the supplier's ICE (15 digits), art. 101 conditions.
-- The table is reference data the finance team can review; it is not tax advice (see the screen note).

create table public.vat_rules (
  category    text primary key check (char_length(category) between 1 and 100),
  rate        numeric(4,2) not null check (rate in (0, 10, 20)),
  deductible  boolean not null,
  legal_ref   text not null check (char_length(legal_ref) between 1 and 300),
  note        text not null default '' check (char_length(note) <= 500),
  updated_at  timestamptz not null default now()
);
comment on table public.vat_rules is 'MSJ-34: VAT rate and deductibility per expense category (CGI 2026). Reviewed by an accountant before relying on it.';

insert into public.vat_rules (category, rate, deductible, legal_ref, note) values
  ('Accommodation', 10, false, 'CGI art. 99 (10 %); art. 106-I (hébergement exclu)',
   'Hotel stays: the VAT is not deductible.'),
  ('Meals', 10, false, 'CGI art. 99 (10 %); art. 106-I-6° (frais de mission et de réception)',
   'Restaurant meals on a trip: the VAT is not deductible.'),
  ('Client Entertainment', 20, false, 'CGI art. 106-I-6° (frais de réception et de représentation)',
   'Reception and representation costs: not deductible. The rate depends on the supplier; the receipt VAT is used when entered.'),
  ('Transport', 20, false, 'CGI art. 99 (road 10 %, air and rail 20 %); art. 106-I (transport de personnes exclu)',
   'Passenger transport: not deductible unless the company has a permanent staff-transport contract. Rate is 10 % for road transport; enter the receipt VAT.'),
  ('Other', 20, true, 'CGI art. 98 (20 %); art. 101 (conditions du droit à déduction)',
   'Deductible when used for the business and backed by an invoice showing the supplier ICE.');

alter table public.vat_rules enable row level security;
create policy vat_rules_select on public.vat_rules for select to authenticated using (true);
create policy vat_rules_admin on public.vat_rules for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select on public.vat_rules to authenticated;
grant insert, update, delete on public.vat_rules to authenticated; -- admin only, via the policy above

create trigger vat_rules_touch before update on public.vat_rules
  for each row execute function private.touch_updated_at();

-- Supplier ICE (Identifiant Commun de l'Entreprise): 15 digits, optional.
alter table public.expenses add column supplier_ice text
  check (supplier_ice is null or supplier_ice ~ '^[0-9]{15}$');

-- One line per expense the caller may already see (security_invoker: the expenses RLS applies).
create view public.vat_lines with (security_invoker = on) as
with x as (
  select e.*, coalesce(r.rate, 20) as vat_rate, coalesce(r.deductible, false) as rule_deductible,
         r.legal_ref, (r.category is null) as no_rule
  from public.expenses e
  left join public.vat_rules r on r.category = e.category
)
select
  x.id, x.user_id, x.company_id, x.expense_date, x.merchant, x.category, x.amount, x.currency, x.status,
  x.supplier_ice, x.vat_rate,
  case when x.currency <> 'MAD' then 0
       when x.tax_amount > 0 then x.tax_amount
       else round(x.amount * x.vat_rate / (100 + x.vat_rate), 2) end as vat_amount,
  (x.tax_amount > 0) as vat_from_receipt,
  (x.currency = 'MAD' and x.rule_deductible and x.supplier_ice is not null and x.status = 'approved') as deductible,
  case
    when x.currency <> 'MAD' then 'Paid in ' || x.currency || ': not Moroccan VAT'
    when not x.rule_deductible then 'Excluded from deduction (' || coalesce(x.legal_ref, 'CGI art. 106') || ')'
    when x.supplier_ice is null then 'Missing supplier ICE on the invoice'
    when x.status <> 'approved' then 'Waiting for approval'
    else 'Deductible (' || x.legal_ref || ')'
  end as reason,
  x.no_rule
from x;
comment on view public.vat_lines is 'MSJ-34: VAT per expense; deductible only for approved MAD expenses in a deductible category with a supplier ICE.';
grant select on public.vat_lines to authenticated;
