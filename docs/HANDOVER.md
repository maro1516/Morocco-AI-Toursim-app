# Handover and deployment (MSJ-8)

Everything someone needs to run, change and deploy Morocco AI Tour. Last checked 2 December 2026.

## What runs where
| Part | Where | Notes |
| --- | --- | --- |
| Website (React 19 + Vite, pre-rendered pages) | Firebase Hosting, project `gen-lang-client-0843107815`, domain moroccoaitour.com | `firebase.json`: headers (CSP, HSTS…), cache rules, rewrites `/sahara`, `/profile`, `/planner`; real 404 |
| Database, auth, files | Supabase project `bdketbmewlhnjbdzlkhb` (EU) | Postgres + RLS, Auth (email/password; Google pending MSJ-135), private `receipts` bucket |
| Server code | Supabase Edge Functions `ai` (Gemini, quotas) and `account` (self-service deletion) | Source in `supabase/functions/` |
| Scheduled jobs | `pg_cron` in Supabase | data retention (03:15 and 03:20 UTC) |
| Tracking | Jira project MSJ (moroccosojourn.atlassian.net) | `docs/JIRA.md` maps backlog ids to keys |

## Accounts the owner holds
Google Cloud / Firebase (hosting, Gemini key), Supabase (database), Spaceship (domain and DNS), Atlassian (Jira),
GitHub `maro1516/morocco-ai-tour` (code, once pushed). Secrets live only in those consoles and in Supabase secrets
(`GEMINI_API_KEY`, optional `GEMINI_MODEL`). The repo holds only the publishable Supabase key (`.env.production`).

## Local setup
```
npm ci
npm run dev            # http://localhost:5173
npm test               # Vitest unit tests
deno test --no-prompt --no-lock --allow-env supabase/functions/ai   # Deno tests of the ai function, no network (MSJ-489, also in CI)
npm run lint           # TypeScript + content lint
npm run build          # content lint → Vite build → pre-render → sitemap
npm run e2e            # needs `npx vite preview --port 4173` running; Playwright + axe
E2E_BASE=https://moroccoaitour.com npx playwright test   # smoke + consent tests against production
```

## Deploying
- **Website:** `scripts/deploy.sh` builds, deploys, smoke-tests 7 routes and rolls back automatically if one is not 200.
  Credentials: a service account JSON in `GOOGLE_APPLICATION_CREDENTIALS`, or `firebase login`.
- **Database:** add a file in `supabase/migrations/` (never edit an applied one) and apply it with
  `supabase db push` or the Supabase SQL editor. Database changes only go through migrations.
- **Edge Functions:** `supabase functions deploy ai` / `supabase functions deploy account` (both with JWT check off; they verify the token themselves).
- **AI switch:** set `aiEnabled` in `data/site.json` to `true` only after the Gemini key and paid billing are live
  (MSJ-124/125); every public text about the AI follows that flag on the next build.

## Checks after any change
1. `npm run lint && npm test && npm run build` all green; touched `supabase/functions/ai`? also the `deno test` line above.
2. `npm run e2e` against a local preview: 10 journeys pass, axe reports no serious issues.
3. Deploy, then the Playwright smoke and consent tests against production.
4. Database change: run `supabase/tests/rls_isolation.sql` and compare each RESULT line with its `expect` comment.

## Where to look
`docs/CODEMAP.md` (every file and what it does), `docs/STATE.md` (what changed, in order), `docs/DECISIONS.md` (ADRs),
`docs/runbooks/` (incident, rollback, key rotation, data breach), `docs/security/review-s2.md`, `docs/ops/slo.md`.
