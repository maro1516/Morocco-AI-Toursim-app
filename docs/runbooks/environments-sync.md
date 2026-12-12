# Runbook: one configuration for GitHub, Vercel, Supabase, Firebase and Spaceship DNS (MSJ-502)

State read on 2026-12-12. Secret VALUES never go in this repo, a chat, a doc or a drive: the owner pastes
each one in the provider's own secret field listed below.

## Target per environment (owner's choice 2026-12-12: hosting stays on Firebase)
| | Pre-production | Production |
|---|---|---|
| Git branch | `preprod` | `master` (promotion PRs) |
| Domain | pp.moroccoaitour.com (+ admin./partner./driver./business.pp. when added) | moroccoaitour.com, www (+ admin./partner./driver./business. when added) |
| Hosting | Firebase site `moroccoaitour-pp`, deployed by `Deploy preprod` | Firebase default site, deployed by `Deploy production` |
| Supabase | `enxrdrnxymkzmdregfly` | `bdketbmewlhnjbdzlkhb` |
| Schema | `Deploy preprod` → `supabase db push` | `Deploy production` after approval |
| Edge Functions | `Deploy preprod` → `supabase functions deploy` (MSJ-502) | deployed (ai, account, mcp, spend-report) |
| Frontend config | committed `.env.preprod` (public values) | committed `.env.production` (public values) |

Vercel is not used: Hobby forbids commercial use and Pro costs 20 $/month. The Vercel project `moroccoaitour`
is not linked to the repository (no deployment since 8 Dec) and its domains are inactive (no DNS points to them).
vercel-cutover.md stays as the plan if that choice changes.

## 1. Firebase Hosting
Nothing to change for moroccoaitour.com, www and pp.: they already point to Firebase.
Role subdomains (role-subdomains.md, "If the site stays on Firebase"): Firebase console → Hosting → site → Add custom
domain, one per name (production site for admin./partner./driver./business., site `moroccoaitour-pp` for the
`.pp.` ones). Firebase then shows the exact records to add at Spaceship (usually a TXT for ownership, then an A record).

## 2. Spaceship DNS
Only new records for the role subdomains, exactly as Firebase shows them, after the owner has seen the list.
Never touch the apex, www, pp, MX or the nameservers.

## 3. Supabase Auth → URL configuration (owner, each project)
- Preprod: Site URL `https://pp.moroccoaitour.com`; redirect URLs `https://pp.moroccoaitour.com/**`,
  `https://*.pp.moroccoaitour.com/**`.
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
- `Deploy preprod` run green, including "Edge Functions (preprod)".
- Sign-in on pp. and on admin.pp. lands back on the same host.
