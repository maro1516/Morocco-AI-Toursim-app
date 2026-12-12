// MSJ-332: leads inbox (admins and support agents) and Admin → support agents, on migration 033.
// Rows come from RLS; every change is an RPC (assign_lead, log_lead_contact, move_lead) except support_agents,
// which the migration lets admins write directly. Nothing is invented: no leads means an empty state.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { axeViolations } from './axeHelper';
import type { User } from '../types';

const db = vi.hoisted(() => ({
  tables: {} as Record<string, unknown[]>,
  errors: {} as Record<string, { message: string; code?: string } | undefined>,
  rpc: {} as Record<string, unknown>,
  rpcError: {} as Record<string, { message: string; code?: string } | undefined>,
  writes: [] as { table: string; op: string; payload?: unknown; eq?: [string, unknown] }[],
}));

vi.mock('../services/supabaseClient', async () => {
  const { vi: v } = await import('vitest');
  const builder = (table: string) => {
    const b: any = {};
    let write: { table: string; op: string; payload?: unknown; eq?: [string, unknown] } | null = null;
    for (const m of ['select', 'order', 'limit']) b[m] = () => b;
    b.eq = (col: string, val: unknown) => { if (write) write.eq = [col, val]; return b; };
    b.upsert = (payload: unknown) => { write = { table, op: 'upsert', payload }; db.writes.push(write); return b; };
    b.delete = () => { write = { table, op: 'delete' }; db.writes.push(write); return b; };
    b.maybeSingle = () => Promise.resolve({ data: null, error: null });
    b.then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
      Promise.resolve(write ? { data: null, error: null } : { data: db.tables[table] ?? [], error: db.errors[table] ?? null }).then(res, rej);
    return b;
  };
  const supabase = {
    from: v.fn((t: string) => builder(t)),
    rpc: v.fn((fn: string) => Promise.resolve(db.rpcError[fn] ? { data: null, error: db.rpcError[fn] } : { data: db.rpc[fn] ?? null, error: null })),
    channel: v.fn(() => ({ on: () => ({}), subscribe: () => ({}) })),
    auth: { getSession: v.fn(() => Promise.resolve({ data: { session: null } })), onAuthStateChange: v.fn(() => ({ data: { subscription: { unsubscribe: v.fn() } } })) },
  };
  return { supabase, isSupabaseConfigured: true, unwrap: (r: any) => r.data };
});

vi.mock('../services/dataService', () => ({
  dataService: {
    listUsers: vi.fn(async () => [
      { id: 'admin1', name: 'Founder', email: 'f@x.ma', role: 'admin' },
      { id: 'u1', name: 'Yasmine Guide', email: 'y@x.ma', role: 'user' },
      { id: 'u2', name: 'Karim', email: 'k@x.ma', role: 'user' },
    ]),
  },
}));

import { supabase } from '../services/supabaseClient';
import { LeadsInbox } from '../components/LeadsInbox';
import { AdminSupportAgents } from '../components/AdminSupportAgents';
import { SUPPORT_DICTS } from '../services/i18nSupport';
import { fillTemplate, templatesFor, nextMoves } from '../services/leads';
import { isSupportStaff } from '../services/iam';
import { setLang } from '../services/i18n';

const rpc = vi.mocked(supabase.rpc);
const future = new Date(Date.now() + 20 * 3600_000).toISOString();
const past = new Date(Date.now() - 4 * 3600_000).toISOString();

const row = (over: Record<string, unknown> = {}) => ({
  id: 'l1aaaaaa-0000-0000-0000-000000000001', sender: 'tourist', channel: 'form', team: 'guide', state: 'new', owner_id: null,
  name: 'Lena', email: 'lena@example.com', phone: null, message: 'Two days in Chefchaouen in April?', locale: 'en',
  sla_due_at: future, first_response_at: null, lost_reason: null, created_at: past, ...over,
});

const agent: User = { id: 'u1', email: 'y@x.ma', name: 'Yasmine Guide', role: 'user', permissions: [], supportTeam: 'guide' };
const admin: User = { id: 'admin1', email: 'f@x.ma', name: 'Founder', role: 'admin', permissions: ['leads.read_all', 'support.manage'] };

const rpcCalls = (fn: string) => rpc.mock.calls.filter(([name]) => name === fn);

beforeEach(() => {
  setLang('en');
  db.tables = { leads: [], lead_contacts: [], support_agents: [] };
  db.errors = {};
  db.rpc = { lead_sla_breaches: [] };
  db.rpcError = {};
  db.writes = [];
  rpc.mockClear();
});

describe('LeadsInbox (MSJ-332)', () => {
  it('shows an empty state when there are no leads, never sample ones', async () => {
    render(<LeadsInbox user={agent} />);
    expect(await screen.findByText(/No leads yet/)).toBeDefined();
    expect(rpcCalls('lead_sla_breaches')).toHaveLength(1);
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('says the inbox is not switched on when migration 033 is missing', async () => {
    db.errors.leads = { message: 'relation "public.leads" does not exist', code: '42P01' };
    render(<LeadsInbox user={agent} />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/not switched on/);
  });

  it('lists leads with their SLA due time and an overdue badge from lead_sla_breaches()', async () => {
    db.tables.leads = [row(), row({ id: 'l2bbbbbb-0000-0000-0000-000000000002', name: 'Omar', sla_due_at: past, team: 'guide' })];
    db.rpc.lead_sla_breaches = [{ lead_id: 'l2bbbbbb-0000-0000-0000-000000000002', hours_late: '3.5' }];
    render(<LeadsInbox user={agent} />);
    const list = await screen.findByRole('list');
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).queryByText(/Overdue/)).toBeNull();
    expect(within(items[0]).getByText(/Reply by/)).toBeDefined();
    expect(within(items[1]).getByText('Overdue by 3.5 h')).toBeDefined();
  });

  it('filters by team and state', async () => {
    db.tables.leads = [row(), row({ id: 'l3', name: 'Agency X', sender: 'b2b', team: 'commercial' }), row({ id: 'l4', name: 'Closed one', state: 'lost', lost_reason: 'spam', owner_id: null })];
    render(<LeadsInbox user={admin} />);
    const list = await screen.findByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(2); // open only by default
    fireEvent.change(screen.getByLabelText('Team'), { target: { value: 'commercial' } });
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(1);
    fireEvent.change(screen.getByLabelText('Team'), { target: { value: 'all' } });
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'lost' } });
    expect(within(screen.getByRole('list')).getByText('Closed one')).toBeDefined();
    fireEvent.change(screen.getByLabelText('State'), { target: { value: 'booked' } });
    expect(screen.getByText(/No lead matches these filters/)).toBeDefined();
  });

  it('an agent claims a new lead of their team with assign_lead', async () => {
    db.tables.leads = [row()];
    render(<LeadsInbox user={agent} />);
    fireEvent.click(await screen.findByRole('button', { name: /Lena/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Claim this lead' }));
    await screen.findByText('Lead assigned.');
    expect(rpcCalls('assign_lead')).toEqual([['assign_lead', { p_lead: 'l1aaaaaa-0000-0000-0000-000000000001', p_owner: 'u1', p_team: null }]]);
  });

  it('an admin assigns a lead to an agent of its team', async () => {
    db.tables.leads = [row()];
    db.tables.support_agents = [{ user_id: 'u1', team: 'guide', active: true, added_at: past }, { user_id: 'u2', team: 'commercial', active: true, added_at: past }];
    render(<LeadsInbox user={admin} />);
    fireEvent.click(await screen.findByRole('button', { name: /Lena/ }));
    const pick = await screen.findByLabelText('Assign to');
    await waitFor(() => expect(within(pick).getByRole('option', { name: 'Yasmine Guide' })).toBeDefined());
    expect(within(pick).queryByRole('option', { name: 'Karim' })).toBeNull(); // commercial agent, not for a guide lead
    fireEvent.change(pick, { target: { value: 'u1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
    await screen.findByText('Lead assigned.');
    expect(rpcCalls('assign_lead')[0][1]).toEqual({ p_lead: 'l1aaaaaa-0000-0000-0000-000000000001', p_owner: 'u1', p_team: null });
  });

  it('the owner logs a reply with a template through log_lead_contact', async () => {
    db.tables.leads = [row({ state: 'assigned', owner_id: 'u1' })];
    db.rpc.log_lead_contact = 'contacted';
    render(<LeadsInbox user={agent} />);
    fireEvent.click(await screen.findByRole('button', { name: /Lena/ }));
    fireEvent.change(await screen.findByLabelText('Template'), { target: { value: 'guide.first_reply' } });
    const summary = screen.getByLabelText('Summary') as HTMLTextAreaElement;
    expect(summary.value).toMatch(/^Your Morocco trip \(l1aaaaaa\)/);
    expect(summary.value).toContain('Hello Lena');
    expect(summary.value).toContain("I'm Yasmine, your guide contact");
    fireEvent.click(screen.getByRole('button', { name: 'Add to the log' }));
    await screen.findByText('Contact logged.');
    const [[, args]] = rpcCalls('log_lead_contact') as [string, Record<string, unknown>][];
    expect(args).toMatchObject({ p_lead: 'l1aaaaaa-0000-0000-0000-000000000001', p_kind: 'outbound', p_channel: 'email', p_template: 'guide.first_reply' });
    expect(String(args.p_summary)).toContain('Hello Lena');
  });

  it('moves a contacted lead to Qualified, and to Lost only with a reason (move_lead)', async () => {
    db.tables.leads = [row({ state: 'contacted', owner_id: 'u1', first_response_at: past })];
    render(<LeadsInbox user={agent} />);
    fireEvent.click(await screen.findByRole('button', { name: /Lena/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Mark lost' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Give a reason/);
    expect(rpcCalls('move_lead')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Mark qualified' }));
    await screen.findByText('Lead moved to Qualified.');
    expect(rpcCalls('move_lead')[0][1]).toEqual({ p_lead: 'l1aaaaaa-0000-0000-0000-000000000001', p_state: 'qualified', p_lost_reason: null, p_booking: null });

    fireEvent.change(screen.getByLabelText('Why is it lost?'), { target: { value: 'Went with another agency' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mark lost' }));
    await waitFor(() => expect(rpcCalls('move_lead')).toHaveLength(2));
    expect(rpcCalls('move_lead')[1][1]).toMatchObject({ p_state: 'lost', p_lost_reason: 'Went with another agency' });
  });

  it('shows the database refusal instead of pretending the action worked', async () => {
    db.tables.leads = [row()];
    db.rpcError.assign_lead = { message: 'You cannot assign this lead', code: '42501' };
    render(<LeadsInbox user={agent} />);
    fireEvent.click(await screen.findByRole('button', { name: /Lena/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Claim this lead' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/You cannot assign this lead/);
    expect(screen.queryByText('Lead assigned.')).toBeNull();
  });

  it('shows the contact log, and no actions to someone who is not the owner', async () => {
    db.tables.leads = [row({ state: 'assigned', owner_id: 'someone-else' })];
    db.tables.lead_contacts = [
      { id: 1, kind: 'inbound', channel: 'form', summary: 'Contact form received', template_key: null, by_user: null, created_at: past },
      { id: 2, kind: 'state', channel: null, summary: 'new → assigned (team guide)', template_key: null, by_user: null, created_at: past },
    ];
    render(<LeadsInbox user={agent} />);
    fireEvent.click(await screen.findByRole('button', { name: /Lena/ }));
    expect(await screen.findByText('Contact form received')).toBeDefined();
    expect(screen.getByText('new → assigned (team guide)')).toBeDefined();
    expect(screen.getByText(/Only the owner of this lead/)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Add to the log' })).toBeNull();
    expect(screen.getByText('Another team member')).toBeDefined();
  });

  it('has labelled controls and named buttons (axe)', async () => {
    db.tables.leads = [row({ state: 'assigned', owner_id: 'u1' })];
    db.rpc.lead_sla_breaches = [{ lead_id: 'l1aaaaaa-0000-0000-0000-000000000001', hours_late: 1 }];
    const { container } = render(<LeadsInbox user={agent} />);
    fireEvent.click(await screen.findByRole('button', { name: /Lena/ }));
    await screen.findByLabelText('Summary');
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('Admin → support agents (MSJ-332)', () => {
  it('lists agents with names, adds one (upsert) and removes one (delete)', async () => {
    db.tables.support_agents = [{ user_id: 'u1', team: 'guide', active: true, added_at: past }];
    const { container } = render(<AdminSupportAgents />);
    expect(await screen.findByText('Yasmine Guide (y@x.ma)', { selector: 'p' })).toBeDefined();
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.change(screen.getByLabelText('Person'), { target: { value: 'u2' } });
    fireEvent.change(screen.getByLabelText('Team'), { target: { value: 'commercial' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add agent' }));
    await screen.findByText('Agent added.');
    expect(db.writes).toContainEqual({ table: 'support_agents', op: 'upsert', payload: { user_id: 'u2', team: 'commercial', active: true } });

    fireEvent.click(screen.getByRole('button', { name: 'Remove Yasmine Guide (y@x.ma)' }));
    await screen.findByText('Agent removed.');
    expect(db.writes).toContainEqual({ table: 'support_agents', op: 'delete', eq: ['user_id', 'u1'] });
  });

  it('shows an empty state with no agents', async () => {
    render(<AdminSupportAgents />);
    expect(await screen.findByText('No support agents yet.')).toBeDefined();
  });
});

describe('leads helpers and access (MSJ-332)', () => {
  it('opens the inbox for admins and active agents only', async () => {
    expect(isSupportStaff(admin)).toBe(true);
    expect(isSupportStaff(agent)).toBe(true);
    expect(isSupportStaff({ permissions: [] })).toBe(false);
    expect(isSupportStaff(null)).toBe(false);
    const { canOpen, secondaryNav } = await import('../services/navigation');
    expect(canOpen('leads', 'user', true, 'user', [], true)).toBe(true);
    expect(canOpen('leads', 'user', true, 'user', [], false)).toBe(false);
    expect(canOpen('leads', 'user', false, undefined, [], true)).toBe(false);
    const ids = (staff: boolean) => secondaryNav('user', true, 'user', [], staff).flatMap((g) => g.items.map((i) => i.id));
    expect(ids(true)).toContain('leads');
    expect(ids(false)).not.toContain('leads');
  });

  it('offers the templates of the lead team and fills them in French or English', () => {
    expect(templatesFor('guide')).toEqual(expect.arrayContaining(['guide.first_reply', 'guide.lost']));
    expect(templatesFor('guide').every((k) => k.startsWith('guide.'))).toBe(true);
    expect(fillTemplate('guide.first_reply', 'fr', { name: 'Lena', agent: 'Yasmine', ref: 'abcd1234' })?.subject).toBe('Votre voyage au Maroc (abcd1234)');
    expect(fillTemplate('guide.first_reply', 'ar', { name: 'Lena', agent: 'Yasmine', ref: 'abcd1234' })?.subject).toBe('Your Morocco trip (abcd1234)');
    expect(fillTemplate('nope.none', 'en', { ref: 'x' })).toBeNull();
  });

  it('draws only the moves the state machine allows', () => {
    expect(nextMoves('contacted')).toEqual(['qualified', 'lost']);
    expect(nextMoves('qualified')).toEqual(['booked', 'lost']);
    expect(nextMoves('booked')).toEqual([]);
    expect(nextMoves('lost')).toEqual([]);
  });

  it('every string exists in FR, AR and ES with the same placeholders; Arabic has no Latin letters', () => {
    const en = SUPPORT_DICTS.en as Record<string, string>;
    const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
    for (const l of ['fr', 'ar', 'es'] as const) {
      const d = SUPPORT_DICTS[l] as Record<string, string>;
      expect(Object.keys(en).filter((k) => !d[k]?.trim()), l).toEqual([]);
      expect(Object.keys(en).filter((k) => holes(en[k]) !== holes(d[k])), l).toEqual([]);
    }
    const ar = SUPPORT_DICTS.ar as Record<string, string>;
    expect(Object.keys(ar).filter((k) => /[A-Za-z]/.test(ar[k].replace(/\{\w+\}/g, '')))).toEqual([]);
  });
});
