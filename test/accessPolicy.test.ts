// MSJ-366: the access policy (iac/access/policy.json) is valid, matches the code and the migrations,
// and the SQL generated from it is committed and current.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as access from '../scripts/access-policy.mjs';
import policyJson from '../iac/access/policy.json';
import { BUSINESS_ROLES, MANAGEMENT_ROLES, BUSINESS_TABS, canOpen } from '../services/navigation';
import { PERMISSIONS } from '../services/iam';

type Policy = typeof policyJson & { grants: Record<string, string[]> };
const clone = (): Policy => JSON.parse(JSON.stringify(policyJson));
const root = join(__dirname, '..');

describe('access policy as code (MSJ-366)', () => {
  it('is valid against the migrations and the client', () => {
    expect(access.validatePolicy(access.loadPolicy(), access.contextFromRepo())).toEqual([]);
  });

  it('declares every value of public.app_role and every permission a migration creates', () => {
    const enumRoles = access.roleEnumFromMigrations() as Set<string>;
    expect([...enumRoles].sort()).toEqual(Object.keys(policyJson.roles).sort());
    for (const k of access.permissionsFromMigrations() as Set<string>) expect(policyJson.permissions).toHaveProperty([k]);
    for (const k of PERMISSIONS) expect(policyJson.permissions).toHaveProperty([k]);
  });

  it('drives the role-gated screens in navigation', () => {
    expect(BUSINESS_ROLES).toEqual(policyJson.screens.business.roles);
    expect(MANAGEMENT_ROLES).toEqual(policyJson.screens.management_console.roles);
    expect([...BUSINESS_TABS].sort()).toEqual([...policyJson.screens.business.tabs].sort());
    expect(canOpen('spend', 'employee', true)).toBe(true);
    expect(canOpen('spend', 'user', true)).toBe(false);
    expect(canOpen('admin', 'hotel_manager', true)).toBe(true);
    expect(canOpen('admin', 'user', true)).toBe(false);
    expect(canOpen('admin', 'editor', true)).toBe(false);
  });

  it('keeps the generated SQL committed and current', () => {
    const policy = access.loadPolicy();
    expect(readFileSync(join(root, access.APPLY_PATH), 'utf8')).toBe(access.generateApplySql(policy));
    expect(readFileSync(join(root, access.DRIFT_PATH), 'utf8')).toBe(access.generateDriftSql(policy));
  });

  it('never writes an e-mail address into the generated SQL', () => {
    const policy = access.loadPolicy();
    const sql = access.generateApplySql(policy) + access.generateDriftSql(policy);
    expect(sql).not.toMatch(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  });

  describe('refuses an unsafe policy', () => {
    const errorsOf = (p: Policy) => access.validatePolicy(p, access.contextFromRepo()).join('\n');

    it('admin-only permission on a non-admin role', () => {
      const p = clone(); p.grants.user = ['admin.audit'];
      expect(errorsOf(p)).toMatch(/admin-only and cannot go to role "user"/);
    });
    it('privileged default role', () => {
      const p = clone(); p.default_role = 'admin';
      expect(errorsOf(p)).toMatch(/default_role "admin" must not be privileged/);
    });
    it('an e-mail address in the file', () => {
      const p = clone() as Policy & { note?: string }; p.note = 'owner is someone@example.com';
      expect(errorsOf(p)).toMatch(/must not contain an e-mail address/);
    });
    it('admin losing iam.manage (lock-out)', () => {
      const p = clone(); p.grants.admin = p.grants.admin.filter((k) => k !== 'iam.manage');
      expect(errorsOf(p)).toMatch(/admin role "admin" must keep iam.manage/);
    });
    it('a role that is not in public.app_role', () => {
      const p = clone() as Policy & { roles: Record<string, unknown> };
      p.roles.ghost = { scope: 'platform', privileged: false, description: 'x' };
      expect(errorsOf(p)).toMatch(/role "ghost" does not exist in public.app_role/);
    });
    it('a migration permission missing from the policy', () => {
      const p = clone() as Policy & { permissions: Record<string, unknown>; grants: Record<string, string[]> };
      delete p.permissions['leads.read_all'];
      p.grants.admin = p.grants.admin.filter((k) => k !== 'leads.read_all');
      p.grants.super_admin = p.grants.super_admin.filter((k) => k !== 'leads.read_all');
      expect(errorsOf(p)).toMatch(/migrations uses permission "leads.read_all"/);
    });
    it('a deprecated role on a screen or holding a permission', () => {
      const p = clone(); p.screens.business.roles.push('viewer'); p.grants.viewer = [];
      expect(errorsOf(p)).toMatch(/deprecated role "viewer"/);
    });
  });
});
