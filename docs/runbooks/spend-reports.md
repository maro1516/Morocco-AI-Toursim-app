# Scheduled spend reports (MSJ-222)

Finance schedules a weekly or monthly CSV under **Company tools › Spend dashboard and reports**
(`public.report_schedules`, migration 043). The Edge Function `spend-report` sends the due ones once a day.

## What a report contains
- One CSV per schedule, built only from that schedule's company claims (date, merchant, category, type, amount,
  currency, status, compliant, ERP code). Text cells that start with `= + - @` are prefixed so a spreadsheet does not
  run them as formulas.
- The e-mail body holds the claim count and totals per currency only (no names). Currencies are never added together.

## Set-up (owner, once — Jira MSJ-95, label `human`)
1. E-mail provider: create a Resend account, verify the sending domain `moroccoaitour.com` (DNS records at Spaceship),
   create an API key. Check the current free-tier limits on resend.com before choosing a plan.
2. Secrets (Supabase › Edge Functions › Secrets): `RESEND_API_KEY`, `CRON_SECRET` (a long random string),
   optional `REPORT_FROM` (default `Morocco AI Tour <reports@moroccoaitour.com>`).
3. Deploy: `supabase functions deploy spend-report --no-verify-jwt` (it authenticates with `x-cron-secret`, not a user JWT).
4. Schedule it (SQL editor; needs the `pg_net` extension and the secret in Vault):
   ```sql
   select vault.create_secret('<same CRON_SECRET>', 'spend_report_cron_secret');
   select cron.schedule('spend-report-daily', '41 6 * * *', $$
     select net.http_post(
       url := 'https://bdketbmewlhnjbdzlkhb.supabase.co/functions/v1/spend-report',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret',
         (select decrypted_secret from vault.decrypted_secrets where name = 'spend_report_cron_secret')),
       body := '{}'::jsonb)
   $$);
   ```

## Without the provider
Nothing is sent and nothing is marked sent: the function answers `sent: 0` with the reason `RESEND_API_KEY not set`,
and the screen keeps saying "Not sent yet". Finance can always use "Download the CSV now".

## Check
`select * from public.report_schedules;` shows `last_sent_at` after each run. Function logs: Supabase › Edge Functions › spend-report.
