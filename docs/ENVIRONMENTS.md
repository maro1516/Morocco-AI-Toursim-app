# Environments, features and access (ADR-013)

## The three environments
| | Development | Pre-production | Production |
|---|---|---|---|
| Who | you, locally | owner + testers | customers |
| Frontend | `npm run dev` (mode `development`) | pp.moroccoaitour.com, Firebase site `moroccoaitour-pp` | moroccoaitour.com, Firebase default site |
| Build | `.env.development` | `npm run build:preprod` → `.env.preprod` | `npm run build` → `.env.production` |
| Git branch | feature branches | `preprod` | `master` |
| Supabase | preprod project | `moroccoaitour-preprod` (`enxrdrnxymkzmdregfly`, free) | `bdketbmewlhnjbdzlkhb` |
| Schema | — | CI: `supabase db push` + seed on every push to `preprod` | `Deploy production`: history check + `supabase db push` after the owner approves the run (ADR-016) |
| Data | test data only | test data only | real users |
| Search engines | — | `noindex`, robots `Disallow: /` | indexed |
| Marker | blue "Development" pill | amber "Pre-production" pill | none |

`VITE_APP_ENV` tells the app where it runs (`config/environment.ts`). Admins see the environment and the
feature matrix in **Admin → IAM & environments**.

## Features across environments
`config/features.ts` lists every managed screen: the environments it is on in and the IAM permission that
opens it. New work ships as `envs: ['development', 'preprod']`; promoting it is a one-line PR adding
`'production'`, which then goes `preprod` → `master` like any change. Unlisted screens follow the role
rules in `services/navigation.ts`.

## Roles and IAM (migration 030)
- **Roles** (`public.user_roles`): what kind of user someone is (traveller, employee, agency…).
- **Permissions** (`public.iam_permissions`) and the **role → permission map** (`public.iam_role_permissions`):
  what a role may do. The app reads `public.my_permissions()`; RLS calls `private.has_permission()`.
- **Admin-only permissions** (`admin_only = true`) can only be mapped to `admin` / `super_admin` (trigger).
  Today: `admin.console`, `admin.audit`, `iam.read`, `iam.manage`, `business_plan.read`, `business_plan.edit`,
  `view_as.use`, `preview.features`.
- **Admins**: only emails in `private.iam_admin_allowlist` can hold `admin` / `super_admin` (trigger), and an
  allow-listed email is made admin automatically when it signs up, in any environment. Today the only admin
  is **m.chaabani@enim.ac.ma**. Adding an admin = a migration that inserts into the allow-list.
- Admin → IAM & environments shows the admins, the feature matrix and the permission map (editable with `iam.manage`).

## Admin-only screens
| Screen | Permission | Protection |
|---|---|---|
| Business plan & specification | `business_plan.read` | text stored in `public.internal_documents` (RLS); not in the JS bundle |
| View as a profile (menu + switcher) | `view_as.use` | hidden and refused for others; a stored demo role is dropped |
| Eco-tourism, Carbon offset (sample data) | `preview.features` | menu + route gate |
| Audit | `admin.audit` | menu + route gate + RLS on the audit log |
| Admin → IAM & environments | `iam.read` / `iam.manage` | RLS on the IAM tables |

## Secrets (GitHub → Settings → Environments)
Full checklist with where each value comes from, Firebase domains and DNS: docs/runbooks/environments-sync.md (MSJ-502).

| Environment | Secret | Used by |
|---|---|---|
| `preprod` | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD_PREPROD` | `deploy-preprod.yml` database job |
| `preprod`, `production` | `FIREBASE_SERVICE_ACCOUNT` (repo-level today) | Firebase deploys |
| `production` | `SUPABASE_ACCESS_TOKEN` (database read on prod), `SUPABASE_DB_PASSWORD_PROD` | `deploy-prod.yml` database steps (ADR-016) |
| repository | `PROMOTION_TOKEN` (Contents + Pull requests read/write) | `promote-prod.yml` opens the promotion PRs |
`production` should require the owner's approval (Environment protection rule).

## Edge Function secrets (Supabase → Edge Functions → Secrets), crypto payments (off, MSJ-108)
Set by the owner only, per project; never in `VITE_*`. Steps: docs/runbooks/crypto-payments.md.
| Secret | Value |
|---|---|
| `CRYPTO_PAYMENTS_ENABLED` | `true` to accept new payments; anything else = off |
| `COINGATE_API_TOKEN` | CoinGate API app token (sandbox or live account) |
| `COINGATE_ENV` | `sandbox` (default) or `live` |
| `COINGATE_RECEIVE_CURRENCY` | settlement currency, default `EUR` |
| `PUBLIC_SITE_URL` | where CoinGate sends the traveller back, default `https://moroccoaitour.com` |
| `CRYPTO_PAY_FUNCTION_URL` | optional; default `$SUPABASE_URL/functions/v1/crypto-pay` |
