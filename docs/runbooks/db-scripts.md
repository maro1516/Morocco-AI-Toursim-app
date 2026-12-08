# Running database scripts from a phone

Workflow: `.github/workflows/db-scripts.yml` ("Database scripts"). Nobody pastes SQL by hand any more.

## One-time set-up (owner, about 5 minutes in a phone browser)
1. Supabase dashboard > project **moroccoaitour-preprod** (`enxrdrnxymkzmdregfly`) > **Connect** > **Session pooler** >
   copy the URI (`postgresql://postgres.enxrdrnxymkzmdregfly:[PASSWORD]@aws-…pooler.supabase.com:5432/postgres`)
   and put the database password in it (Project settings > Database > reset it if unknown).
   Use the *session pooler*: GitHub runners have no IPv6, and the direct connection is IPv6 only.
2. GitHub > repo > Settings > Environments > **preprod** > Add environment secret `SUPABASE_DB_URL_PREPROD` = that URI.
3. Same for production when ready: Settings > Environments > **production** > secret `SUPABASE_DB_URL_PROD`
   (URI of `bdketbmewlhnjbdzlkhb`), and tick **Required reviewers: maro1516**. Without a reviewer the production
   job would run without asking: do not skip this.

## Preprod
- Runs by itself after every merge into `preprod` that touches `supabase/migrations/`.
- By hand: Actions > Database scripts > Run workflow > target `preprod`.
- It applies every missing migration (scripts/preprod-catchup.sh), one transaction each, and is safe to re-run.
- It refuses to run if the URI points at the production project.

## Production
1. An agent commits the file (a new migration, or a script under `supabase/ops/`) and asks for a go.
2. Run workflow > target `production`, `file` = its path, `dry_run` ticked (default). The run waits for approval.
3. Approve it in the GitHub app (notification "Review pending deployments"). A dry run rolls back: read the log.
4. Run again with `dry_run` unticked and approve. A migration gets its history row with the file's version (MSJ-368).
