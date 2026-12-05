// MSJ-222: sends the scheduled spend reports. Called once a day by pg_cron (docs/runbooks/spend-reports.md) with the
// header `x-cron-secret`. For each due schedule: that company's claims for the period → CSV → e-mail via Resend.
// Without RESEND_API_KEY nothing is sent and the schedule stays due (the response says so); no silent success.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { buildReportCsv, reportPeriod, reportText, sameSecret, type ReportRow } from './report.ts';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  if (!sameSecret(req.headers.get('x-cron-secret') ?? '', Deno.env.get('CRON_SECRET') ?? '')) return json(401, { error: 'unauthorized' });

  const resendKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('REPORT_FROM') ?? 'Morocco AI Tour <reports@moroccoaitour.com>';
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  const { data: due, error } = await db.schema('private').rpc('due_report_schedules');
  if (error) return json(500, { error: error.message });

  const results: { id: string; sent: boolean; reason?: string }[] = [];
  for (const s of due ?? []) {
    const period = reportPeriod(s.frequency, new Date());
    const { data: company } = await db.from('companies').select('name').eq('id', s.company_id).single();
    const { data: rows, error: e2 } = await db.from('expenses')
      .select('expense_date,merchant,category,amount,currency,status,is_compliant,kind,cost_centre:cost_centres(code)')
      .eq('company_id', s.company_id).gte('expense_date', period.from).lte('expense_date', period.to).order('expense_date');
    if (e2) { results.push({ id: s.id, sent: false, reason: e2.message }); continue; }
    const report: ReportRow[] = (rows ?? []).map((r: Record<string, any>) => ({ ...r, cost_centre_code: r.cost_centre?.code ?? null }));
    if (!resendKey) { results.push({ id: s.id, sent: false, reason: 'RESEND_API_KEY not set' }); continue; }

    const csv = buildReportCsv(report);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from, to: [s.recipient_email],
        subject: `Spend report ${period.from} to ${period.to}`,
        text: reportText(company?.name ?? 'your company', period, report),
        attachments: [{ filename: `spend-${period.from}-${period.to}.csv`, content: btoa(unescape(encodeURIComponent(csv))) }],
      }),
    });
    if (!res.ok) { results.push({ id: s.id, sent: false, reason: `resend ${res.status}` }); continue; }
    await db.from('report_schedules').update({ last_sent_at: new Date().toISOString() }).eq('id', s.id);
    results.push({ id: s.id, sent: true });
  }
  return json(200, { due: (due ?? []).length, sent: results.filter((r) => r.sent).length, results });
});
