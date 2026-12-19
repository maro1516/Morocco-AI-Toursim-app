# Booking e-mails (MSJ-110)

The Edge Function `booking-email` sends, with Resend, plain-text e-mails in the request's language (en, fr, ar):
- **Request received** (traveller): reference, dates, guests and the private link. Sent when the browser calls the
  function right after `submit_booking_request`; the function checks the token against the stored hash first.
- **Host answered** (traveller): approved, other dates proposed, declined, confirmed. One e-mail per status, sent by
  the 10-minute cron run. No link in these (the server never stores the token): they point to the first e-mail.
- **Day-before reminder** (traveller, MSJ-513): the 10-minute cron run sends one e-mail the day before a confirmed
  trip, from 8:00 Morocco time, with the dates, the meeting point and the host's WhatsApp (no private link).
  Needs migration `20261219000200_booking_reminder_email.sql` (adds the `reminder` event to the log).
- **New request** (founders): one e-mail per new request to `BOOKING_ADMIN_EMAIL`, without the traveller's e-mail or phone.

`public.booking_email_log` (migration 20261213000100) records each e-mail sent, so none goes twice.

## Set-up (owner, once: Jira MSJ-95, label `human`)
1. Resend account and verified domain `moroccoaitour.com` (same as docs/runbooks/spend-reports.md, step 1).
2. Secrets (Supabase › Edge Functions › Secrets): `RESEND_API_KEY`, `CRON_SECRET` (shared with spend-report),
   `BOOKING_ADMIN_EMAIL`, optional `BOOKING_FROM` (default `Morocco AI Tour <bookings@moroccoaitour.com>`),
   `SITE_URL` (default `https://moroccoaitour.com`; set the preprod address on preprod).
3. Apply migration `20261213000100_booking_emails_weekly_report.sql`.
4. Deploy: `supabase functions deploy booking-email` (verify_jwt is off in config.toml).
5. Schedule the cron run (SQL editor; uses the Vault secret from spend-reports.md):
   ```sql
   select cron.schedule('booking-email-10min', '*/10 * * * *', $$
     select net.http_post(
       url := 'https://bdketbmewlhnjbdzlkhb.supabase.co/functions/v1/booking-email',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret',
         (select decrypted_secret from vault.decrypted_secrets where name = 'spend_report_cron_secret')),
       body := '{}'::jsonb)
   $$);
   ```

## Without the provider
Nothing is sent and nothing is logged: the response gives the reason `RESEND_API_KEY not set`. The request flow is
unchanged (the private link stays on screen), and the e-mails go out on the first run after the key is set
(status e-mails cover the last 14 days).

## Check
`select * from public.booking_email_log order by sent_at desc;` and the function logs in Supabase.
