# Weekly metrics e-mail (MSJ-121)

Every Monday the Edge Function `weekly-report` reads `public.weekly_metrics` and e-mails the last full week to the
founders: sessions, itineraries, accounts, booking requests and confirmations (platform bookings and no-account
requests), activation, retention, feedback, AI tokens and AI cost per active user. Each figure shows the change
from the week before. The same figures stay in the admin dashboard.

## Set-up (owner, once)
1. Resend and `CRON_SECRET` as in docs/runbooks/booking-emails.md.
2. Secrets: `WEEKLY_REPORT_TO` (one or more addresses, comma-separated), optional `AI_COST_PER_MILLION_TOKENS`
   (USD, from the Gemini price page on the day you set it), optional `REPORT_FROM`.
3. Apply migration `20261213000100_booking_emails_weekly_report.sql` (lets the service role read weekly_metrics).
4. Deploy: `supabase functions deploy weekly-report`.
5. Schedule (Monday 07:00 UTC):
   ```sql
   select cron.schedule('weekly-report-monday', '0 7 * * 1', $$
     select net.http_post(
       url := 'https://bdketbmewlhnjbdzlkhb.supabase.co/functions/v1/weekly-report',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret',
         (select decrypted_secret from vault.decrypted_secrets where name = 'spend_report_cron_secret')),
       body := '{}'::jsonb)
   $$);
   ```

## Without the provider
The function answers `sent: false` with the reason; nothing is marked sent.
