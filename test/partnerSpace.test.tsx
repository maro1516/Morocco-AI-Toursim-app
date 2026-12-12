// MSJ-495: partner space follows the tenant lifecycle of MSJ-494 (migration 20261212000100).
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const rpc = vi.fn();
vi.mock('../services/supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    rpc: (...a: unknown[]) => rpc(...a),
    from: () => ({ select: () => ({ eq: () => ({ order: () => ({ order: () => ({ limit: async () => ({ data: [], error: null }) }) }) }) }) }),
  },
}));

import { canMove, requiredChecks, nextStep, missingChecks, LIFECYCLE } from '../services/lifecycle';
import { PARTNER_DICTS } from '../services/i18nPartner';
import { canOpen, secondaryNav } from '../services/navigation';
import { PartnerSpace } from '../components/PartnerSpace';

const org = (over: Record<string, unknown> = {}) => ({
  id: 'o1', kind: 'riad', name: 'Riad Atlas', lifecycle_status: 'draft', published: false, status_reason: null,
  roles: ['hotel_manager'], required_checks: ['identity', 'business_registration', 'tourism_licence'],
  passed_checks: ['identity'], expiring_checks: [], offers_published: 0, ...over,
});

describe('lifecycle rules mirror the database (MSJ-494)', () => {
  it('members only send or take back their file', () => {
    expect(canMove('draft', 'submitted', false)).toBe(true);
    expect(canMove('submitted', 'draft', false)).toBe(true);
    expect(canMove('submitted', 'verified', false)).toBe(false);
    expect(canMove('suspended', 'active', false)).toBe(false);
  });
  it('admins follow the allowed moves only', () => {
    expect(canMove('submitted', 'verified', true)).toBe(true);
    expect(canMove('verified', 'active', true)).toBe(true);
    expect(canMove('draft', 'active', true)).toBe(false);
    expect(canMove('offboarded', 'active', true)).toBe(false);
    for (const s of LIFECYCLE) expect(canMove(s, s, false)).toBe(true);
  });
  it('required checks per kind, identity by default', () => {
    expect(requiredChecks('chauffeur')).toEqual(['identity', 'driving_licence', 'vehicle_insurance']);
    expect(requiredChecks('bazaar')).toEqual(['identity']);
    expect(requiredChecks('something_new')).toEqual(['identity']);
  });
  it('next step for each status', () => {
    const base = { expiring_checks: [] as string[], offers_published: 0 };
    expect(nextStep({ ...base, lifecycle_status: 'draft' })).toBe('submit');
    expect(nextStep({ ...base, lifecycle_status: 'submitted' })).toBe('wait_review');
    expect(nextStep({ ...base, lifecycle_status: 'verified' })).toBe('wait_activation');
    expect(nextStep({ ...base, lifecycle_status: 'active' })).toBe('add_offer');
    expect(nextStep({ ...base, lifecycle_status: 'active', offers_published: 2 })).toBe('all_set');
    expect(nextStep({ lifecycle_status: 'active', offers_published: 2, expiring_checks: ['identity'] })).toBe('renew_checks');
    expect(nextStep({ ...base, lifecycle_status: 'suspended' })).toBe('suspended');
    expect(nextStep({ ...base, lifecycle_status: 'offboarded' })).toBe('closed');
    expect(missingChecks(org() as any)).toEqual(['business_registration', 'tourism_licence']);
  });
});

describe('partner space strings', () => {
  const en = PARTNER_DICTS.en as Record<string, string>;
  const keys = Object.keys(en);
  const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
  it.each(['fr', 'ar'] as const)('%s has every key with the same {placeholders}', (l) => {
    const d = PARTNER_DICTS[l] as Record<string, string>;
    expect(keys.filter((k) => !d[k]?.trim())).toEqual([]);
    expect(keys.filter((k) => holes(en[k]) !== holes(d[k]))).toEqual([]);
  });
  it('Arabic uses no Latin letters', () => {
    const ar = PARTNER_DICTS.ar as Record<string, string>;
    expect(keys.filter((k) => /[A-Za-z]/.test(ar[k].replace(/\{\w+\}/g, '')))).toEqual([]);
  });
});

describe('who opens the partner space', () => {
  it('partner roles see it in the account menu and can open it; travellers cannot', () => {
    const items = (r: any) => secondaryNav(r, true, r).flatMap((g) => g.items.map((i) => i.id));
    expect(items('hotel_manager')).toContain('partner');
    expect(items('artisan')).toContain('partner');
    expect(items('user')).not.toContain('partner');
    expect(canOpen('partner', 'hotel_manager', true, 'hotel_manager')).toBe(true);
    expect(canOpen('partner', 'user', true, 'user')).toBe(false);
    expect(canOpen('partner', 'hotel_manager', false, 'hotel_manager')).toBe(false);
  });
  it('a demo profile does not open it: the real role decides', () => {
    expect(canOpen('partner', 'hotel_manager', true, 'user')).toBe(false);
  });
});

describe('PartnerSpace screen', () => {
  beforeEach(() => rpc.mockReset());

  it('shows the status, the next step and what is still to check, and sends the file', async () => {
    rpc.mockImplementation(async (fn: string) => {
      if (fn === 'my_organisations') return { data: [org()], error: null };
      if (fn === 'submit_organisation_for_review') return { data: 'submitted', error: null };
      return { data: null, error: null };
    });
    const notify = vi.fn();
    render(<PartnerSpace signedIn onShowNotification={notify} />);
    expect(await screen.findByText('Riad Atlas')).toBeTruthy();
    expect(screen.getAllByText('Draft').length).toBeGreaterThan(0);
    expect(screen.getByText(/send your file/)).toBeTruthy();
    expect(screen.getAllByText(/Not checked yet/).length).toBe(2);
    expect(screen.getByText('Published offers: 0')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Send my file for review' }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('submit_organisation_for_review', { _org: 'o1', _withdraw: false }));
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Sent. The team will review your file.', 'success'));
  });

  it('shows the reason of a suspension and no action button', async () => {
    rpc.mockResolvedValue({ data: [org({ lifecycle_status: 'suspended', status_reason: 'Licence expired', passed_checks: ['identity', 'business_registration', 'tourism_licence'] })], error: null });
    render(<PartnerSpace signedIn />);
    expect(await screen.findByText('Reason given by the team: Licence expired')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /file/ })).toBeNull();
  });

  it('says plainly when the account has no organisation, and when loading fails', async () => {
    rpc.mockResolvedValueOnce({ data: [], error: null });
    const { unmount } = render(<PartnerSpace signedIn />);
    expect(await screen.findByText('Your account is not linked to a partner organisation yet.')).toBeTruthy();
    unmount();
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
    render(<PartnerSpace signedIn />);
    expect(await screen.findByText('We could not load your partner space: boom')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('asks to sign in when signed out, without calling the database', () => {
    render(<PartnerSpace signedIn={false} />);
    expect(screen.getByText('Sign in to see your partner space.')).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('environments', () => {
  it('the partner space is off in production until its migration is applied there', async () => {
    const { featureOn } = await import('../config/features');
    expect(featureOn('partner', 'production')).toBe(false);
    expect(featureOn('partner', 'preprod')).toBe(true);
  });
});
