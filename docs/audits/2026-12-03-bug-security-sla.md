# Bug, security and SLA audit: 2026-12-03

**Audited:** `origin/master` at `18686588` (production, moroccoaitour.com). `origin/preprod` at `244020e` is one merge ahead and was not audited in depth.
**Method:** `.claude/commands/bug-audit.md`. Read-only: no application code was changed.
**Branch:** `audit/bug-security-sla`, from `master`. Not merged.

## 1. Summary

| Check | Result |
| --- | --- |
| `tsc --noEmit` | Pass (0 errors) |
| `vitest run` | Pass (54 files, 224 tests) |
| `npm run build` | Pass (53 prerendered pages, service worker built) |
| `scripts/seo-audit.mjs` | Pass (0 errors, 0 warnings) |
| `npm audit --omit=dev` | Pass (0 vulnerabilities) |
| Supabase security advisor | 2 WARN (11 functions, leaked-password protection) |
| Supabase performance advisor | 2 lints (14 unused indexes, 3 multiple permissive policies), INFO and WARN |
| Latest CI and deploy on `master` | Success, including the smoke test (deploy at 17:36Z) |
| Live site probe from this sandbox | Not verified: the sandbox proxy refuses `moroccoaitour.com` (HTTP 403) |

**Findings:** 0 Critical, 0 High, 1 Medium, 3 Low, 2 Manual, plus 2 performance lints.

## 2. Findings

| ID | Severity | Status | Location | Summary | Owner |
| --- | --- | --- | --- | --- | --- |
| A-01 | Medium (becomes High once the Gemini key is set) | CONFIRMED | `supabase/functions/ai/index.ts:65, 69-71` | Guest rate limit keys on the first `x-forwarded-for` value, which the client controls. A failed count query fails open. | Backend |
| A-02 | Low | CONFIRMED | `components/ItineraryGenerator.tsx:319` | `window.open(searchUrl, '_blank')` without `noopener`. The URL is a fixed Google search with an encoded location, so the risk is limited to opener access. | Frontend |
| A-03 | Low | CONFIRMED | `components/ItineraryGenerator.tsx:426, 660`; `components/AdminDashboard.tsx:310` | `as any` casts on values that reach state or the role update call. The database still enforces roles (see section 4), so this is a type-safety gap, not a bypass. | Frontend |
| A-04 | Low (defence in depth) | NEEDS-CHECK | Supabase advisor 0029 (11 functions) | `SECURITY DEFINER` functions are executable by the `authenticated` role. Two were read in full and raise `42501` for non-admins (`admin_companies`, `ai_cost_summary`). The other nine were checked only by a guard-line count and need a full body read. | Backend |
| A-05 | Manual (console setting) | CONFIRMED | Supabase Auth settings | Leaked-password protection (HaveIBeenPwned) is disabled. Enable it in the Supabase dashboard. The connector cannot change it. | Owner |
| A-06 | Performance (INFO/WARN) | CONFIRMED | Supabase advisors 0005 and 0006 | 14 indexes never used. Three tables have multiple permissive `SELECT` policies (`cities`, `hidden_gems`, `vat_rules`). | Backend |

### A-01 detail: AI rate limit
- Line 65 takes the first `x-forwarded-for` value. A client can send any value, so each request can look like a new IP and bypass the guest limit of 20 calls per hour.
- Lines 69-71 read `count`, log `countError`, then compare `(count ?? 0) >= limit`. When the count query fails, `count` is `null`, the comparison is `0 >= 20`, and the request is allowed. The limit fails open.
- **Impact today:** the Gemini key is not configured yet (H3, MSJ-124), so AI calls return `not_configured` and cost nothing. **Impact after the key is set:** guests can spend paid quota without limit.
- **Suggested fix:** take the IP from a header set by the platform, not the client, or limit per guest session plus per IP. Return `503` when the count query fails. Ship this before the Gemini key goes live.

### A-04 detail: SECURITY DEFINER exposure
- Verified safe: `admin_companies` and `ai_cost_summary` check `private.is_admin()` at the top and raise `42501`. `private.is_admin()` is `has_role('admin') or has_role('super_admin')`.
- Not yet verified: `admin_create_company`, `admin_invite_to_company`, `platform_metrics`, `analytics_funnel`, `weekly_metrics`, `experiment_results`, `decide_expense`, `decide_expenses`, `set_approval_manager`. Each must be read in full. `decide_expense*` and `set_approval_manager` also need their company-role checks read, not only their presence.
- Remediation is a new migration if any function lacks a guard. Applied migrations are not edited.

## 3. Ruled out (dropped candidates)
- **Unguarded `JSON.parse(localStorage…)`** in `PassportStamps`, `useRoadmap`, `fx`, `expenseExport`, `imageService`, `travelKit`, `i18n`: each is inside a `try`. Not a bug.
- **`.env` tracked in git:** true on the stale `main` branch only. Not present on `master`.
- **`dangerouslySetInnerHTML`, `innerHTML =`, `eval`, `new Function`:** no matches in tracked source.
- **Empty `catch {}` in core journeys:** no matches. Storage catches have an explicit comment.
- **Secrets in source:** only `.env.production` and `.env.example` hold `VITE_SUPABASE_*`, which the repo rules and the project doc describe as public. No service-role key in client code.
- **Privilege escalation via `user_roles`:** `user_roles_insert` and `user_roles_delete` are admin-only. `profiles_update` checks `id = auth.uid()` and a guard trigger covers sensitive columns.
- **RLS coverage:** every `create table` in the migrations has `enable row level security`.
- **AI input size:** `tasks.ts` caps free text (4,000 characters for context, 2,000 per chat turn, 30 days maximum for itineraries) and caps image uploads at about 5 MB.
- **Dependencies:** `npm audit --omit=dev` reports 0 vulnerabilities.

## 4. Service levels (`docs/ops/slo.md`)

| Objective | Evidence in this run | Status |
| --- | --- | --- |
| Availability 99.5% | Latest deploy on `master` succeeded and its smoke test passed (17:36Z). No 30-day uptime data was available. Live probe refused by sandbox proxy. | Not verified |
| Client error rate < 1% | No data available to this run (Admin console metric). | Not verified |
| Data calls p95 < 2 s | No Supabase API log data available. | Not verified |
| AI p95 < 15 s | AI is not configured yet (`not_configured`), so there is nothing to measure. | N/A until H3 |

**Release watch:** a promotion of `preprod` to `master` (MSJ-249, interactive map with AI) is in progress. Re-run this audit on that merge before it reaches production, especially the map code and any new migration.

## 5. Next actions

1. **Backend:** fix A-01 (client IP source, fail closed on count error) before the Gemini key is set (H3, MSJ-124).
2. **Backend:** read the nine unverified `SECURITY DEFINER` bodies (A-04). Add a migration only if a guard is missing.
3. **Owner (console):** enable leaked-password protection in Supabase Auth (A-05).
4. **Frontend:** add `noopener` to the `window.open` call (A-02) and replace the three `as any` casts with typed values (A-03).
5. **Backend, later:** review unused indexes and merge the duplicate `SELECT` policies (A-06). Check query plans before dropping anything.
6. **Ops:** provide a Firebase or Supabase uptime figure or a status export so the 30-day SLO rows can be filled in.

## 6. Housekeeping
- The default branch on GitHub is `main`, which is a stale line (no `docs/`, no CI, tracks `.env`). The production branch is `master`. Consider changing the default branch to `master`, or align `main` with it.
- The repo's Definition of Done asks for `/handoff` at the end of a run. That command is not available in this environment, so this report stands in for the handoff until a sprint run picks it up.
