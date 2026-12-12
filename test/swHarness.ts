// Runs public/service-worker.js against an in-memory CacheStorage and a fake network,
// so cache behaviour (what is downloaded, what survives a release) can be tested (MSJ-492).
import fs from 'node:fs';

const ORIGIN = 'https://moroccoaitour.com';
const abs = (u: string) => new URL(u, ORIGIN).href;

class FakeCache {
  store = new Map<string, Response>();
  async match(req: Request | string) { const hit = this.store.get(abs(typeof req === 'string' ? req : req.url)); return hit?.clone(); }
  async put(req: Request | string, res: Response) { const k = abs(typeof req === 'string' ? req : req.url); this.store.delete(k); this.store.set(k, res); }
  async addAll(urls: string[]) { for (const u of urls) await this.put(u, await (globalThis as any).__swFetch(abs(u))); }
  async keys() { return [...this.store.keys()].map((k) => new Request(k)); }
  async delete(req: Request | string) { return this.store.delete(abs(typeof req === 'string' ? req : req.url)); }
}

export class FakeCacheStorage {
  caches = new Map<string, FakeCache>();
  async open(name: string) { if (!this.caches.has(name)) this.caches.set(name, new FakeCache()); return this.caches.get(name)!; }
  async keys() { return [...this.caches.keys()]; }
  async delete(name: string) { return this.caches.delete(name); }
  async match(req: Request | string) {
    for (const c of this.caches.values()) { const hit = await c.match(req); if (hit) return hit; }
    return undefined;
  }
}

export interface Network { fetched: string[]; manifest: string[] }

/** Loads the worker source (optionally with a given VERSION, as the build does) and returns helpers. */
export function loadWorker(storage: FakeCacheStorage, net: Network, opts: { source?: string; version?: string } = {}) {
  let code = opts.source ?? fs.readFileSync('public/service-worker.js', 'utf8');
  if (opts.version) code = code.replace(/const VERSION = '[^']*';/, `const VERSION = '${opts.version}';`);
  const listeners: Record<string, (e: any) => void> = {};
  const fetchFn = async (input: Request | string) => {
    const url = abs(typeof input === 'string' ? input : input.url);
    net.fetched.push(url.replace(ORIGIN, ''));
    if (url.endsWith('/precache-manifest.json')) return new Response(JSON.stringify(net.manifest));
    return new Response(`body of ${url}`, { status: 200 });
  };
  (globalThis as any).__swFetch = fetchFn;
  const self = {
    location: new URL(ORIGIN),
    addEventListener: (type: string, fn: (e: any) => void) => { listeners[type] = fn; },
    skipWaiting: () => {},
    clients: { claim: async () => {} },
  };
  new Function('self', 'caches', 'fetch', code)(self, storage, fetchFn);

  const lifecycle = async (type: 'install' | 'activate') => {
    const waits: Promise<unknown>[] = [];
    listeners[type]({ waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
  };
  const request = async (url: string, mode = 'no-cors') => {
    const waits: Promise<unknown>[] = [];
    let response: Promise<Response> | undefined;
    // Plain object: Request.mode is read-only, and the worker only reads method, url and mode.
    const req = { method: 'GET', url: abs(url), mode } as unknown as Request;
    listeners.fetch({
      request: req,
      respondWith: (r: Promise<Response>) => { response = r; },
      waitUntil: (p: Promise<unknown>) => waits.push(p),
    });
    const res = await response;
    return { res, settled: () => Promise.all(waits) };
  };
  return { lifecycle, request };
}
