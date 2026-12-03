# Runbook: incident

**When:** the site or a key journey is down or wrong for users (smoke check fails, uptime alert, users report it).

1. **Confirm** (5 min): open https://moroccoaitour.com/, /destinations, /guides, /sahara. Run
   `E2E_BASE=https://moroccoaitour.com npx playwright test`. Check the Admin console → Latest client errors, and
   Supabase → Logs (edge functions, Postgres). Check https://status.supabase.com and https://status.firebase.google.com.
2. **Open a log line** in `docs/ops/postmortems/<date>-<short-name>.md` from the template: time noticed, symptoms.
3. **Stop the harm first:**
   - Bad website release → `docs/runbooks/rollback.md` (one command).
   - Bad migration → write a corrective migration; never delete data or buckets.
   - Edge Function failing → redeploy the previous version from git (`git checkout <sha> -- supabase/functions/<name>`, then deploy).
   - Abuse of AI quota → lower `LIMIT_PER_HOUR` in `supabase/functions/ai/index.ts` and redeploy, or remove the `GEMINI_API_KEY` secret (the site falls back to the built-in guide).
   - Suspected data exposure → also follow `data-breach.md` immediately.
4. **Tell users** if it lasts more than 30 minutes: a short note on the home page or the support channel (MSJ-137).
5. **Verify** the fix with the same checks as step 1.
6. **Postmortem** within 48 hours (template in `docs/ops/postmortems/`), and a Jira Bug linked to the cause.
