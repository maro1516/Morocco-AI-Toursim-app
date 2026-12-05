import { describe, it, expect, vi } from 'vitest';
import { handle, TOOLS, protectedResourceMetadata, wwwAuthenticate, type Data } from '../supabase/functions/mcp/server';

const data = (over: Partial<Data> = {}): Data => ({
  myTrips: vi.fn(async () => [{ city: 'Casablanca' }]),
  myExpenses: vi.fn(async () => [{ merchant: 'Cafe A', amount: 90 }]),
  pendingApprovals: vi.fn(async () => []),
  policyRules: vi.fn(async () => ({ company_policy: null })),
  savedPlans: vi.fn(async () => []),
  log: vi.fn(async () => undefined),
  ...over,
});
const rpc = (method: string, params?: Record<string, unknown>, id: unknown = 1) => ({ jsonrpc: '2.0', id, method, params });

describe('MCP server (MSJ-227)', () => {
  it('initialises with a supported protocol version and announces tools only', async () => {
    const r = await handle(rpc('initialize', { protocolVersion: '2025-03-26' }), data()) as any;
    expect(r.result.protocolVersion).toBe('2025-03-26');
    expect(r.result.capabilities).toEqual({ tools: { listChanged: false } });
    const r2 = await handle(rpc('initialize', { protocolVersion: '1999-01-01' }), data()) as any;
    expect(r2.result.protocolVersion).toBe('2025-06-18');
  });
  it('lists only read-only tools', async () => {
    const r = await handle(rpc('tools/list'), data()) as any;
    expect(r.result.tools.map((t: any) => t.name)).toEqual(['my_trips', 'my_expenses', 'pending_approvals', 'policy_rules', 'saved_plans']);
    expect(r.result.tools.every((t: any) => t.annotations.readOnlyHint && !t.annotations.destructiveHint)).toBe(true);
    expect(TOOLS.some((t) => /submit|approve|create|delete|update/.test(t.name))).toBe(false);
  });
  it('logs every call (rate limit + audit) before reading, and returns text + structured content', async () => {
    const d = data();
    const r = await handle(rpc('tools/call', { name: 'my_expenses', arguments: { status: 'pending', limit: 500 } }), d) as any;
    expect(d.log).toHaveBeenCalledWith('my_expenses');
    expect(d.myExpenses).toHaveBeenCalledWith('pending', 100); // limit capped
    expect(r.result.isError).toBe(false);
    expect(JSON.parse(r.result.content[0].text)).toEqual([{ merchant: 'Cafe A', amount: 90 }]);
  });
  it('ignores a bad status argument instead of passing it to the database', async () => {
    const d = data();
    await handle(rpc('tools/call', { name: 'my_expenses', arguments: { status: "pending' or 1=1" } }), d);
    expect(d.myExpenses).toHaveBeenCalledWith(undefined, 25);
  });
  it('a rate-limited call is a tool error with a plain message, and nothing is read', async () => {
    const d = data({ log: vi.fn(async () => { throw new Error('rate_limited: too many requests'); }) });
    const r = await handle(rpc('tools/call', { name: 'my_trips' }), d) as any;
    expect(r.result.isError).toBe(true);
    expect(r.result.content[0].text).toBe('Too many requests. Try again in a minute.');
    expect(d.myTrips).not.toHaveBeenCalled();
  });
  it('answers protocol errors correctly; notifications get no reply', async () => {
    expect(((await handle(rpc('tools/call', { name: 'drop_everything' }), data())) as any).error.code).toBe(-32602);
    expect(((await handle(rpc('resources/list'), data())) as any).error.code).toBe(-32601);
    expect(((await handle({ hello: 1 }, data())) as any).error.code).toBe(-32600);
    expect(await handle({ jsonrpc: '2.0', method: 'notifications/initialized' }, data())).toBeNull();
    expect(((await handle(rpc('ping'), data())) as any).result).toEqual({});
  });
  it('points MCP clients at Supabase Auth for OAuth', () => {
    expect(protectedResourceMetadata('https://x.supabase.co/functions/v1/mcp', 'https://x.supabase.co/').authorization_servers).toEqual(['https://x.supabase.co/auth/v1']);
    expect(wwwAuthenticate('https://m/.well-known/oauth-protected-resource')).toBe('Bearer resource_metadata="https://m/.well-known/oauth-protected-resource"');
  });
});
