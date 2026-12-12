# Runbook: one configuration for GitHub, Vercel, Supabase, Firebase and Spaceship DNS (MSJ-502)

State read on 2026-12-12. Secret VALUES never go in this repo, a chat, a doc or a drive: the owner pastes
each one in the provider's own secret field listed below.

## Target per environment
| | Pre-production | Production |
|---|---|---|
| Git branch | `preprod` | `master` (promotion PRs) |
| Domain | pp.moroccoaitour.com + admin./partner./driver./business.pp.moroccoaitour.com | moroccoaitour.com, www, admin./partner./driver./business.moroccoaitour.com |
| Hosting | Vercel project `moroccoaitour` (branch `preprod`); Firebase site `moroccoaitour-pp` kept as fallback | Firebase default site today; Vercel after the owner's go (vercel-cutover.md) |
| Supabase | `enxrdrnxymkzmdregfly` | `bdketbmewlhnjbdzlkhb` |
| Schema | `Deploy preprod` → `supabase db push` | `Deploy production` after approval |
| Edge Functions | `Deploy preprod` → `supabase functions deploy` (MSJ-502) | deployed (ai, account, mcp, spend-report) |
| Frontend config | committed `.env.preprod` (public values) | committed `.env.production` (public values) |

Vercel needs no environment variables: the build (`scripts/vercel-build.mjs`) picks `.env.production` on
`master` and `.env.preprod` on every other branch. Optional later: `VITE_GA_MEASUREMENT_ID` (Production only).

## 1. Vercel: reconnect the repository (owner, once)
On 2026-12-12 the project `moroccoaitour` had no Git repository linked (last deployments 8 Dec), so no push
reaches Vercel. Vercel → team moroccoaitour → project moroccoaitour → Settings → Git → Connect Git Repository →
`maro1516/Morocco-AI-Toursim-app`. Then Settings → Environments → Production → Branch Tracking: `master`.
Each push to `preprod` then builds a preview served on pp.moroccoaitour.com once DNS points to Vercel.
Domains already on the project: pp. and the 8 role subdomains (preprod ones tied to branch `preprod`).

## 2. Spaceship DNS (Advanced DNS of moroccoaitour.com)
Pre-production (safe, owner's request):
| Type | Host | Value |
|---|---|---|
| CNAME | pp | 3d833f5d8595b105.vercel-dns-017.com |
| CNAME | admin.pp / partner.pp / driver.pp / business.pp | 3d833f5d8595b105.vercel-dns-017.com |
`pp` today is a CNAME to Firebase: replace it (rollback = put back `gen-lang-client-0843107815.web.app`).

Production (only after the owner's explicit go, see vercel-cutover.md):
| Type | Host | Value |
|---|---|---|
| A | @ | 216.198.79.1 and 64.29.17.1 (replace Firebase 199.36.158.100) |
| CNAME | www | 3d833f5d8595b105.vercel-dns-017.com |
| CNAME | admin / partner / driver / business | 3d833f5d8595b105.vercel-dns-017.com |
`cname.vercel-dns.com` and `76.76.21.21` are Vercel's accepted alternatives. Keep MX/TXT mail records as they are.

## 3. Supabase Auth → URL configuration (owner, each project)
- Preprod: Site URL `https://pp.moroccoaitour.com`; redirect URLs `https://pp.moroccoaitour.com/**`,
  `https://*.pp.moroccoaitour.com/**`, `https://moroccoaitour-git-preprod-moroccoaitour.vercel.app/**`.
- Prod: Site URL `https://moroccoaitour.com`; redirect URLs `https://moroccoaitour.com/**`,
  `https://www.moroccoaitour.com/**`, `https://*.moroccoaitour.com/**`.

## 4. Secrets checklist (names only; the owner pastes values)
GitHub → repository → Settings → Environments:
| Where | Name | Value comes from |
|---|---|---|
| env `preprod` | `SUPABASE_ACCESS_TOKEN` | supabase.com → Account → Access Tokens |
| env `preprod` | `SUPABASE_DB_PASSWORD_PREPROD` | preprod project database password |
| env `preprod` | `SUPABASE_DB_URL_PREPROD` | Connect → URI, with any `%` in the password written `%25` |
| env `production` | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD_PROD`, `SUPABASE_DB_URL_PROD` | same, prod project |
| repository | `FIREBASE_SERVICE_ACCOUNT` | GCP service-account JSON (Firebase Hosting Admin) |
| repository | `PROMOTION_TOKEN` | GitHub fine-grained token, this repo, Contents + Pull requests read/write |
`production` keeps its required-reviewer rule.

Supabase → project → Edge Functions → Secrets (each project):
`GEMINI_API_KEY` (AI), optional `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS`; `RESEND_API_KEY`, `REPORT_FROM`,
`CRON_SECRET` (spend reports); crypto ones in crypto-payments.md (off). `SUPABASE_*` are provided by Supabase.

## 5. Checks
- Vercel deployment for the latest `preprod` commit is Ready; pp.moroccoaitour.com answers from Vercel.
- `Deploy preprod` run green, including "Edge Functions (preprod)".
- Sign-in on pp. and on admin.pp. lands back on the same host.
