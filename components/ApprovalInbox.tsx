// MSJ-218: approvals inbox. Claims waiting for the signed-in person, bulk approve/reject, and swipe on
// phones. The buttons do the same as the swipe, so nothing depends on gestures. The database decides who
// may decide each claim; this screen only asks, and reports what it skipped.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { dataService } from '../services/dataService';
import { reportError } from '../services/telemetry';
import { Expense, User } from '../types';
import { money } from '../services/i18nBusiness';
import { getLang } from '../services/i18n';

/** A horizontal drag this far (px) decides the claim. */
export const SWIPE_THRESHOLD_PX = 96;

/** Which decision a horizontal drag means, or null when it is too short to count. Right approves, left rejects. */
export function swipeOutcome(dx: number, threshold = SWIPE_THRESHOLD_PX): 'approve' | 'reject' | null {
  if (dx >= threshold) return 'approve';
  if (dx <= -threshold) return 'reject';
  return null;
}

const isFinanceManager = (user: User) => user.role === 'finance_manager' || !!user.roles?.includes('finance_manager');

const stageLabel = (e: Expense): string => {
  if (e.approvalStep === 'finance') return 'Waiting for finance approval';
  if (e.approvalPath === 'manager_finance') return 'Your approval, then finance';
  return 'Waiting for your approval';
};

type Notify = (message: string, type?: any) => void;

function useSwipe(onDecide: (approve: boolean) => void, disabled: boolean) {
  const start = useRef<{ x: number; id: number } | null>(null);
  const [dx, setDx] = useState(0);

  const onPointerDown = (ev: React.PointerEvent<HTMLDivElement>) => {
    // Presses on buttons and checkboxes stay plain clicks: capturing the pointer here would swallow them.
    if (disabled || ev.button > 0 || (ev.target as HTMLElement).closest('button,input,select,a')) return;
    start.current = { x: ev.clientX, id: ev.pointerId };
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
  };
  const onPointerMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (start.current) setDx(ev.clientX - start.current.x);
  };
  const onPointerEnd = (ev: React.PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    start.current = null;
    setDx(0);
    if (!s) return;
    const outcome = swipeOutcome(ev.clientX - s.x);
    if (outcome) onDecide(outcome === 'approve');
  };
  return {
    dx,
    handlers: { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd },
  };
}

interface ClaimProps {
  claim: Expense;
  checked: boolean;
  busy: boolean;
  onToggle: () => void;
  onDecide: (approve: boolean) => void;
}

const ClaimCard: React.FC<ClaimProps> = ({ claim, checked, busy, onToggle, onDecide }) => {
  const { dx, handlers } = useSwipe(onDecide, busy);
  return (
    <li className="relative overflow-hidden rounded-2xl">
      <div aria-hidden="true" className="absolute inset-0 flex items-center justify-between px-5 text-sm font-bold">
        <span className="text-emerald-700">Approve</span>
        <span className="text-red-600">Reject</span>
      </div>
      <div
        {...handlers}
        style={{ transform: `translateX(${dx}px)`, touchAction: 'pan-y', transition: dx ? 'none' : 'transform 150ms ease-out' }}
        className="relative flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        aria-describedby="approval-swipe-hint"
      >
        <div className="flex items-center gap-4">
          <input
            type="checkbox"
            checked={checked}
            onChange={onToggle}
            aria-label={`Select the claim at ${claim.merchant}`}
            className="h-5 w-5 shrink-0 accent-emerald-700"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold text-slate-900">{claim.merchant}</p>
            <p className="text-sm text-slate-500">{claim.category} · {claim.date}</p>
            <p className="mt-1 text-xs font-semibold text-slate-500">{stageLabel(claim)}</p>
          </div>
          <p className="shrink-0 font-bold tabular-nums text-slate-900">{money(claim.amount, claim.currency, getLang())}</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onDecide(true)}
            disabled={busy}
            className="flex flex-1 items-center justify-center gap-2 min-h-[44px] rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Approve
          </button>
          <button
            type="button"
            onClick={() => onDecide(false)}
            disabled={busy}
            className="flex flex-1 items-center justify-center gap-2 min-h-[44px] rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <XCircle className="h-4 w-4" aria-hidden="true" /> Reject
          </button>
        </div>
      </div>
    </li>
  );
};

/** Finance managers: the company's MAD limit for manager approval, and each person's approver. */
export const ApprovalSettings: React.FC<{ user: User; onShowNotification?: Notify }> = ({ user, onShowNotification }) => {
  const companyId = user.companyId;
  const [limit, setLimit] = useState('');
  const [people, setPeople] = useState<Awaited<ReturnType<typeof dataService.getCompanyApprovers>>>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!companyId) return;
    let alive = true;
    (async () => {
      try {
        const [value, team] = await Promise.all([dataService.getApprovalLimit(companyId), dataService.getCompanyApprovers()]);
        if (alive) { setLimit(String(value)); setPeople(team); }
      } catch (error) {
        reportError(error, 'approval settings');
        onShowNotification?.('Could not load approval settings', 'error');
      }
    })();
    return () => { alive = false; };
  }, [companyId]); // onShowNotification is only used for messages, so it does not trigger a reload.

  if (!companyId) {
    return <p className="text-sm text-slate-500">Join a company to set approval rules.</p>;
  }

  const saveLimit = async () => {
    const value = Number(limit);
    if (!Number.isFinite(value) || value < 0) {
      onShowNotification?.('Enter an amount of 0 MAD or more', 'error');
      return;
    }
    setSaving(true);
    try {
      await dataService.saveApprovalLimit(companyId, value);
      onShowNotification?.(`Manager approval now covers claims under ${value} MAD`, 'success');
    } catch (error) {
      reportError(error, 'saving approval limit');
      onShowNotification?.(error instanceof Error ? error.message : 'Could not save the limit', 'error');
    } finally {
      setSaving(false);
    }
  };

  const changeApprover = async (personId: string, managerId: string | null) => {
    try {
      await dataService.setApprovalManager(personId, managerId);
      setPeople((prev) => prev.map((p) => (p.id === personId ? { ...p, managerId } : p)));
      onShowNotification?.('Approver saved', 'success');
    } catch (error) {
      reportError(error, 'saving approver');
      onShowNotification?.(error instanceof Error ? error.message : 'Could not save the approver', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor="approval-limit" className="block text-sm font-bold text-slate-900">
          A manager approves claims under (MAD)
        </label>
        <p className="mb-2 text-xs text-slate-500">Claims at or above this amount, and claims in other currencies, also need finance.</p>
        <div className="flex gap-2">
          <input
            id="approval-limit"
            type="number"
            min={0}
            step={1}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            className="min-h-[44px] w-40 rounded-xl border border-slate-200 px-3 py-2"
          />
          <button type="button" onClick={saveLimit} disabled={saving}
            className="min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
            {saving ? 'Saving…' : 'Save limit'}
          </button>
        </div>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-bold text-slate-900">Who approves each person</h3>
        <ul className="divide-y divide-slate-100">
          {people.map((person) => (
            <li key={person.id} className="flex flex-col gap-2 py-3 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900">{person.name || person.email || 'Team member'}</p>
                {person.email && <p className="truncate text-xs text-slate-500">{person.email}</p>}
              </div>
              <select
                aria-label={`Approver for ${person.name || person.email || 'this person'}`}
                value={person.managerId ?? ''}
                onChange={(e) => changeApprover(person.id, e.target.value || null)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">No manager: finance approves</option>
                {people.filter((p) => p.id !== person.id).map((m) => (
                  <option key={m.id} value={m.id}>{m.name || m.email || 'Team member'}</option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

interface InboxProps {
  user: User;
  onShowNotification?: Notify;
}

export const ApprovalInbox: React.FC<InboxProps> = ({ user, onShowNotification }) => {
  const [queue, setQueue] = useState<Expense[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const notifyRef = useRef<Notify | undefined>(onShowNotification);
  notifyRef.current = onShowNotification;

  const finance = isFinanceManager(user);
  const guest = !user || user.id === 'guest';

  const refresh = useCallback(async () => {
    try {
      const next = await dataService.getApprovalQueue();
      setQueue(next);
      const waiting = new Set(next.map((c) => c.id));
      setSelected((prev) => new Set([...prev].filter((id) => waiting.has(id))));
    } catch (error) {
      reportError(error, 'approval queue');
      notifyRef.current?.('Could not load approvals', 'error');
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (guest) { setLoaded(true); return; }
    void refresh();
  }, [guest, refresh]);

  const decide = async (ids: string[], approve: boolean) => {
    if (ids.length === 0 || busy) return;
    setBusy(true);
    try {
      const { decided, skipped } = await dataService.decideExpenses(ids, approve);
      const note = skipped > 0 ? ` ${skipped} skipped: not yours to decide now.` : '';
      if (decided > 0) {
        notifyRef.current?.(`${approve ? 'Approved' : 'Rejected'} ${decided} claim${decided === 1 ? '' : 's'}.${note}`, 'success');
      } else {
        notifyRef.current?.(`Nothing was decided.${note}`, 'error');
      }
      setSelected(new Set());
      await refresh();
    } catch (error) {
      reportError(error, 'approval decision');
      notifyRef.current?.(error instanceof Error ? error.message : 'Could not save the decision', 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  const allSelected = queue.length > 0 && selected.size === queue.length;

  if (!loaded) return null;
  if (queue.length === 0 && !finance) return null;

  return (
    <section aria-labelledby="approvals-title" className="mb-12 rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm md:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="approvals-title" className="flex items-center gap-2 text-2xl font-bold font-serif text-slate-900">
            <ShieldCheck className="h-6 w-6 text-emerald-700" aria-hidden="true" /> Approvals
          </h2>
          <p className="text-sm text-slate-500">{queue.length} waiting for you</p>
        </div>
      </div>

      {queue.length === 0 ? (
        <p className="rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500">No claims are waiting for a decision.</p>
      ) : (
        <>
          <p id="approval-swipe-hint" className="mb-4 text-xs text-slate-500">
            Swipe a claim right to approve or left to reject, or use the buttons.
          </p>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={allSelected} className="h-5 w-5 accent-emerald-700"
                onChange={() => setSelected(allSelected ? new Set() : new Set(queue.map((c) => c.id)))} />
              Select all
            </label>
            {selected.size > 0 && (
              <>
                <span className="text-sm text-slate-500">{selected.size} selected</span>
                <button type="button" disabled={busy} onClick={() => decide([...selected], true)}
                  className="min-h-[44px] rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
                  Approve selected
                </button>
                <button type="button" disabled={busy} onClick={() => decide([...selected], false)}
                  className="min-h-[44px] rounded-xl border border-red-200 px-4 py-2 text-sm font-bold text-red-700 disabled:opacity-50">
                  Reject selected
                </button>
                <button type="button" onClick={() => setSelected(new Set())}
                  className="min-h-[44px] px-2 text-sm font-semibold text-slate-600 underline">
                  Clear
                </button>
              </>
            )}
          </div>
          <ul className="space-y-3">
            {queue.map((claim) => (
              <ClaimCard
                key={claim.id}
                claim={claim}
                checked={selected.has(claim.id)}
                busy={busy}
                onToggle={() => toggle(claim.id)}
                onDecide={(approve) => decide([claim.id], approve)}
              />
            ))}
          </ul>
        </>
      )}

      {finance && (
        <details className="mt-8 rounded-2xl border border-slate-200 p-4">
          <summary className="min-h-[44px] cursor-pointer content-center text-sm font-bold text-slate-900">Approval rules and approvers</summary>
          <div className="mt-4">
            <ApprovalSettings user={user} onShowNotification={onShowNotification} />
          </div>
        </details>
      )}
    </section>
  );
};
