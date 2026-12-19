-- MSJ-513 (Viator benchmark): the day-before reminder e-mail. The Edge Function `booking-email` logs it as event
-- 'reminder' in booking_email_log, so each confirmed request gets at most one. Needs 20261213000100.
-- NOT APPLIED BY THE AGENT to production: owner approval, through the MSJ-368 process.
-- Rollback: supabase/rollback/20261219000200_booking_reminder_email.rollback.sql

alter table public.booking_email_log drop constraint if exists booking_email_log_event_check;
alter table public.booking_email_log add constraint booking_email_log_event_check
  check (event in ('requested', 'admin_new', 'approved', 'time_proposed', 'declined', 'confirmed', 'reminder'));
