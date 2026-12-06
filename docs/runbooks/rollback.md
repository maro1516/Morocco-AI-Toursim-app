# Runbook: rollback

**Website (Firebase Hosting)**
- Automatic: `scripts/deploy.sh` redeploys the previous release by itself when a smoke route is not 200.
- Manual, from the release folder: `cd ../releases/<previous-timestamp> && npx firebase-tools@13 deploy --only hosting --project gen-lang-client-0843107815`.
- Manual, from the console: Firebase console → Hosting → Release history → previous release → "Rollback".
- Then check `/`, `/destinations`, `/guides`, `/sahara` return 200 and run the Playwright smoke test.

- One release, through git (keeps master equal to prod): `scripts/rollback-release.sh <merge-sha> master`
  opens a revert PR; merging it redeploys production. Same for `preprod`.

**Edge Functions**
- `git log supabase/functions/<name>` → `git checkout <good-sha> -- supabase/functions/<name>` → `supabase functions deploy <name>`.

**Database**
- Migrations are not rolled back by deleting them. Write a new migration that reverses the change
  (for example `drop policy …; create policy …`), apply it, run `supabase/tests/rls_isolation.sql`.
- Data restore needs Supabase backups (daily backups and point-in-time recovery come with the Pro plan, MSJ-134).
