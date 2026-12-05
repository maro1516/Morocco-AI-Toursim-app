# Read-only MCP connector (MSJ-227)

Lets a signed-in person ask Claude, ChatGPT or another MCP client about their own data: work trips, expense claims,
claims waiting for their approval, their travel policy, saved plans. Read-only. Write tools (submit, approve) come later,
after a security review.

## Pieces
- Edge Function `supabase/functions/mcp` (protocol in `server.ts`, tested by `test/mcpServer.test.ts`).
  Uses the caller's access token with the publishable key: the app's RLS applies; no service key in the function.
- `public.log_mcp_call()` (migration 047): every tool call is logged (90 days) and limited to 30 a minute / 500 a day.
- OAuth 2.1 through Supabase Auth; consent screen at `https://moroccoaitour.com/oauth/consent` (`OAuthConsent`).
- Company tools › Connect an AI assistant: the address, the steps and what it can read.

## Switch it on (owner, once — Jira MSJ-95, label `human`)
1. Supabase › Authentication › OAuth Server: enable (beta, free during the beta per Supabase docs on 2026-12-05).
   Authorization Path: `/oauth/consent`. Site URL must be `https://moroccoaitour.com`.
2. Allow dynamic client registration (MCP clients register themselves) **or** register Claude by hand with redirect URI
   `https://claude.ai/api/mcp/auth_callback`. Review registered clients monthly.
3. Recommended: switch JWT signing to asymmetric keys (Authentication › Signing keys) so clients can verify tokens.
4. Deploy: `supabase functions deploy mcp --no-verify-jwt` (the function checks the token itself and returns the
   `WWW-Authenticate` discovery header that MCP clients need).
5. Test with Claude: Settings › Connectors › Add custom connector › `https://bdketbmewlhnjbdzlkhb.supabase.co/functions/v1/mcp`.
   Sign in, approve, ask "what claims are pending?". Check `select * from public.mcp_calls order by created_at desc limit 5;`.

## Safety notes
- `my_expenses` returns only the caller's own claims, even for finance (their wider view stays in `pending_approvals`).
- No tool takes free text that reaches SQL; arguments are checked against enums and capped.
- A 2FA-enforced admin or finance session (MSJ-226) only gets admin/finance data when its token is `aal2`.
