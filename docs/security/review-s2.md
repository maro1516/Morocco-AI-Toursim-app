# Security review S2-09 (MSJ-9) — 2 December 2026

Scope: Supabase project `bdketbmewlhnjbdzlkhb` (Postgres, RLS, Storage, Auth, Edge Functions `ai` and `account`),
Firebase Hosting `moroccoaitour.com`, the React app. Method: Supabase security and performance advisors,
SQL isolation tests run inside rolled-back transactions on production (`supabase/tests/rls_isolation.sql`),
header check on the live site, code reading against OWASP ASVS 4.0 level 1.

**Result: no open high findings.** Two medium items need the owner (see "Open").

## Advisors
| Advisor finding | Level | Decision |
| --- | --- | --- |
| `ai_cost_summary`, `analytics_funnel`, `platform_metrics`, `weekly_metrics` are SECURITY DEFINER and executable by signed-in users | WARN | **Accepted.** Each starts with `if not private.is_admin() then raise exception 'admins only'`; tested: a non-admin gets a permission error. Definer rights are needed to count across users. Anonymous callers have no EXECUTE. |
| Leaked password protection disabled | WARN | **Open (owner).** Supabase Auth setting (HaveIBeenPwned check). Turn on in Authentication → Providers → Email if the plan allows it. |
| 5 foreign keys without index | INFO | **Fixed** (migration 013). |
| 6 unused indexes, 2 permissive policies on `cities` | INFO | Kept: tables are tiny and the indexes serve admin screens that have little traffic yet. |
| GraphQL exposed table names | — | **Fixed earlier** (migration 004 drops `pg_graphql`). |

## Isolation tests (production, rolled back)
| Test | Result |
| --- | --- |
| User B reads user A's expense | 0 rows |
| User approves own expense | blocked |
| Over-cap hotel claim sent as "compliant" by the client | stored as not compliant |
| Employee writes the company travel policy | blocked; travel manager allowed |
| User A uploads into user B's receipts folder | blocked; own folder allowed; B sees 0 of A's files |
| Guest reads feedback / posts feedback as another user | refused / blocked |
| Non-admin calls admin metrics RPCs | permission error |
| All 19 public tables | RLS enabled (0 without) |

## OWASP ASVS L1 checklist (summary)
| Area | Status |
| --- | --- |
| V2 Authentication | Supabase Auth, passwords ≥ 8, email confirmation; roles granted by admins only (ADR-003). Leaked-password check: open. |
| V3 Session | Supabase JWT, refresh tokens; no tokens in URLs. |
| V4 Access control | RLS on every table, guard triggers for status changes, admin checks inside definer functions, storage folder policies. |
| V5 Validation | CHECK constraints on lengths/enums/amounts; Edge Function input validation (`BadRequest`); receipt size and type limits. |
| V7 Errors and logging | Client errors without form content; audit log server-stamped; retention jobs. |
| V8 Data protection | No date of birth; data export and deletion; analytics only with consent. |
| V9 Communications | HTTPS only, HSTS preload, Google-managed certificate. |
| V12 Files | Private `receipts` bucket, 10 MB limit, image/PDF types only. |
| V13 API | Edge Functions rate-limited (60/h signed in, 20/h guest), **browser origins limited to our sites** (fixed today: was `*`). |
| V14 Configuration | CSP without inline scripts, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP. No secrets in the repo (publishable key only). |

## Fixed in this review
- Edge Functions `ai` (v3) and `account` (v2): `Access-Control-Allow-Origin` now echoes only moroccoaitour.com, the Firebase domains and localhost, instead of `*`, so other websites cannot use visitors' browsers to spend our AI quota.
- Foreign-key indexes (migration 013).

## Open (owner)
1. Turn on leaked password protection (medium).
2. Replace the Gemini key that leaked earlier before switching AI on (MSJ-124; medium until then, nothing uses it today).
