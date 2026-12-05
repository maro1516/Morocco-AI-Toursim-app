import { describe, it, expect, vi, afterEach } from 'vitest';
import { perDiemDays, rateFor, perDiemAmount, mileageAmount, routeKm, type PerDiemRate } from '../services/perDiem';

const rates: PerDiemRate[] = [
  { id: 'm', country: 'Morocco', city: null, dailyRate: 300, currency: 'MAD', source: 'Policy §4' },
  { id: 'c', country: 'Morocco', city: 'Casablanca', dailyRate: 450, currency: 'MAD', source: 'Policy §4' },
];

describe('per diem (MSJ-221)', () => {
  it('counts both the first and the last day', () => {
    expect(perDiemDays('2026-11-10', '2026-11-10')).toBe(1);
    expect(perDiemDays('2026-11-10', '2026-11-12')).toBe(3);
    expect(perDiemDays('2026-11-12', '2026-11-10')).toBe(0);
    expect(perDiemDays('2026-03-28', '2026-03-30')).toBe(3); // across a clock change
  });
  it('uses the city rate first, then the country, and never guesses', () => {
    expect(rateFor(rates, 'morocco', ' casablanca ')?.id).toBe('c');
    expect(rateFor(rates, 'Morocco', 'Fes')?.id).toBe('m');
    expect(rateFor(rates, 'Spain', 'Madrid')).toBeNull();
  });
  it('days × rate, like the database (3 × 450 = 1350)', () => {
    expect(perDiemAmount(rates[1], '2026-11-10', '2026-11-12')).toBe(1350);
  });
});

describe('mileage (MSJ-221)', () => {
  it('rounds the distance to 0.1 km, then multiplies (87.36 km × 2.5 = 218.50)', () => {
    expect(mileageAmount(87.36, 2.5)).toBe(218.5);
    expect(mileageAmount(10, 2.345)).toBe(23.45);
  });
});

describe('routeKm (MSJ-221)', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('returns null without a self-hosted router, so the person types the distance', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    expect(await routeKm([34.02, -6.84], [33.57, -7.59], '')).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
  it('asks the configured OSRM-compatible router (lng,lat order) and converts metres to km', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ routes: [{ distance: 87_360 }] })));
    vi.stubGlobal('fetch', f);
    expect(await routeKm([34.02, -6.84], [33.57, -7.59], 'https://osrm.example.ma/')).toBe(87.4);
    expect(f).toHaveBeenCalledWith('https://osrm.example.ma/route/v1/driving/-6.84,34.02;-7.59,33.57?overview=false');
  });
});
