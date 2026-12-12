-- Rollback of 20261211000056_crypto_payments.sql (MSJ-108, crypto adapter). Deletes every payment record:
-- export them first (select * from public.payments; select * from public.payment_events) if any exist.
drop function if exists public.payments_by_tokens(text[]);
drop function if exists public.record_payment_event(uuid, text, text, text, jsonb, numeric, text, numeric, text);
drop table if exists public.payment_events;
drop table if exists public.payments;
drop function if exists private.touch_payment();
drop function if exists private.payment_status_rank(text);
delete from supabase_migrations.schema_migrations where version = '20261211000056';
