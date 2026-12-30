# Runbook: migration history (MSJ-368)

`supabase db push` decides what to run by comparing the **versions** in
`supabase_migrations.schema_migrations` with the file names in `supabase/migrations/`.
If they differ, it replays migrations that are already applied, or refuses to run.

Check any database, read-only: `SUPABASE_ACCESS_TOKEN=… npm run check:migrations -- --project <ref>`
(workflow `Migration history` runs it daily: production against the files on `master`, preprod against the
files on `preprod`, since each branch deploys to its own database; add `--pending 56,230000` for files the owner
has not approved yet).

## What was wrong (checked 2026-12-05/06, read-only)

Production migrations were applied through the dashboard / MCP `apply_migration`, which records the
**time of application** as the version (`20261204192420_iam`) instead of the file's (`20261204000030_iam`).

| Production history | Count | Notes |
| --- | --- | --- |
| Same SQL as the file, other version | 39 | SQL compared with comments removed. 002 differs only by the later `to_regprocedure` guard (same effect in prod, the function exists). 018 was applied in two steps. |
| Row with no file | 1 | `20261202113858_approval_notifications_own_action`: second step of 018, already in the 018 file. |
| File run by hand, no row | 1 | `008_owner_admin` (SQL editor). Effect present: the owner has the admin role. |
| Not applied | 2 | `033_support_leads` (no `leads`/`support_agents` tables), `034_youth_analytics_events` (check constraint without the youth events). |

**Update 2026-12-08 (read-only):** production now has 50 rows. 033, 034 and 048-055 are recorded with their
file versions; the 40 timestamped rows above are unchanged (snapshot `supabase/ops/msj368_prod_history_2026-12-08.txt`).
Nothing is pending any more: only the history repair is left.

Preprod (`enxrdrnxymkzmdregfly`) is only partly migrated (9 rows, 18 tables) because its CI secrets are
missing (MSJ-295), and its 034 row has a timestamp version too (`20261205110327`).

**Preprod catch-up (2026-12-07, MSJ-273/295):** the 034 row was renamed to `20261205000034` and 005 + 009 were
applied with their file versions. The rest (011-033, 040-055) goes through `scripts/preprod-catchup.sh`: one
transaction per missing migration, file version recorded, skipped if already there, and 034's event list
re-asserted after 019. Rehearsed on a local copy of the preprod state: 41 applied, 50 rows, rerun applies 0,
`guest_booking_msj411` 11/11, `booking_flow_msj412` 25/25, `security_definer_msj371` 14/14. Once preprod is in
step, the CI `database` job (`supabase db push`) keeps it there when its secrets are set.

## Fix (owner only: production writes need Marouane's approval)

The free plan has no point-in-time recovery, so the repair keeps its own backup of the history table.

1. **Dress rehearsal** (done in the PR, rerun if migrations changed): `bash supabase/ops/msj368_rehearsal.sh`.
   Expected (2026-12-08): guard aborts on a tampered history, repair gives 50/50 in step, rollback restores
   the exact rows, repair again 50/50, 48 lead checks pass.
2. **Repair the history** (history table only, one transaction, aborts if one of the 40 timestamped rows
   differs from the snapshot; the row count must be the same before and after): run
   `supabase/ops/msj368_repair_history.sql` in the SQL editor.
3. **Check** with no `--pending`: `npm run check:migrations -- --project bdketbmewlhnjbdzlkhb` → 50/50 in step.
   Set repo variable `PROD_PENDING_MIGRATIONS` to empty, update `docs/STATE.md`.
4. From then on `supabase db push --dry-run` on prod must list nothing.
5. **Preprod**: `update supabase_migrations.schema_migrations set version = '20261205000034' where version = '20261205110327' and name = 'youth_analytics_events';`
   (done 2026-12-07) then let `deploy-preprod.yml` push the rest once its secrets exist.

**Rollback** of step 2: `supabase/ops/msj368_repair_history.rollback.sql` (restores the backup table).
After a week of green checks: `drop table supabase_migrations.schema_migrations_bak_msj368;`

## Rule from now on

Never apply a production migration through the dashboard or MCP `apply_migration`: they stamp a new version.
Use `supabase db push` (after a green check), or run the file and insert the history row with the file's version.
Since ADR-016 `Deploy production` does exactly that on every approved production deploy, once the history is
repaired and `SUPABASE_DB_PASSWORD_PROD` is set; its check (`--allow-new`) stops the deploy if the history drifts.
