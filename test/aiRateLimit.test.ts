// MSJ-266: guest limits cannot be bypassed with a forged X-Forwarded-For, and they fail closed.
import { describe, it, expect } from 'vitest';
import { clientIp, decide, LIMIT_PER_HOUR } from '../supabase/functions/ai/ratelimit.ts';

const h = (xff?: string) => new Headers(xff === undefined ? {} : { 'x-forwarded-for': xff });
const ok = (count: number) => ({ count, error: null });

describe('clientIp', () => {
  it('ignores the client-sent left-most hop and uses the platform-added one', () => {
    expect(clientIp(h('6.6.6.6, 203.0.113.9'))).toBe('203.0.113.9');
    expect(clientIp(h('1.1.1.1, 2.2.2.2, 203.0.113.9'))).toBe('203.0.113.9');
  });
  it('a forged header cannot change the key when the platform hop is the same', () => {
    expect(clientIp(h('9.9.9.9, 203.0.113.9'))).toBe(clientIp(h('8.8.8.8, 203.0.113.9')));
  });
  it('handles a single hop, spaces and a missing header', () => {
    expect(clientIp(h(' 203.0.113.9 '))).toBe('203.0.113.9');
    expect(clientIp(h())).toBe('unknown');
    expect(clientIp(h(' , '))).toBe('unknown');
  });
});

describe('decide', () => {
  it('allows under the limits', () => {
    expect(decide(true, ok(0))).toEqual({ ok: true });
    expect(decide(false, ok(0), ok(0))).toEqual({ ok: true });
  });
  it('refuses at each limit with 429', () => {
    expect(decide(true, ok(LIMIT_PER_HOUR.user))).toMatchObject({ ok: false, status: 429 });
    expect(decide(false, ok(LIMIT_PER_HOUR.guest), ok(0))).toMatchObject({ ok: false, status: 429 });
    expect(decide(false, ok(0), ok(LIMIT_PER_HOUR.allGuests))).toMatchObject({ ok: false, status: 429 });
  });
  it('fails closed (503) when a counter cannot be read', () => {
    const broken = { count: null, error: new Error('db down') };
    expect(decide(true, broken)).toMatchObject({ ok: false, status: 503, error: 'rate_limit_unavailable' });
    expect(decide(false, broken, ok(0))).toMatchObject({ ok: false, status: 503 });
    expect(decide(false, ok(0), broken)).toMatchObject({ ok: false, status: 503 });
    expect(decide(false, ok(0))).toMatchObject({ ok: false, status: 503 });
    expect(decide(false, { count: null, error: null }, ok(0))).toMatchObject({ ok: false, status: 503 });
  });
});
