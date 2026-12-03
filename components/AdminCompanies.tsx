import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Loader2, Mail } from 'lucide-react';
import { dataService } from '../services/dataService';

type Company = Awaited<ReturnType<typeof dataService.listCompanies>>[number];
type Role = 'employee' | 'finance_manager' | 'travel_manager';

/** MSJ-40: create a company and invite people to it with a role. */
export const AdminCompanies: React.FC<{ onNotify?: (m: string, t?: 'success' | 'error' | 'info') => void }> = ({ onNotify }) => {
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [name, setName] = useState('');
  const [inviteFor, setInviteFor] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('employee');
  const [busy, setBusy] = useState<'create' | 'invite' | null>(null);

  const load = useCallback(() => {
    dataService.listCompanies().then(setCompanies).catch((e) => onNotify?.(e instanceof Error ? e.message : String(e), 'error'));
  }, [onNotify]);
  useEffect(load, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy('create');
    try { const id = await dataService.createCompany(name); setName(''); setInviteFor(id); onNotify?.('Company created.', 'success'); load(); }
    catch (err) { onNotify?.(err instanceof Error ? err.message : String(err), 'error'); }
    finally { setBusy(null); }
  };
  const invite = async (e: React.FormEvent) => {
    e.preventDefault(); if (!inviteFor) return; setBusy('invite');
    try {
      const r = await dataService.inviteToCompany(inviteFor, email, role);
      onNotify?.(r === 'linked' ? 'That account already existed: it is now in the company with this role.'
        : r === 'invited' ? 'Invitation email sent. They join the company with this role when they sign up.'
        : 'Invite recorded, but the email could not be sent. They join automatically if they sign up with this address.', r === 'recorded' ? 'info' : 'success');
      setEmail(''); load();
    } catch (err) { onNotify?.(err instanceof Error ? err.message : String(err), 'error'); }
    finally { setBusy(null); }
  };

  const field = 'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm';
  return (
    <div className="space-y-6">
      <section className="rounded-[32px] border border-slate-100 bg-white p-6 md:p-8 shadow-sm">
        <h3 className="flex items-center gap-2 text-xl font-bold"><Building2 className="h-5 w-5 text-gold-deep" aria-hidden="true" /> Companies</h3>
        <form onSubmit={create} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <label className="flex-1 text-sm font-semibold text-slate-700">New company name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required className={`${field} mt-1 font-normal`} />
          </label>
          <button type="submit" disabled={busy !== null} className="self-end rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-cedar disabled:opacity-60">
            {busy === 'create' ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Creating" /> : 'Create company'}
          </button>
        </form>
        {companies === null ? <p className="mt-6 text-sm text-slate-500">Loading…</p> : companies.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">No companies yet.</p>
        ) : (
          <div tabIndex={0} className="mt-6 overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead className="text-slate-500"><tr>{['Company', 'Members', 'Pending invites', 'Created'].map((h) => <th key={h} scope="col" className="px-2 py-2 text-start font-semibold">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {companies.map((c) => (
                  <tr key={c.id}>
                    <th scope="row" className="px-2 py-2 text-start font-medium">{c.name}</th>
                    <td className="px-2 py-2">{c.members}</td><td className="px-2 py-2">{c.pending_invites}</td>
                    <td className="px-2 py-2">{new Date(c.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-[32px] border border-slate-100 bg-white p-6 md:p-8 shadow-sm">
        <h3 className="flex items-center gap-2 text-xl font-bold"><Mail className="h-5 w-5 text-gold-deep" aria-hidden="true" /> Invite someone</h3>
        <p className="mt-1 text-sm text-slate-600">An existing account is linked at once. A new person gets a sign-up email and joins the company with this role when they sign up with that address.</p>
        <form onSubmit={invite} className="mt-4 grid gap-3 md:grid-cols-4">
          <label className="text-sm font-semibold text-slate-700">Company
            <select value={inviteFor} onChange={(e) => setInviteFor(e.target.value)} required className={`${field} mt-1 font-normal`}>
              <option value="">Choose…</option>
              {(companies ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} autoComplete="off" className={`${field} mt-1 font-normal`} />
          </label>
          <label className="text-sm font-semibold text-slate-700">Role
            <select value={role} onChange={(e) => setRole(e.target.value as Role)} className={`${field} mt-1 font-normal`}>
              <option value="employee">Employee</option>
              <option value="finance_manager">Finance manager</option>
              <option value="travel_manager">Travel manager</option>
            </select>
          </label>
          <button type="submit" disabled={busy !== null || !inviteFor} className="self-end rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-cedar disabled:opacity-60">
            {busy === 'invite' ? 'Inviting…' : 'Send invite'}
          </button>
        </form>
      </section>
    </div>
  );
};
