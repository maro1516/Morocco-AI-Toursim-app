# Promotion: feature → preprod → production

Every feature is tested and benchmarked on preprod, and reaches production only when the owner approves it.

## Flow
1. **Feature branch** starts from `master` (not from `preprod`), so a feature carries only its own commits.
2. **PR into `preprod`**. The `Feature gate` workflow runs tests, build, SEO audit, end-to-end journeys and a
   Lighthouse benchmark of the PR against `master`. Merge with **"Create a merge commit"** (not squash), once green.
3. **Merging into `preprod`** deploys to pre-production (https://pp.moroccoaitour.com, noindex). Check the feature there.
4. **PR into `master`** from the same feature branch. It contains only that feature. The same gate runs and
   reports the benchmark against production. **You approve it** (required review) and merge it, with a merge commit.
5. **Merging into `master`** queues `Deploy production`. It waits in the `production` environment. **You approve the
   deployment** in Actions (Review deployments). Only then does it deploy, with the smoke test and automatic rollback.

A feature you do not approve stays in `preprod` and is never merged into `master`.

## Automatic promotion (ADR-016)
Steps 4 and 5 now start by themselves. After every merge into `preprod`, every day at 07:23 and on demand,
the `Promote to production` workflow (`scripts/promote-prod.mjs`) lists the PRs merged into `preprod`, checks which ones
are not on `master` yet (commits on master, or a merged master PR from the same branch or commit), and for each one
opens a promotion PR from that feature branch into `master` (recreating the branch at the merged commit if it was
deleted), with auto-merge on. The job summary lists what is on production and what is not.
- Your gates stay: auto-merge waits for the required checks and your review on `master`, and `Deploy production`
  still waits for your approval of the `production` environment. Removing those two settings makes it fully hands-off.
- `Deploy production` applies the Supabase migrations of production in the same approved job, before the site goes
  live: history check (`check-migrations.mjs --allow-new`), `supabase db push --dry-run`, then `supabase db push`.
  The automatic site rollback does not undo a migration: write migrations that the previous release still works with.
- Repo variable `AUTO_MERGE_PROMOTIONS=false` opens the PRs without auto-merge; `PROMOTION_SINCE` (ISO date) ignores
  older PRs. Running the workflow by hand with "apply" unticked only reports.

## Rules
- Do not open a `preprod` → `master` PR that bundles several features: it would promote everything at once.
- Features that depend on each other: promote the dependency first.
- After a hotfix that lands directly on `master`, merge `master` back into `preprod` so the two stay in step.
- Rollback: run `Deploy production` on `release/v1.0.1`, or let the automatic rollback restore the previous Firebase release.

## One-time setup (owner, GitHub Settings)
- **Automatic promotion:** secret `PROMOTION_TOKEN` (fine-grained token on this repo: Contents and Pull requests,
  read and write), and **Settings > General > Allow auto-merge**. Without the token the workflow only reports, because
  a PR opened with the default `GITHUB_TOKEN` runs no checks and its merge does not start `Deploy production`.
- **Production migrations:** first repair the production history (docs/runbooks/migration-history.md, steps 1-3),
  then add `SUPABASE_DB_PASSWORD_PROD` to the `production` environment and give `SUPABASE_ACCESS_TOKEN` database read
  on the production project. Until then `Deploy production` skips the database with a warning.
- **Settings > Environments > production > Required reviewers:** add the owner account.
- **Settings > Branches, `master`:** require a pull request, require 1 approving review (the owner), and require the
  status check **Feature gate**. Without this, an agent session could merge into `master`; the environment approval
  would still stop the deploy, but the review is the real gate.
- **Settings > Branches, `preprod`:** require the status check **Feature gate**.
