# Contributing: branches, environments, releases

Full detail: [docs/ENVIRONMENTS.md](docs/ENVIRONMENTS.md) (ADR-013).

## Flow
```
feat/MSJ-123-short-name ──PR──▶ preprod ──PR──▶ master
        (CI)                 (pp.moroccoaitour.com)   (moroccoaitour.com)
```
1. Branch from `preprod`: `feat/`, `fix/`, `chore/` + Jira key (`feat/MSJ-291-iam`). Urgent prod fix: `hotfix/MSJ-n-…` from `master`.
2. Open a PR into `preprod` with the template. CI (`ci.yml`) must be green: type check, unit tests, build, SEO audit,
   end-to-end journeys, SQL tests.
3. Merge → `deploy-preprod.yml` migrates the preprod database and deploys pp.moroccoaitour.com.
4. Check it on preprod, then PR `preprod` → `master`. Merge → `deploy-prod.yml` (tests, build, deploy, smoke test,
   automatic rollback, crawl).
5. After a release, cut `release/vX.Y.Z` from `master` as the rollback point.

## Rules
- Never push to `master` or `preprod` directly. Merged branches are deleted.
- Commits: Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`), Jira key in the PR title.
- Database changes = a new file in `supabase/migrations/` (never edit an applied one) + a SQL test.
- New screens start in `['development', 'preprod']` in `config/features.ts`; adding `'production'` is its own PR.
- Admin-only things are IAM permissions (migration 030), checked in Postgres, never only in the UI.
- UI changes follow the UX definition of done in the PR template ("UI change" section, MSJ-306):
  screenshots at 390×844 and 1366×850 (`npm run ux:shots`), Norman checklist, EN/FR/AR, tap targets, no invented numbers.
- No secrets in the repo. Public Supabase URL/key per environment live in `.env.<mode>`.
