# Environments, features and access (ADR-013)

## The three environments
| | Development | Pre-production | Production |
|---|---|---|---|
| Who | you, locally | owner + testers | customers |
| Frontend | `npm run dev` (mode `development`) | pp.moroccoaitour.com, Firebase site `moroccoaitour-pp` | moroccoaitour.com, Firebase default site |
| Build | `.env.development` | `npm run build:preprod` → `.env.preprod` | `npm run build` → `.env.production` |
| Git branch | feature branches | `preprod` | `master` |
| Supabase | preprod project | `moroccoaitour-preprod` (`enxrdrnxymkzmdregfly`, free) | `bdketbmewlhnjbdzlkhb` |
| Schema | — | CI: `scripts/db-migrate.mjs` (Management API, one token) + seed on every push to `preprod` | owner applies new migrations (connector / SQL editor) before merging to `master` |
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

## Secrets and repo settings (GitHub Free, private repo)
GitHub Free on a private repo has **no protected branches, no environment secrets and no required reviewers**.
So:
| What | How |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | **Repository** secret (Settings → Secrets and variables → Actions). Used only by `deploy-preprod.yml`; `scripts/db-migrate.mjs` refuses the production project. |
| `FIREBASE_SERVICE_ACCOUNT` | Repository secret (already set). Both deploys. |
| Branch protection | Stand-in: `branch-policy.yml` (PR into master only from `preprod`/`hotfix/*`, named work branches into preprod) + `scripts/merge-pr.sh`, which refuses red or running checks. Agents merge only with it. |
| Production approval | Stand-in: production migrations are applied only with the owner's approval; code reaches `master` only through a green release PR. |
| Auto-delete merged branches | Owner ticks it in Settings → General (session API cannot write repo settings). |

GitHub Pro would turn the stand-ins into real protection rules; it is optional, not needed to work.
