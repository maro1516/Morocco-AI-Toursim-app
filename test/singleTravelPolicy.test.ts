import { describe, it, expect, vi, beforeEach } from 'vitest';

// MSJ-367: the company policy is the company's default policy group, never travel_policies.
const calls: { table: string; ops: [string, unknown[]][] }[] = [];
function builder(table: string) {
  const entry = { table, ops: [] as [string, unknown[]][] };
  calls.push(entry);
  const row = { id: 'g1', company_id: 'c1', max_hotel_price_per_night: 800, max_flight_price: 3000, allowed_categories: [] };
  const b: Record<string, unknown> = {};
  for (const op of ['select', 'eq', 'order', 'limit', 'insert', 'update']) {
    b[op] = (...args: unknown[]) => { entry.ops.push([op, args]); return b; };
  }
  b.maybeSingle = async () => ({ data: row, error: null });
  b.single = async () => ({ data: row, error: null });
  return b;
}
vi.mock('../services/demo', () => ({ isDemo: () => false, DemoWriteBlocked: class extends Error {} }));
vi.mock('../services/supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: { from: (t: string) => builder(t) },
  unwrap: (res: { data: unknown; error: unknown }) => { if (res.error) throw res.error; return res.data; },
}));

import { dataService } from '../services/dataService';

describe('company travel policy (MSJ-367)', () => {
  beforeEach(() => { calls.length = 0; });

  it('reads the default policy group', async () => {
    const p = await dataService.getTravelPolicy('c1');
    expect(p?.maxHotelPricePerNight).toBe(800);
    expect(calls.map((c) => c.table)).toEqual(['policy_groups']);
    expect(calls[0].ops).toContainEqual(['eq', ['is_default', true]]);
  });

  it('saves a new company policy as the default group', async () => {
    await dataService.saveTravelPolicy({ companyId: 'c1', maxHotelPricePerNight: 800, maxFlightPrice: 3000, allowedCategories: [] });
    expect(calls.map((c) => c.table)).toEqual(['policy_groups']);
    const insert = calls[0].ops.find(([op]) => op === 'insert');
    expect(insert?.[1][0]).toMatchObject({ company_id: 'c1', is_default: true, name: 'Company policy' });
  });
});
