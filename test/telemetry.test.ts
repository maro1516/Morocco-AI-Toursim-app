import { describe, it, expect, vi, beforeEach } from 'vitest';

const insert = vi.fn(() => Promise.resolve({ error: null }));
const from = vi.fn((_table: string) => ({ insert }));
vi.mock('../services/supabaseClient', () => ({ supabase: { from: (t: string) => from(t) } }));

const load = async () => {
  vi.resetModules();
  return import('../services/telemetry');
};

describe('telemetry', () => {
  beforeEach(() => { localStorage.clear(); insert.mockClear(); from.mockClear(); });

  it('sends nothing before the visitor decides, and nothing after "Essential only"', async () => {
    const t = await load();
    t.track('page_view');
    t.setConsent('denied');
    t.track('chat_question');
    expect(from).not.toHaveBeenCalledWith('analytics_events');
  });

  it('sends events after consent, with a session id and path', async () => {
    const t = await load();
    t.setConsent('granted'); // also records the current page
    t.track('itinerary_generated', { days: 5 }, '/planner');
    expect(from).toHaveBeenCalledWith('analytics_events');
    expect(insert).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'itinerary_generated', props: { days: 5 }, path: '/planner', session_id: expect.stringMatching(/^[0-9a-f-]{36}$/) }));
  });

  it('remembers the choice across reloads and can be reset', async () => {
    let t = await load();
    t.setConsent('granted');
    t = await load();
    expect(t.getConsent()).toBe('granted');
    t.resetConsent();
    expect(t.getConsent()).toBeNull();
  });

  it('deduplicates error reports and caps them per page', async () => {
    const t = await load();
    t.reportError(new Error('boom'));
    t.reportError(new Error('boom'));
    for (let i = 0; i < 10; i++) t.reportError(new Error(`e${i}`));
    const errorInserts = from.mock.calls.filter(([table]) => table === 'client_errors').length;
    expect(errorInserts).toBe(5);
  });
});
