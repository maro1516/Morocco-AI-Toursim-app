// MSJ-492: offline cache and destination lookups. A release keeps the map tiles and the
// unchanged hashed chunks already on the device; caches stay bounded; findCity answers the same.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { FakeCacheStorage, loadWorker, type Network } from './swHarness';

const vendor = ['/assets/react-A.js', '/assets/supabase-B.js', '/assets/maps-C.js', '/assets/charts-D.js'];

async function release(storage: FakeCacheStorage, net: Network, version: string, app: string[]) {
  net.manifest = [...vendor, ...app];
  net.fetched.length = 0;
  const sw = loadWorker(storage, net, { version });
  await sw.lifecycle('install');
  await sw.lifecycle('activate');
  return sw;
}

describe('service worker across releases', () => {
  it('downloads only new or changed chunks on a new release', async () => {
    const storage = new FakeCacheStorage();
    const net: Network = { fetched: [], manifest: [] };
    await release(storage, net, 'b-1', ['/assets/index-1.js']);
    expect(net.fetched.filter((u) => u.startsWith('/assets/'))).toHaveLength(5);

    await release(storage, net, 'b-2', ['/assets/index-2.js']);
    // Only the new app chunk; the four vendor chunks are copied from the previous release.
    expect(net.fetched.filter((u) => u.startsWith('/assets/'))).toEqual(['/assets/index-2.js']);
    const shell = await storage.open('shell-b-2');
    for (const f of [...vendor, '/assets/index-2.js']) expect(await shell.match(f)).toBeDefined();
    expect(await storage.keys()).not.toContain('shell-b-1');
  });

  it('keeps downloaded map tiles when a new release activates', async () => {
    const storage = new FakeCacheStorage();
    const net: Network = { fetched: [], manifest: [] };
    const sw = await release(storage, net, 'b-1', []);
    const tile = 'https://a.basemaps.cartocdn.com/light_all/6/31/25.png';
    const first = await sw.request(tile);
    await first.settled();

    const next = await release(storage, net, 'b-2', []);
    net.fetched.length = 0;
    await next.request(tile);
    expect(net.fetched).toEqual([]); // served from the tile cache, no download
  });

  it('trims the tile cache once per burst and keeps it bounded', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const storage = new FakeCacheStorage();
    const net: Network = { fetched: [], manifest: [] };
    const sw = await release(storage, net, 'b-1', []);
    const tiles = await storage.open('tiles-v1');
    const keys = vi.spyOn(tiles, 'keys');
    const loads = await Promise.all(Array.from({ length: 620 }, (_, i) => sw.request(`https://b.basemaps.cartocdn.com/light_all/9/${i}/1.png`)));
    await vi.advanceTimersByTimeAsync(1500);
    await Promise.all(loads.map((l) => l.settled()));
    expect(keys).toHaveBeenCalledTimes(1);
    expect(tiles.store.size).toBe(600);
    vi.useRealTimers();
  });

  it('keeps at most 40 visited pages besides the shell', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const storage = new FakeCacheStorage();
    const net: Network = { fetched: [], manifest: ['/assets/index-1.js'] };
    const sw = loadWorker(storage, net, { version: 'b-1' });
    await sw.lifecycle('install');
    const visits = [];
    for (let i = 0; i < 60; i++) visits.push(await sw.request(`/destinations/city-${i}`, 'navigate'));
    await vi.advanceTimersByTimeAsync(1500);
    await Promise.all(visits.map((v) => v.settled()));
    const shell = await storage.open('shell-b-1');
    const paths = [...shell.store.keys()].map((k) => new URL(k).pathname);
    expect(paths.filter((p) => p.startsWith('/destinations/'))).toHaveLength(40);
    expect(paths).toContain('/destinations/city-59'); // newest kept
    expect(paths).not.toContain('/destinations/city-0');
    for (const p of ['/', '/sahara', '/assets/index-1.js', '/icon-192.png']) expect(paths).toContain(p);
    vi.useRealTimers();
  });
});

describe('cityService', () => {
  beforeEach(() => { vi.resetModules(); });
  afterEach(() => { vi.doUnmock('../services/supabaseClient'); });

  it('findCity matches ids, accents and partial names as before', async () => {
    const { findCity } = await import('../services/cityService');
    expect(findCity('Fes')?.name).toMatch(/F[eè]s/);
    expect(findCity('FÈS')?.name).toMatch(/F[eè]s/);
    expect(findCity('marrakech')?.name).toBe('Marrakech');
    const m = findCity('Marrakech')!;
    expect(findCity(m.id)).toBe(m);
    expect(findCity('a day trip from Marrakech')?.name).toBe('Marrakech');
    expect(findCity('Marra')?.name).toBe('Marrakech');
    expect(findCity('')).toBeUndefined();
    expect(findCity('Atlantis')).toBeUndefined();
  });

  it('groups places by city and tries again after a failed load', async () => {
    let calls = 0;
    const rows: Record<string, unknown[]> = {
      cities: [{ id: 'aaa', name: 'Alpha', region: 'R', lat: 30, lng: -8, tags: [], highlights: [] }],
      places: [
        { id: 'p1', city_id: 'aaa', name: 'One', price: '0', category: 'Landmark' },
        { id: 'p2', city_id: 'aaa', name: 'Two', price: '5', category: 'Activity' },
      ],
    };
    vi.doMock('../services/supabaseClient', () => ({
      supabase: {
        from: (table: string) => ({
          select: () => ({
            order: () => {
              calls += 1;
              return calls <= 2 ? Promise.reject(new Error('offline')) : Promise.resolve({ data: rows[table], error: null });
            },
          }),
        }),
      },
    }));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const svc = await import('../services/cityService');
    await svc.loadCities();
    expect(svc.getCities().length).toBeGreaterThan(1); // bundled copy kept
    await svc.loadCities(); // not stuck on the failed request
    expect(svc.getCities().map((c) => c.name)).toEqual(['Alpha']);
    expect(svc.getCities()[0].places.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(svc.findCity('alpha')?.id).toBe('aaa'); // name index follows the new list
    warn.mockRestore();
  });
});
