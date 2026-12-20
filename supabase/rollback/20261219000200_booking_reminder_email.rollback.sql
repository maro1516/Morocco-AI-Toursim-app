-- Rollback for 20261219000200_booking_reminder_email.sql (MSJ-513): removes the reminder rows and the event.
begin;
delete from public.booking_email_log where event = 'reminder';
alter table public.booking_email_log drop constraint if exists booking_email_log_event_check;
alter table public.booking_email_log add constraint booking_email_log_event_check
  check (event in ('requested', 'admin_new', 'approved', 'time_proposed', 'declined', 'confirmed'));
commit;
