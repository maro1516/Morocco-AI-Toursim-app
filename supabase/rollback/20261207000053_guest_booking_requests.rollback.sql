-- Rollback of 20261207000053_guest_booking_requests.sql (MSJ-411). Deletes every guest booking request:
-- export them first (select * from public.guest_booking_requests) if any were sent.
drop function if exists public.booking_requests_by_tokens(text[]);
drop function if exists public.submit_booking_request(text, jsonb, date, date, int, text, text, text, text, text);
drop table if exists public.guest_booking_requests;
drop function if exists private.touch_guest_booking_request();
drop function if exists private.guest_token_hash(text);
delete from supabase_migrations.schema_migrations where version = '20261207000053';
