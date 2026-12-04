import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyRound, Lock, Server, ShieldCheck } from 'lucide-react';
import { loadIamConfig, setGrant, type IamAdminRow, type IamGrantRow, type IamPermissionRow } from '../services/iam';
import { APP_ENV, APP_ENVS, ENV_LABEL } from '../config/environment';
import { FEATURES } from '../config/features';
import { USER_ROLES } from '../types';

// MSJ-291: IAM configuration, admin console only. Reads and writes go through RLS
// (iam.read to see, iam.manage to change). Admin-only permissions are locked to the admin role
// by a database trigger, and the admin list comes from an allow-list kept in a migration.

const ADMIN_ROLES = new Set(['admin', 'super_admin']);

export const AdminIam: React.FC<{ canManage: boolean; onNotify?: (m: string, type?: 'success' | 'error') => void }> = ({ canManage, onNotify }) => {
  const [permissions, setPermissions] = useState<IamPermissionRow[]>([]);
  const [grants, setGrants] = useState<IamGrantRow[]>([]);
  const [admins, setAdmins] = useState<IamAdminRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const c = await loadIamConfig();
      setPermissions(c.permissions); setGrants(c.grants); setAdmins(c.admins); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const held = useMemo(() => new Set(grants.map((g) => `${g.role}|${g.permission}`)), [grants]);
  const roles = ['super_admin', ...USER_ROLES];

  const toggle = async (role: string, permission: string, on: boolean) => {
    const id = `${role}|${permission}`;
    setBusy(id);
    try { await setGrant(role, permission, on); await load(); onNotify?.(`${permission} ${on ? 'given to' : 'removed from'} ${role}`, 'success'); }
    catch (e) { onNotify?.((e as Error).message, 'error'); }
    finally { setBusy(null); }
  };

  return (
    <div className="space-y-8">
      <section aria-labelledby="iam-env" className="rounded-2xl bg-white border border-slate-200 p-5">
        <h3 id="iam-env" className="text-lg font-bold text-slate-900 flex items-center gap-2"><Server className="w-5 h-5" aria-hidden="true" />Environments and features</h3>
        <p className="text-sm text-slate-600 mt-1">This build runs in <strong>{ENV_LABEL[APP_ENV]}</strong>. Features move development → pre-production → production through pull requests (config/features.ts).</p>
        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr><th scope="col" className="px-3 py-2 text-start">Feature</th>{APP_ENVS.map((e) => <th key={e} scope="col" className="px-3 py-2">{ENV_LABEL[e]}</th>)}<th scope="col" className="px-3 py-2 text-start">Permission</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {FEATURES.map((f) => (
                <tr key={f.id}>
                  <td className="px-3 py-2 font-medium text-slate-900">{f.label}</td>
                  {APP_ENVS.map((e) => <td key={e} className="px-3 py-2 text-center">{f.envs.includes(e) ? <span aria-label="on">●</span> : <span className="text-slate-300" aria-label="off">○</span>}</td>)}
                  <td className="px-3 py-2 font-mono text-xs text-slate-600">{f.permission ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="iam-admins" className="rounded-2xl bg-white border border-slate-200 p-5">
        <h3 id="iam-admins" className="text-lg font-bold text-slate-900 flex items-center gap-2"><ShieldCheck className="w-5 h-5" aria-hidden="true" />Admins</h3>
        <p className="text-sm text-slate-600 mt-1">Only allow-listed accounts can hold admin. The allow-list is changed by a database migration, not from the app.</p>
        <ul className="mt-3 space-y-1 text-sm">
          {admins.map((a) => <li key={a.email} className="flex items-center gap-2"><Lock className="w-4 h-4 text-slate-400" aria-hidden="true" /><span className="font-medium">{a.email}</span><span className="text-slate-500">({a.roles.join(', ')})</span></li>)}
          {!admins.length && !error && <li className="text-slate-500">No admin found.</li>}
        </ul>
      </section>

      <section aria-labelledby="iam-map" className="rounded-2xl bg-white border border-slate-200 p-5">
        <h3 id="iam-map" className="text-lg font-bold text-slate-900 flex items-center gap-2"><KeyRound className="w-5 h-5" aria-hidden="true" />Permissions by role</h3>
        <p className="text-sm text-slate-600 mt-1">{canManage ? 'Tick to give a permission to a role. Admin-only permissions stay on the admin roles.' : 'Read only: changing the map needs iam.manage.'}</p>
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-100">
          <table className="text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th scope="col" className="px-3 py-2 text-start sticky start-0 bg-slate-50">Permission</th>
                {roles.map((r) => <th key={r} scope="col" className="px-2 py-2 whitespace-nowrap">{r}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {permissions.map((p) => (
                <tr key={p.key}>
                  <th scope="row" className="px-3 py-2 text-start font-normal sticky start-0 bg-white">
                    <span className="font-mono text-slate-900">{p.key}</span>{p.admin_only && <span className="ms-1 rounded bg-amber-100 px-1 text-[10px] font-bold text-amber-900">admin only</span>}
                    <span className="block text-slate-500">{p.description}</span>
                  </th>
                  {roles.map((r) => {
                    const id = `${r}|${p.key}`;
                    const locked = !canManage || (p.admin_only && !ADMIN_ROLES.has(r)) || (r === 'admin' && p.key === 'iam.manage');
                    return (
                      <td key={r} className="px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          aria-label={`${p.key} for ${r}`}
                          checked={held.has(id)}
                          disabled={locked || busy === id}
                          onChange={(e) => toggle(r, p.key, e.target.checked)}
                          className="h-4 w-4 accent-gold disabled:opacity-40"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
