import { describe, it, expect } from 'vitest';
import { buildExploreUrl, dayToDate, readTripDraft, setTripStartDate } from '../services/tripDraft';

describe('buildExploreUrl', () => {
  it('links to the riads of the city on /experiences', () => {
    expect(buildExploreUrl('Marrakech')).toBe('/experiences?category=riads&city=marrakech');
  });
  it('opens every experience of the city for a day', () => {
    expect(buildExploreUrl('Fès', 2)).toBe('/experiences?city=fes&day=2');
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
    window.localStorage.clear();
    setTripStartDate('2027-03-10');
    expect(readTripDraft().startDate).toBe('2027-03-10');
  });
});
