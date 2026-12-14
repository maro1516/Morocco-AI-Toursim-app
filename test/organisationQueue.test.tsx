// MSJ-496: admin review queue over the tenant lifecycle (migration 20261212000100).
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const rpc = vi.fn();
const tables: Record<string, unknown[]> = {};
const calls: Array<{ table: string; ops: Array<[string, unknown[]]> }> = [];
function query(table: string) {
  const entry = { table, ops: [] as Array<[string, unknown[]]> };
  calls.push(entry);
  const q: any = new Proxy({}, {
    get: (_t, op: string) => {
      if (op === 'then') return (res: (v: unknown) => void) => res({ data: tables[table] ?? [], error: null });
      return (...args: unknown[]) => { entry.ops.push([op, args]); return q; };
    },
  });
  return q;
}
vi.mock('../services/supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: { rpc: (...a: unknown[]) => rpc(...a), from: (t: string) => query(t) },
}));

import { adminMoves, needsReason } from '../services/lifecycle';
import { OrganisationQueue } from '../components/OrganisationQueue';

const riad = { id: 'o1', kind: 'riad', name: 'Riad Atlas', lifecycle_status: 'submitted', status_reason: null, status_changed_at: '2026-12-10T10:00:00Z', published: false };

describe('admin moves mirror the database', () => {
  it('lists only allowed moves', () => {
    expect(adminMoves('submitted')).toEqual(['verified', 'offboarded']);
    expect(adminMoves('active')).toEqual(['suspended', 'offboarded']);
    expect(adminMoves('offboarded')).toEqual([]);
    expect(needsReason('suspended')).toBe(true);
    expect(needsReason('verified')).toBe(false);
  });
});

describe('OrganisationQueue', () => {
  beforeEach(() => {
    rpc.mockReset(); calls.length = 0;
    tables.organisations = [riad];
    tables.organisation_checks = [{ organisation_id: 'o1', kind: 'identity', status: 'passed', expires_on: null, note: null, checked_at: null }];
  });

  it('lists organisations in review by default and never client companies', async () => {
    render(<OrganisationQueue />);
    expect(await screen.findByText('Riad Atlas')).toBeTruthy();
    const org = calls.find((c) => c.table === 'organisations')!;
    expect(org.ops).toContainEqual(['eq', ['lifecycle_status', 'submitted']]);
    expect(org.ops).toContainEqual(['neq', ['kind', 'client_company']]);
  });

  it('records a document with its end date, and shows the database refusal of a verification', async () => {
    rpc.mockImplementation(async (fn: string) => fn === 'admin_set_organisation_status'
      ? { data: null, error: { message: 'checks missing: business_registration, tourism_licence' } }
      : { data: 'c1', error: null });
    const notify = vi.fn();
    render(<OrganisationQueue onShowNotification={notify} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review' }));
    expect(screen.getAllByText(/Not checked yet/).length).toBe(2);
    const dates = screen.getAllByLabelText('Valid until (optional)');
    fireEvent.change(dates[2], { target: { value: '2027-06-30' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Mark checked' })[2]);
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('admin_record_check',
      { _org: 'o1', _kind: 'tourism_licence', _status: 'passed', _expires_on: '2027-06-30', _note: null }));
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Recorded: Tourism licence.', 'success'));
    // The row stays open after the refresh.
    fireEvent.click(screen.getByRole('button', { name: 'Move to Verified' }));
    expect(await screen.findByText('checks missing: business_registration, tourism_licence')).toBeTruthy();
  });

  it('asks for a reason and a second press before closing an organisation', async () => {
    rpc.mockResolvedValue({ data: 'offboarded', error: null });
    render(<OrganisationQueue />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move to Closed' }));
    expect(screen.getByText('Give a reason first.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Reason shown to the partner/), { target: { value: 'Duplicate listing' } });
    fireEvent.click(screen.getByRole('button', { name: 'Move to Closed' }));
    expect(rpc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm: close Riad Atlas' }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('admin_set_organisation_status', { _org: 'o1', _status: 'offboarded', _reason: 'Duplicate listing' }));
  });

  it('switches the list with the filter', async () => {
    tables.organisations = [];
    render(<OrganisationQueue />);
    expect(await screen.findByText('No organisation in this list.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Suspended' }));
    await waitFor(() => expect(calls.some((c) => c.ops.some(([op, a]) => op === 'eq' && (a as string[])[1] === 'suspended'))).toBe(true));
  });
});

describe('PartnerSpace for an admin', () => {
  it('shows the review queue and no "not linked" message', async () => {
    const { PartnerSpace } = await import('../components/PartnerSpace');
    tables.organisations = [riad];
    tables.organisation_checks = [];
    rpc.mockResolvedValue({ data: [], error: null });
    render(<PartnerSpace signedIn isAdmin />);
    expect(await screen.findByText('Organisations to review')).toBeTruthy();
    expect(await screen.findByText('Riad Atlas')).toBeTruthy();
    expect(screen.queryByText('Your account is not linked to a partner organisation yet.')).toBeNull();
  });
  it('a partner never gets the queue', async () => {
    const { PartnerSpace } = await import('../components/PartnerSpace');
    rpc.mockResolvedValue({ data: [], error: null });
    render(<PartnerSpace signedIn />);
    expect(await screen.findByText('Your account is not linked to a partner organisation yet.')).toBeTruthy();
    expect(screen.queryByText('Organisations to review')).toBeNull();
  });
});
