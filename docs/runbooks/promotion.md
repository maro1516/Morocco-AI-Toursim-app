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

## Rules
- Do not open a `preprod` → `master` PR that bundles several features: it would promote everything at once.
- Features that depend on each other: promote the dependency first.
- After a hotfix that lands directly on `master`, merge `master` back into `preprod` so the two stay in step.
- Rollback: run `Deploy production` on `release/v1.0.1`, or let the automatic rollback restore the previous Firebase release.

## One-time setup (owner, GitHub Settings)
- **Settings > Environments > production > Required reviewers:** add the owner account.
- **Settings > Branches, `master`:** require a pull request, require 1 approving review (the owner), and require the
  status check **Feature gate**. Without this, an agent session could merge into `master`; the environment approval
  would still stop the deploy, but the review is the real gate.
- **Settings > Branches, `preprod`:** require the status check **Feature gate**.
