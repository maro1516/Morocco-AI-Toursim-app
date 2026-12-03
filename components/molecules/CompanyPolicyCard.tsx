import React, { useEffect, useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { useAuth } from '../../hooks/useAuth';
import type { TravelPolicy } from '../../types';

const CATEGORIES = ['Hotel', 'Meal', 'Transport', 'Flight', 'Activity', 'Other'];

/**
 * The company's enforced travel limits (MSJ-16). These are the values the database uses to flag
 * expenses (MSJ-47), so what is shown here is what is applied. Travel managers and admins edit;
 * everyone else in the company reads.
 */
export const CompanyPolicyCard: React.FC<{ onNotify?: (m: string, t?: 'success' | 'error' | 'info') => void }> = ({ onNotify }) => {
  const { currentUser, demoRole } = useAuth();
  const companyId = currentUser?.companyId;
  const canEdit = !demoRole && Boolean(currentUser && (currentUser.role === 'admin' || currentUser.roles?.includes('travel_manager')));
  const [policy, setPolicy] = useState<TravelPolicy | null>(null);
  const [hotel, setHotel] = useState('');
  const [flight, setFlight] = useState('');
  const [allowed, setAllowed] = useState<string[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'saving'>('loading');

  useEffect(() => {
    let alive = true;
    if (!companyId || demoRole) { setState('ready'); return undefined; }
    dataService.getTravelPolicy(companyId)
      .then((p) => {
        if (!alive) return;
        setPolicy(p);
        if (p) { setHotel(String(p.maxHotelPricePerNight)); setFlight(String(p.maxFlightPrice)); setAllowed(p.allowedCategories); }
      })
      .catch((e) => onNotify?.(e instanceof Error ? e.message : 'Could not load the policy', 'error'))
      .finally(() => alive && setState('ready'));
    return () => { alive = false; };
  }, [companyId, demoRole, onNotify]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId) return;
    const h = Number(hotel), f = Number(flight);
    if (!(h >= 0) || !(f >= 0) || hotel === '' || flight === '') { onNotify?.('Enter both limits in MAD (0 or more).', 'error'); return; }
    setState('saving');
    try {
      const saved = await dataService.saveTravelPolicy({ id: policy?.id, companyId, maxHotelPricePerNight: h, maxFlightPrice: f, allowedCategories: allowed });
      setPolicy(saved);
      onNotify?.('Policy saved. New and edited expenses are checked against it.', 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Could not save the policy', 'error');
    } finally {
      setState('ready');
    }
  };

  const toggle = (c: string) => setAllowed((a) => (a.includes(c) ? a.filter((x) => x !== c) : [...a, c]));

  return (
    <section aria-labelledby="company-policy" className="mb-10 rounded-[32px] border border-slate-100 bg-white p-6 md:p-8 shadow-sm">
      <h2 id="company-policy" className="flex items-center gap-2 text-xl font-bold text-slate-900">
        <ShieldCheck className="h-5 w-5 text-cedar" aria-hidden="true" /> Company limits (applied to expenses)
      </h2>
      <p className="mt-1 text-sm text-slate-600">Expenses above these limits, or outside the allowed categories, are flagged automatically when they are submitted.</p>

      {state === 'loading' ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading…</p>
      ) : demoRole ? (
        <p className="mt-6 text-sm text-slate-600">Demo profile: company limits are not shown. Sign in with a company account to see or set them.</p>
      ) : !companyId ? (
        <p className="mt-6 text-sm text-slate-600">Your account is not linked to a company yet. An admin links accounts to a company in the Admin console.</p>
      ) : (
        <form onSubmit={save} className="mt-6 grid gap-5 md:grid-cols-3">
          <label className="text-sm font-semibold text-slate-700">
            Hotel, per night (MAD)
            <input type="number" min={0} step="1" inputMode="numeric" value={hotel} onChange={(e) => setHotel(e.target.value)} disabled={!canEdit}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal disabled:bg-slate-50" required />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Flight, per ticket (MAD)
            <input type="number" min={0} step="1" inputMode="numeric" value={flight} onChange={(e) => setFlight(e.target.value)} disabled={!canEdit}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal disabled:bg-slate-50" required />
          </label>
          <fieldset className="text-sm">
            <legend className="font-semibold text-slate-700">Allowed categories <span className="font-normal text-slate-500">(none ticked = all)</span></legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <label key={c} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5">
                  <input type="checkbox" checked={allowed.includes(c)} onChange={() => toggle(c)} disabled={!canEdit} /> {c}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="md:col-span-3 flex flex-wrap items-center gap-3">
            {canEdit ? (
              <button type="submit" disabled={state === 'saving'} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-cedar disabled:opacity-60">
                {state === 'saving' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} {policy ? 'Save changes' : 'Set company limits'}
              </button>
            ) : (
              <p className="text-xs text-slate-500">Only your company's travel manager can change these limits.</p>
            )}
            {!policy && <p className="text-xs text-slate-500">No limits set yet: every expense counts as within policy.</p>}
          </div>
        </form>
      )}
    </section>
  );
};
