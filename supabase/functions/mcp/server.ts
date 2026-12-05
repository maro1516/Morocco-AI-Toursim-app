// MSJ-227: the MCP protocol part of the read-only connector, as pure code (no Deno, no network) so Vitest covers it.
// JSON-RPC 2.0 over HTTP POST (MCP "streamable HTTP", JSON responses). Every tool reads through `Data`, which the
// Edge Function builds with the caller's own token: the same Row Level Security as the app, never a service key.

export const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
export const SERVER_INFO = { name: 'morocco-ai-tour', title: 'Morocco AI Tour (read-only)', version: '1.0.0' };

export interface Data {
  myTrips(): Promise<unknown[]>;
  myExpenses(status?: string, limit?: number): Promise<unknown[]>;
  pendingApprovals(): Promise<unknown[]>;
  policyRules(): Promise<unknown>;
  savedPlans(limit?: number): Promise<unknown[]>;
  /** Rate limit + audit (public.log_mcp_call). Throws 'rate_limited…' when over the limit. */
  log(tool: string): Promise<void>;
}

type Json = Record<string, unknown>;
interface Tool { name: string; title: string; description: string; inputSchema: Json; run: (d: Data, a: Json) => Promise<unknown> }

const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const lim = (v: unknown, max: number, dflt: number) => (typeof v === 'number' && v >= 1 ? Math.min(Math.floor(v), max) : dflt);

export const TOOLS: Tool[] = [
  { name: 'my_trips', title: 'My work trips', description: 'Your declared work trips (city, country, dates) and whether their per diem is claimed.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }, run: (d) => d.myTrips() },
  { name: 'my_expenses', title: 'My expense claims', description: 'Your expense claims with amount, currency, date, merchant, status and policy compliance.',
    inputSchema: { type: 'object', properties: {
      status: { type: 'string', enum: ['pending', 'approved', 'rejected'], description: 'Only claims with this status' },
      limit: { type: 'integer', minimum: 1, maximum: 100, description: 'How many, newest first (default 25)' } }, additionalProperties: false },
    run: (d, a) => d.myExpenses(typeof a.status === 'string' && ['pending', 'approved', 'rejected'].includes(a.status) ? a.status : undefined, lim(a.limit, 100, 25)) },
  { name: 'pending_approvals', title: 'Claims waiting for my approval', description: 'Claims that wait for your decision (managers and finance). Empty for everyone else.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }, run: (d) => d.pendingApprovals() },
  { name: 'policy_rules', title: 'My travel policy', description: 'The travel policy that applies to you: hotel and flight limits, allowed categories, blocked places, approval limit.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }, run: (d) => d.policyRules() },
  { name: 'saved_plans', title: 'My saved trip plans', description: 'Your saved itineraries (title, summary, style, created date).',
    inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 50 } }, additionalProperties: false },
    run: (d, a) => d.savedPlans(lim(a.limit, 50, 10)) },
];

const ok = (id: unknown, result: unknown) => ({ jsonrpc: '2.0', id, result });
const err = (id: unknown, code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

/** One JSON-RPC message → its response, or null for a notification. */
export async function handle(msg: unknown, data: Data): Promise<Json | null> {
  if (!msg || typeof msg !== 'object' || (msg as Json).jsonrpc !== '2.0' || typeof (msg as Json).method !== 'string') {
    return err((msg as Json | null)?.id, -32600, 'Invalid request');
  }
  const { id, method, params } = msg as { id?: unknown; method: string; params?: Json };
  if (id === undefined) return null; // notifications (e.g. notifications/initialized) get no answer

  switch (method) {
    case 'initialize': {
      const asked = typeof params?.protocolVersion === 'string' ? params.protocolVersion : '';
      return ok(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: 'Read-only access to the signed-in person\'s own Morocco AI Tour data. Amounts are as recorded; currencies are never converted.',
      });
    }
    case 'ping': return ok(id, {});
    case 'tools/list':
      return ok(id, { tools: TOOLS.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema, annotations: { title, ...readOnly } })) });
    case 'tools/call': {
      const tool = TOOLS.find((x) => x.name === params?.name);
      if (!tool) return err(id, -32602, `Unknown tool: ${String(params?.name)}`);
      const args = (params?.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Json;
      try {
        await data.log(tool.name);
        const result = await tool.run(data, args);
        return ok(id, { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: { result }, isError: false });
      } catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        return ok(id, { content: [{ type: 'text', text: /rate_limited/.test(m) ? 'Too many requests. Try again in a minute.' : `Could not read your data: ${m}` }], isError: true });
      }
    }
    default: return err(id, -32601, `Method not found: ${method}`);
  }
}

/** RFC 9728 metadata: which authorization server issues tokens for this resource (Supabase Auth OAuth 2.1). */
export function protectedResourceMetadata(resource: string, supabaseUrl: string) {
  return { resource, authorization_servers: [`${supabaseUrl.replace(/\/$/, '')}/auth/v1`], bearer_methods_supported: ['header'], scopes_supported: ['openid', 'email', 'profile'] };
}

/** The 401 header that tells an MCP client where to find the metadata above. */
export const wwwAuthenticate = (metadataUrl: string) => `Bearer resource_metadata="${metadataUrl}"`;
