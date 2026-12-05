// IAM on the client: the permission keys the database knows (migration 030) and a helper to read them.
// The database is the authority: these checks only decide what is drawn. Every protected row is
// filtered by RLS with private.has_permission(), so hiding a button is never the only protection.
import { supabase } from './supabaseClient';
import type { User } from '../types';

export const PERMISSIONS = [
  'admin.console',
  'admin.audit',
  'iam.read',
  'iam.manage',
  'business_plan.read',
  'business_plan.edit',
  'view_as.use',
  'preview.features',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Whether the signed-in account holds a permission (false when signed out or not loaded). */
export function can(user: Pick<User, 'permissions'> | null | undefined, permission: Permission): boolean {
  return Boolean(user?.permissions?.includes(permission));
}

/** Permissions of the signed-in account. Empty on any error: nothing is opened by default. */
export async function loadMyPermissions(): Promise<string[]> {
  try {
    const { data, error } = await supabase.rpc('my_permissions');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? (data as string[]) : [];
  } catch (err) {
    console.error('Could not load permissions', err);
    return [];
  }
}

export interface IamPermissionRow { key: string; description: string; category: string; admin_only: boolean }
export interface IamGrantRow { role: string; permission: string }
export interface IamAdminRow { email: string; roles: string[] }

export async function loadIamConfig(): Promise<{ permissions: IamPermissionRow[]; grants: IamGrantRow[]; admins: IamAdminRow[] }> {
  const [p, g, a] = await Promise.all([
    supabase.from('iam_permissions').select('key,description,category,admin_only').order('category').order('key'),
    supabase.from('iam_role_permissions').select('role,permission'),
    supabase.rpc('iam_admins'),
  ]);
  const err = p.error ?? g.error ?? a.error;
  if (err) throw new Error(`IAM configuration: ${err.message}`);
  return {
    permissions: (p.data ?? []) as IamPermissionRow[],
    grants: (g.data ?? []) as IamGrantRow[],
    admins: (a.data ?? []) as IamAdminRow[],
  };
}

export async function setGrant(role: string, permission: string, granted: boolean): Promise<void> {
  const res = granted
    ? await supabase.from('iam_role_permissions').insert({ role, permission })
    : await supabase.from('iam_role_permissions').delete().eq('role', role).eq('permission', permission);
  if (res.error) throw new Error(res.error.message);
}
