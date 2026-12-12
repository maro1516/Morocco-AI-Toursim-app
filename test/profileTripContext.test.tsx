// MSJ-488: who travels and the reason for the trip live on the traveller profile and prefill the planner.
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, cleanup, act } from '@testing-library/react';
import fs from 'node:fs';
import React from 'react';
import { TRAVEL_PARTIES, TRIP_REASONS } from '../types';
import { setLang, t, type Lang } from '../services/i18n';

// One signed-in traveller; profile reads come from `db.profile`, writes are recorded and applied to it.
const db: { profile: Record<string, unknown>; updates: Record<string, unknown>[] } = { profile: {}, updates: [] };
const session = { user: { id: 'u488', email: 'nadia@example.ma' } };

vi.mock('../services/supabaseClient', () => {
  const table = (name: string) => {
    const b: any = {};
    for (const m of ['select', 'insert', 'delete', 'neq', 'gte', 'lte', 'in', 'order', 'limit', 'filter', 'match', 'is', 'or']) b[m] = () => b;
    b.eq = () => (name === 'user_roles' ? Promise.resolve({ data: [], error: null }) : b);
    b.update = (row: Record<string, unknown>) => {
      if (name === 'profiles') { db.updates.push(row); db.profile = { ...db.profile, ...row }; }
      return b;
    };
    b.maybeSingle = () => Promise.resolve({ data: name === 'profiles' ? db.profile : null, error: null });
    b.single = () => Promise.resolve({ data: name === 'profiles' ? { id: 'u488' } : null, error: null });
    b.then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve({ data: [], error: null, count: 0 }).then(res, rej);
    return b;
  };
  const channel: any = { on: () => channel, subscribe: () => channel };
  return {
    isSupabaseConfigured: true,
    unwrap: (r: { data: unknown; error: { message: string } | null }, what: string) => {
      if (r.error) throw new Error(`${what}: ${r.error.message}`);
      return r.data;
    },
    getAuthProviders: () => Promise.resolve({}),
    supabase: {
      from: vi.fn(table),
      rpc: vi.fn(() => Promise.resolve({ data: [], error: null })),
      channel: vi.fn(() => channel),
      removeChannel: vi.fn(),
      auth: {
        getSession: vi.fn(() => Promise.resolve({ data: { session } })),
        onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      },
      storage: { from: vi.fn(() => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }), list: () => Promise.resolve({ data: [] }) })) },
      functions: { invoke: vi.fn(() => Promise.resolve({ data: null, error: new Error('offline') })) },
    },
  };
});

// The profile page's game panels read their own data; they are not what this ticket changes.
vi.mock('../components/AccountData', () => ({ AccountData: () => null }));
vi.mock('../components/PassportStamps', () => ({ PassportStamps: () => null }));
vi.mock('../components/ExplorerRank', () => ({ ExplorerRank: () => null }));
vi.mock('../components/ExplorerQuests', () => ({ ExplorerQuests: () => null }));
vi.mock('../components/ExplorerShare', () => ({ ExplorerShare: () => null }));
vi.mock('../components/ExplorerMoments', () => ({ ExplorerMoments: () => null }));
vi.mock('../hooks/useMoments', () => ({ useMoments: () => ({ quests: [] }) }));
vi.mock('../hooks/useExplorerData', () => ({ useExplorerData: () => ({}) }));

import * as sessionStore from '../services/session';
import { ProfilePage } from '../components/ProfilePage';
import { ItineraryGenerator } from '../components/ItineraryGenerator';

const baseProfile = { id: 'u488', email: 'nadia@example.ma', name: 'Nadia', favorites: [], interests: [], preferred_language: 'en' };
const reload = async () => { await act(async () => { await sessionStore.refreshSession(); }); };

beforeAll(async () => {
  db.profile = { ...baseProfile, travel_party: 'family', trip_reason: 'family_visit' };
  sessionStore.initSession();
  await vi.waitFor(() => expect(sessionStore.isSessionReady()).toBe(true));
});

beforeEach(async () => {
  db.updates = [];
  db.profile = { ...baseProfile, travel_party: 'family', trip_reason: 'family_visit' };
  await reload();
});

afterEach(() => { cleanup(); setLang('en'); });

describe('MSJ-488 session: who travels and why', () => {
  it('MSJ-488 maps travel_party and trip_reason onto the user profile (camelCase)', () => {
    expect(sessionStore.getCurrentUser()?.profile).toMatchObject({ travelParty: 'family', tripReason: 'family_visit' });
  });

  it('MSJ-488 leaves both unset when the profile has none', async () => {
    db.profile = { ...baseProfile, travel_party: null, trip_reason: null };
    await reload();
    const p = sessionStore.getCurrentUser()?.profile;
    expect(p?.travelParty).toBeUndefined();
    expect(p?.tripReason).toBeUndefined();
  });

  it('MSJ-488 saves both fields, and null when cleared', async () => {
    await sessionStore.updateProfile({ name: 'Nadia', interests: [], preferredLanguage: 'en', travelParty: 'couple', tripReason: 'spiritual' });
    expect(db.updates.at(-1)).toMatchObject({ travel_party: 'couple', trip_reason: 'spiritual' });
    expect(sessionStore.getCurrentUser()?.profile).toMatchObject({ travelParty: 'couple', tripReason: 'spiritual' });
    await sessionStore.updateProfile({ name: 'Nadia', interests: [], preferredLanguage: 'en' });
    expect(db.updates.at(-1)).toMatchObject({ travel_party: null, trip_reason: null });
  });
});

describe('MSJ-488 profile page chips', () => {
  const LANGS: Lang[] = ['en', 'fr', 'es', 'ar'];
  it.each(LANGS)('MSJ-488 shows both chip groups in %s with the planner words, pressed from the saved profile', async (l) => {
    setLang(l);
    render(<ProfilePage onSignIn={() => {}} />);
    const who = await screen.findByRole('group', { name: t('planner.travellers', {}, l) });
    const why = screen.getByRole('group', { name: t('planner.purpose', {}, l) });
    for (const w of TRAVEL_PARTIES) {
      const b = within(who).getByRole('button', { name: t(`planner.travellers.${w}`, {}, l) });
      expect(b.getAttribute('aria-pressed')).toBe(String(w === 'family'));
      expect(b.className).toContain('min-h-[44px]');
    }
    for (const g of TRIP_REASONS) {
      const b = within(why).getByRole('button', { name: t(`planner.purpose.${g}`, {}, l) });
      expect(b.getAttribute('aria-pressed')).toBe(String(g === 'family_visit'));
      expect(b.className).toContain('min-h-[44px]');
    }
    expect(screen.getByText(t('profile.tripHint', {}, l))).toBeTruthy();
    if (l === 'ar') expect(t('profile.tripHint', {}, l)).not.toMatch(/[A-Za-z]/);
  });

  it('MSJ-488 picking, clearing and saving sends both fields', async () => {
    render(<ProfilePage onSignIn={() => {}} />);
    const who = await screen.findByRole('group', { name: "Who's travelling" });
    const why = screen.getByRole('group', { name: 'Reason for the trip' });
    fireEvent.click(within(who).getByRole('button', { name: 'Friends' }));
    fireEvent.click(within(why).getByRole('button', { name: 'Spiritual trip' }));
    expect(within(who).getByRole('button', { name: 'Friends' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Save profile/ }));
    await waitFor(() => expect(db.updates.at(-1)).toMatchObject({ travel_party: 'friends', trip_reason: 'spiritual' }));
    // Tapping a pressed chip again clears it.
    fireEvent.click(within(who).getByRole('button', { name: 'Friends' }));
    fireEvent.click(within(why).getByRole('button', { name: 'Spiritual trip' }));
    expect(within(who).getAllByRole('button').every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Save profile/ }));
    await waitFor(() => expect(db.updates.at(-1)).toMatchObject({ travel_party: null, trip_reason: null }));
  });
});

describe('MSJ-488 planner prefill', () => {
  const pressed = (name: string) => screen.getByRole('button', { name, hidden: true }).getAttribute('aria-pressed');

  it('MSJ-488 the planner starts from the saved who and why', async () => {
    render(<ItineraryGenerator roadmap={[]} />);
    await waitFor(() => expect(pressed('Family with children')).toBe('true'));
    expect(pressed('Visiting family')).toBe('true');
    expect(pressed('Holiday')).toBe('false');
  });

  it('MSJ-488 without saved values the planner keeps its defaults', async () => {
    db.profile = { ...baseProfile, travel_party: null, trip_reason: null };
    await reload();
    render(<ItineraryGenerator roadmap={[]} />);
    expect(pressed('Holiday')).toBe('true');
    expect(TRAVEL_PARTIES.map((w) => pressed(t(`planner.travellers.${w}`)))).toEqual(['false', 'false', 'false', 'false']);
  });

  it("MSJ-488 the visitor's own pick in the planner wins over a later profile change", async () => {
    render(<ItineraryGenerator roadmap={[]} />);
    await waitFor(() => expect(pressed('Family with children')).toBe('true'));
    fireEvent.click(screen.getByRole('button', { name: 'Couple', hidden: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Holiday', hidden: true }));
    db.profile = { ...baseProfile, travel_party: 'solo', trip_reason: 'spiritual' };
    await reload();
    expect(pressed('Couple')).toBe('true');
    expect(pressed('Solo')).toBe('false');
    expect(pressed('Holiday')).toBe('true');
  });
});

describe('MSJ-488 migration', () => {
  const sql = fs.readFileSync('supabase/migrations/20261212000200_profile_travel_party_reason.sql', 'utf8');
  it('MSJ-488 adds both nullable columns idempotently', () => {
    expect(sql).toMatch(/add column if not exists travel_party text,/);
    expect(sql).toMatch(/add column if not exists trip_reason text;/);
    expect(sql).not.toMatch(/not null/i);
    expect(sql).toMatch(/drop constraint if exists profiles_travel_party_chk/);
    expect(sql).toMatch(/drop constraint if exists profiles_trip_reason_chk/);
  });
  it("MSJ-488 checks allow exactly the planner's values or null", () => {
    const list = (col: string) => sql.match(new RegExp(`${col} is null or ${col} in \\(([^)]*)\\)`))?.[1].split(',').map((v) => v.trim().replace(/'/g, ''));
    expect(list('travel_party')).toEqual([...TRAVEL_PARTIES]);
    expect(list('trip_reason')).toEqual([...TRIP_REASONS]);
  });
  it('MSJ-488 session reads both columns', () => {
    const src = fs.readFileSync('services/session.ts', 'utf8');
    expect(src).toMatch(/PROFILE_COLUMNS =[^;]*travel_party,trip_reason/);
  });
});
