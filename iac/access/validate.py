#!/usr/bin/env python3
"""Validate iac/access/policy.json (MSJ-366). Stdlib only, exits 1 on error.

Checks the guard rails that make the policy safe to apply:
  * every role has a group, a known status and a privileged flag;
  * the default roles exist, are active and are NOT privileged;
  * no admin e-mail or personal data is committed in the file;
  * every role-gated screen / admin tab / API rule names known roles;
  * "audit", "users", "disputes" and db/populate are admin-only;
  * every screen id used in App.tsx's Tab type has a policy entry.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
POLICY = Path(__file__).with_name('policy.json')
ADMIN_ONLY_SCREENS = {'audit'}
ADMIN_ONLY_TABS = {'users', 'disputes'}
ADMIN_ONLY_API = {'db/populate'}


def main():
    errors = []
    text = POLICY.read_text(encoding='utf-8')
    p = json.loads(text)
    roles = p.get('roles', {})

    if re.search(r'[\w.+-]+@[\w-]+\.[\w.]+', text):
        errors.append('policy.json must not contain e-mail addresses (use ACCESS_ADMIN_EMAILS)')

    for name, r in roles.items():
        for key in ('group', 'status', 'privileged'):
            if key not in r:
                errors.append(f'role {name}: missing {key}')
        if r.get('status') not in ('active', 'deprecated'):
            errors.append(f'role {name}: bad status {r.get("status")!r}')
    if 'admin' not in roles or not roles['admin'].get('privileged'):
        errors.append('role admin must exist and be privileged')

    for key, role in p.get('defaults', {}).items():
        if not key.endswith('_role'):
            continue
        r = roles.get(role)
        if r is None:
            errors.append(f'defaults.{key}: unknown role {role!r}')
        elif r.get('privileged') or r.get('status') != 'active':
            errors.append(f'defaults.{key}: {role!r} must be active and non-privileged')

    def check_roles(where, names):
        for n in names:
            if n not in roles:
                errors.append(f'{where}: unknown role {n!r}')

    for sid, s in p.get('screens', {}).items():
        if s.get('audience') not in ('public', 'authenticated', 'roles'):
            errors.append(f'screen {sid}: bad audience')
        if s.get('audience') == 'roles':
            check_roles(f'screen {sid}', s.get('roles', []))
        if sid in ADMIN_ONLY_SCREENS and (s.get('audience') != 'roles' or s.get('roles') != ['admin']):
            errors.append(f'screen {sid} must be admin-only')
    for tab, names in p.get('admin_tabs', {}).items():
        check_roles(f'admin_tabs.{tab}', names)
        if tab in ADMIN_ONLY_TABS and names != ['admin']:
            errors.append(f'admin tab {tab} must be admin-only')
        allowed = set(p['screens'].get('admin', {}).get('roles', []))
        for n in names:
            if n not in allowed:
                errors.append(f'admin_tabs.{tab}: role {n!r} cannot open the admin screen')
    for ep, rule in p.get('api', {}).items():
        check_roles(f'api {ep}', rule.get('roles', []) + rule.get('write_roles', []))
        if ep in ADMIN_ONLY_API and (rule.get('access') != 'roles' or rule.get('roles') != ['admin']):
            errors.append(f'api {ep} must be admin-only')

    app = (ROOT / 'App.tsx').read_text(encoding='utf-8')
    m = re.search(r"type Tab = ([^;]+);", app)
    if m:
        for tab in re.findall(r"'([a-z_]+)'", m.group(1)):
            if tab not in p.get('screens', {}):
                errors.append(f'App.tsx tab {tab!r} has no entry in policy.screens')
    else:
        errors.append('could not find "type Tab" in App.tsx')

    types = (ROOT / 'types.ts').read_text(encoding='utf-8')
    m = re.search(r"export type UserRole = ([^;]+);", types)
    if m:
        ts_roles = set(re.findall(r"'([a-z_]+)'", m.group(1)))
        if ts_roles != set(roles):
            errors.append(f'types.ts UserRole differs from policy roles: {sorted(ts_roles ^ set(roles))}')

    for e in errors:
        print(f'ERROR {e}')
    print(f'access policy v{p.get("version")}: {len(roles)} roles, {len(p.get("screens", {}))} screens, '
          f'{len(p.get("api", {}))} API rules - {"FAIL" if errors else "OK"}')
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
