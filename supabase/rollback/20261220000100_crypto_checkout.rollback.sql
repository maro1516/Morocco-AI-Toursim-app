-- Rollback of 20261220000100_crypto_checkout.sql (MSJ-108 traveller checkout).
drop function if exists public.crypto_checkout_target(text);
drop function if exists public.crypto_quotes_by_tokens(text[]);
drop function if exists public.host_quote_booking(text, numeric, text, boolean, text);
drop function if exists private.crypto_quote_locked(uuid);
drop index if exists public.payments_one_open_per_request;
alter table public.guest_booking_requests
  drop constraint if exists guest_booking_requests_crypto_quote_pair,
  drop column if exists crypto_quoted_at, drop column if exists crypto_currency, drop column if exists crypto_amount;
delete from supabase_migrations.schema_migrations where version = '20261220000100';
