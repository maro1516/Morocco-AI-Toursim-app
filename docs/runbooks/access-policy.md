# Access policy as code (MSJ-366)

Source: `iac/access/policy.json` (roles, permissions, role → permission map, role-gated screens).
Admin accounts are NOT in the file (public repository): they live in `private.iam_admin_allowlist`,
changed only by a migration (030).

## Change a permission or a grant
1. Edit `iac/access/policy.json`. A new permission used by RLS still needs a migration that creates it
   (the policy may declare it first; `apply.sql` adds it to the catalogue).
2. `npm run access:gen` then `npm run access:check` (also run in CI).
3. `supabase/tests/run-local.sh supabase/tests/access_policy_msj366_test.sql` (as the `postgres` user).
4. PR to `preprod`.

## Check a database (read-only)
Paste `iac/access/generated/drift.sql` in the SQL Editor (or MCP `execute_sql`). No row = no drift.
Kinds: `missing_permission`, `permission_changed`, `extra_permission`, `missing_grant`, `extra_grant`,
`deprecated_role_holders` (count), `admin_not_allowlisted` (count). No e-mail is returned.

## Rebuild the IAM config
Paste `iac/access/generated/apply.sql` (one transaction, idempotent). Preprod first.
Production: only with Marouane's approval, pasted by him in the SQL Editor (MSJ-368: never through
`apply_migration`). It does not touch who holds which role, nor the allow-list.

## Last check
- 2026-12-07, production: only `leads.read_all` and `support.manage` missing (catalogue + 4 grants), because
  migration 033 is not applied. No extra grant, no holder of `editor`/`viewer`, no admin outside the allow-list.
