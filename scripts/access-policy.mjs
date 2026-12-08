#!/usr/bin/env node
// MSJ-366: access policy as code.
// iac/access/policy.json is the single source for roles, IAM permissions, the role -> permission map
// and which role opens which screen. This script checks it against the code and the migrations, and
// generates two SQL files from it:
//   iac/access/generated/apply.sql  idempotent: makes a database's IAM catalogue and role map match the policy
//   iac/access/generated/drift.sql  read-only: lists every difference between a database and the policy
// Usage: node scripts/access-policy.mjs check | gen
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const POLICY_PATH = 'iac/access/policy.json';
export const APPLY_PATH = 'iac/access/generated/apply.sql';
export const DRIFT_PATH = 'iac/access/generated/drift.sql';

const read = (root, p) => readFileSync(join(root, p), 'utf8');

export function loadPolicy(root = ROOT) {
  return JSON.parse(read(root, POLICY_PATH));
}

/** Values of public.app_role after replaying every migration (create type + add value). */
export function roleEnumFromMigrations(root = ROOT) {
  const dir = join(root, 'supabase/migrations');
  const roles = new Set();
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(join(dir, f), 'utf8');
    const created = sql.match(/create type public\.app_role as enum\s*\(([^)]*)\)/i);
    if (created) for (const m of created[1].matchAll(/'([a-z_]+)'/g)) roles.add(m[1]);
    for (const m of sql.matchAll(/alter type public\.app_role add value (?:if not exists )?'([a-z_]+)'/gi)) roles.add(m[1]);
  }
  return roles;
}

/** Permission keys inserted into public.iam_permissions by any migration. */
export function permissionsFromMigrations(root = ROOT) {
  const dir = join(root, 'supabase/migrations');
  const keys = new Set();
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(join(dir, f), 'utf8');
    for (const stmt of sql.matchAll(/insert into public\.iam_permissions[^;]*;/gi)) {
      for (const m of stmt[0].matchAll(/\(\s*'([a-z_]+(?:\.[a-z_]+)+)'\s*,/g)) keys.add(m[1]);
    }
  }
  return keys;
}

/** Permission keys the client knows (services/iam.ts) and the ones config/features.ts gates screens with. */
export function permissionsFromClient(root = ROOT) {
  const iam = read(root, 'services/iam.ts');
  const block = iam.match(/export const PERMISSIONS = \[([\s\S]*?)\] as const/);
  const client = new Set(block ? [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : []);
  const features = new Set([...read(root, 'config/features.ts').matchAll(/permission:\s*'([^']+)'/g)].map((m) => m[1]));
  return { client, features };
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const KEY = /^[a-z_]+(\.[a-z_]+)+$/;

/**
 * Every rule the policy must meet. Returns a list of errors (empty = valid).
 * `ctx` holds what the code and migrations say; pass a partial one in tests.
 */
export function validatePolicy(policy, ctx = {}) {
  const errors = [];
  const err = (m) => errors.push(m);
  const roles = policy.roles ?? {};
  const perms = policy.permissions ?? {};
  const grants = policy.grants ?? {};
  const adminRoles = policy.admin_roles ?? [];

  if (EMAIL.test(JSON.stringify(policy))) err('policy.json must not contain an e-mail address (the repository is public; admins live in private.iam_admin_allowlist)');

  // Roles
  const def = roles[policy.default_role];
  if (!def) err(`default_role "${policy.default_role}" is not a declared role`);
  else if (def.privileged || adminRoles.includes(policy.default_role)) err(`default_role "${policy.default_role}" must not be privileged`);
  for (const r of adminRoles) {
    if (!roles[r]) err(`admin role "${r}" is not declared`);
    else if (!roles[r].privileged) err(`admin role "${r}" must be marked privileged`);
  }
  for (const [r, v] of Object.entries(roles)) {
    if (v.privileged && !adminRoles.includes(r)) err(`role "${r}" is privileged but not in admin_roles`);
    if (!['platform', 'traveller', 'business', 'partner'].includes(v.scope)) err(`role "${r}" has unknown scope "${v.scope}"`);
  }
  if (ctx.roleEnum) {
    for (const r of Object.keys(roles)) if (!ctx.roleEnum.has(r)) err(`role "${r}" does not exist in public.app_role`);
    for (const r of ctx.roleEnum) if (!roles[r]) err(`public.app_role value "${r}" is missing from policy.json`);
  }

  // Permissions
  for (const [k, v] of Object.entries(perms)) {
    if (!KEY.test(k)) err(`permission key "${k}" must look like area.action`);
    if (typeof v.admin_only !== 'boolean') err(`permission "${k}" must say admin_only true or false`);
    if (!v.description || !v.category) err(`permission "${k}" needs a description and a category`);
  }

  // Grants
  for (const [r, list] of Object.entries(grants)) {
    if (!roles[r]) { err(`grants name unknown role "${r}"`); continue; }
    if (roles[r].deprecated) err(`deprecated role "${r}" must not hold permissions`);
    if (new Set(list).size !== list.length) err(`grants for "${r}" list a permission twice`);
    for (const p of list) {
      if (!perms[p]) err(`grants for "${r}" name unknown permission "${p}"`);
      else if (perms[p].admin_only && !adminRoles.includes(r)) err(`permission "${p}" is admin-only and cannot go to role "${r}"`);
    }
  }
  for (const r of adminRoles) {
    if (!(grants[r] ?? []).includes('iam.manage')) err(`admin role "${r}" must keep iam.manage (the database refuses to remove it from admin)`);
  }

  // Screens
  for (const [name, s] of Object.entries(policy.screens ?? {})) {
    if (name.startsWith('$')) continue;
    for (const r of s.roles ?? []) {
      if (!roles[r]) err(`screen group "${name}" names unknown role "${r}"`);
      else if (roles[r].deprecated) err(`screen group "${name}" names deprecated role "${r}"`);
    }
    if (!Array.isArray(s.tabs) || !s.tabs.length) err(`screen group "${name}" must list its tabs`);
  }

  // Code and migrations must not know a permission the policy does not.
  for (const [label, set] of [['migrations', ctx.migrationPermissions], ['services/iam.ts', ctx.clientPermissions], ['config/features.ts', ctx.featurePermissions]]) {
    if (!set) continue;
    for (const k of set) if (!perms[k]) err(`${label} uses permission "${k}", which policy.json does not declare`);
  }
  return errors;
}

export function contextFromRepo(root = ROOT) {
  const { client, features } = permissionsFromClient(root);
  return {
    roleEnum: roleEnumFromMigrations(root),
    migrationPermissions: permissionsFromMigrations(root),
    clientPermissions: client,
    featurePermissions: features,
  };
}

// ---------- SQL generation ----------
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const HEADER = `-- GENERATED from ${POLICY_PATH} by scripts/access-policy.mjs (MSJ-366). Do not edit: run \`npm run access:gen\`.\n`;

function desiredRows(policy) {
  const perms = Object.entries(policy.permissions).sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `  (${q(k)}, ${q(v.description)}, ${q(v.category)}, ${v.admin_only})`);
  const grants = Object.entries(policy.grants).sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([r, list]) => [...list].sort().map((p) => `  (${q(r)}::public.app_role, ${q(p)})`));
  return { perms, grants };
}

export function generateApplySql(policy) {
  const { perms, grants } = desiredRows(policy);
  const keys = Object.keys(policy.permissions).sort().map(q).join(', ');
  return `${HEADER}-- Makes the IAM catalogue and the role -> permission map match the policy. Idempotent: running it
-- twice changes nothing the second time. Run as the database owner (SQL Editor or psql), preprod first.
-- Production: only with Marouane's approval (docs/runbooks/access-policy.md, MSJ-368 process).
-- Not touched: who holds which role (user_roles, memberships) and the admin allow-list.
begin;

-- 1. Catalogue: add or update every permission of the policy.
insert into public.iam_permissions (key, description, category, admin_only) values
${perms.join(',\n')}
on conflict (key) do update set description = excluded.description, category = excluded.category,
  admin_only = excluded.admin_only;

-- 2. Role map: exactly the grants of the policy.
create temp table _access_desired (role public.app_role, permission text) on commit drop;
insert into _access_desired (role, permission) values
${grants.join(',\n')};

delete from public.iam_role_permissions rp
where not exists (select 1 from _access_desired d where d.role = rp.role and d.permission = rp.permission);

insert into public.iam_role_permissions (role, permission, granted_by)
select role, permission, null from _access_desired
on conflict (role, permission) do nothing;

-- 3. Permissions in the database but not in the policy are kept (other tables may reference them)
-- but no role holds them any more. Reported so someone adds them to the policy or drops them in a migration.
do $$
declare k text;
begin
  for k in select key from public.iam_permissions where key not in (${keys}) order by key loop
    raise notice 'MSJ-366: permission % is not in policy.json; no role holds it now', k;
  end loop;
end $$;

commit;
`;
}

export function generateDriftSql(policy) {
  const { perms, grants } = desiredRows(policy);
  const deprecated = Object.entries(policy.roles).filter(([, v]) => v.deprecated).map(([r]) => `${q(r)}::public.app_role`);
  const admins = policy.admin_roles.map((r) => `${q(r)}::public.app_role`).join(', ');
  return `${HEADER}-- Read-only. Lists every difference between this database and the policy; no row = no drift.
-- Returns counts only, never an e-mail address.
with desired_permissions (key, description, category, admin_only) as (values
${perms.join(',\n')}
), desired_grants (role, permission) as (values
${grants.join(',\n')}
)
select 'missing_permission' as kind, d.key as subject, null::text as detail
  from desired_permissions d left join public.iam_permissions p on p.key = d.key where p.key is null
union all
select 'permission_changed', d.key,
       concat_ws('; ',
         case when p.description is distinct from d.description then 'description' end,
         case when p.category is distinct from d.category then 'category' end,
         case when p.admin_only is distinct from d.admin_only then 'admin_only' end)
  from desired_permissions d join public.iam_permissions p on p.key = d.key
 where (p.description, p.category, p.admin_only) is distinct from (d.description, d.category, d.admin_only)
union all
select 'extra_permission', p.key, null from public.iam_permissions p
 where not exists (select 1 from desired_permissions d where d.key = p.key)
union all
select 'missing_grant', d.role::text, d.permission from desired_grants d
 where not exists (select 1 from public.iam_role_permissions rp where rp.role = d.role and rp.permission = d.permission)
union all
select 'extra_grant', rp.role::text, rp.permission from public.iam_role_permissions rp
 where not exists (select 1 from desired_grants d where d.role = rp.role and d.permission = rp.permission)
union all
select 'deprecated_role_holders', ur.role::text, count(*)::text from public.user_roles ur
 where ur.role in (${deprecated.join(', ') || 'null'}) group by ur.role
union all
select 'admin_not_allowlisted', ur.role::text, count(*)::text from public.user_roles ur
 where ur.role in (${admins}) and not private.is_admin_allowlisted(ur.user_id) group by ur.role
order by 1, 2, 3;
`;
}

// ---------- CLI ----------
function main(cmd) {
  const policy = loadPolicy();
  const errors = validatePolicy(policy, contextFromRepo());
  if (errors.length) {
    console.error(`policy.json: ${errors.length} problem(s)\n- ${errors.join('\n- ')}`);
    process.exit(1);
  }
  const files = { [APPLY_PATH]: generateApplySql(policy), [DRIFT_PATH]: generateDriftSql(policy) };
  if (cmd === 'gen') {
    for (const [p, sql] of Object.entries(files)) writeFileSync(join(ROOT, p), sql);
    console.log(`policy valid; wrote ${Object.keys(files).join(', ')}`);
    return;
  }
  const stale = Object.entries(files).filter(([p, sql]) => !existsSync(join(ROOT, p)) || read(ROOT, p) !== sql).map(([p]) => p);
  if (stale.length) {
    console.error(`generated SQL is out of date: ${stale.join(', ')}. Run npm run access:gen and commit.`);
    process.exit(1);
  }
  console.log(`policy valid (${Object.keys(policy.roles).length} roles, ${Object.keys(policy.permissions).length} permissions); generated SQL up to date`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const cmd = process.argv[2] ?? 'check';
  if (!['check', 'gen'].includes(cmd)) { console.error('usage: access-policy.mjs check | gen'); process.exit(2); }
  main(cmd);
}
