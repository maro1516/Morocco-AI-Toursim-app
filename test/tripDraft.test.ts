import { describe, it, expect } from 'vitest';
import { buildExploreUrl, dayToDate, readTripDraft, setTripStartDate } from '../services/tripDraft';

describe('buildExploreUrl', () => {
  it('links to the stays tab with the city', () => {
    expect(buildExploreUrl('Marrakech')).toBe('/?explore=riads&city=Marrakech');
  });
  it('adds the day when given', () => {
    expect(buildExploreUrl('Fes', 2)).toBe('/?explore=riads&city=Fes&day=2');
  });
});

describe('dayToDate', () => {
  it('returns undefined without a start date', () => {
    expect(dayToDate(undefined, 1)).toBeUndefined();
  });
  it('counts day 1 as the start date and rolls over months', () => {
    expect(dayToDate('2027-01-31', 1)).toBe('2027-01-31');
    expect(dayToDate('2027-01-31', 3)).toBe('2027-02-02');
  });
  it('rejects a malformed start date', () => {
    expect(dayToDate('31/01/2027', 1)).toBeUndefined();
  });
});

describe('start date', () => {
  it('persists the start date in the draft', () => {
    const store: Record<string, string> = {};
    (globalThis as any).window = { localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } } };
    setTripStartDate('2027-03-10');
    expect(readTripDraft().startDate).toBe('2027-03-10');
    delete (globalThis as any).window;
  });
});
