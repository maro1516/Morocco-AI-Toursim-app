-- Rollback for 20261212100000_partner_billing_terms.sql (MSJ-500). Drops only what that migration added.
-- Billing terms are lost; the 'billing.terms_set' rows stay in the append-only journal.
begin;
drop view if exists public.billing_terms_current;
drop function if exists public.admin_set_billing_terms(uuid, text, integer, numeric, date, text);
drop table if exists public.billing_terms;
drop function if exists private.default_billing_model(text);
commit;
