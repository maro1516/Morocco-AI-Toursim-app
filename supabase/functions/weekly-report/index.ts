// MSJ-121: e-mails the last full week's metrics to the founders every Monday (docs/runbooks/weekly-report.md).
// Called by pg_cron with the header `x-cron-secret`. Without RESEND_API_KEY or WEEKLY_REPORT_TO nothing is sent
// and the response says why; the same figures stay visible in the admin dashboard either way.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { lastFullWeeks, weeklyReportText, type WeekRow } from './report.ts';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function sameSecret(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  if (!sameSecret(req.headers.get('x-cron-secret') ?? '', Deno.env.get('CRON_SECRET') ?? '')) return json(401, { error: 'unauthorized' });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data, error } = await db.rpc('weekly_metrics', { p_weeks: 3 });
  if (error) return json(500, { error: error.message });
  const { cur, prev } = lastFullWeeks((data ?? []) as WeekRow[]);
  if (!cur) return json(200, { sent: false, reason: 'no full week yet' });

  const costEnv = Deno.env.get('AI_COST_PER_MILLION_TOKENS');
  const cost = costEnv && Number.isFinite(Number(costEnv)) ? Number(costEnv) : null;
  const report = weeklyReportText(cur, prev, cost);

  const resendKey = Deno.env.get('RESEND_API_KEY');
  const to = (Deno.env.get('WEEKLY_REPORT_TO') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!resendKey) return json(200, { sent: false, reason: 'RESEND_API_KEY not set', week: cur.week_start });
  if (!to.length) return json(200, { sent: false, reason: 'WEEKLY_REPORT_TO not set', week: cur.week_start });

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: Deno.env.get('REPORT_FROM') ?? 'Morocco AI Tour <reports@moroccoaitour.com>',
      to, subject: report.subject, text: report.text,
    }),
  });
  if (!res.ok) return json(502, { sent: false, reason: `resend ${res.status}` });
  return json(200, { sent: true, week: cur.week_start });
});
