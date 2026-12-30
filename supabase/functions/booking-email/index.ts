// MSJ-110: booking e-mails, sent with Resend (docs/runbooks/booking-emails.md).
// Two callers:
//   1. The browser, right after `submit_booking_request`, with { ref, token }. The token is checked against the stored
//      hash, then the traveller gets the "request received" e-mail with their private link. Once per request.
//   2. pg_cron every 10 minutes, with the header `x-cron-secret`: for requests whose status moved (approved,
//      time_proposed, declined, confirmed) the traveller gets one e-mail per status, and the founders get one
//      e-mail per new request. MSJ-513: the same run sends one reminder the day before a confirmed trip (from 8:00,
//      Morocco time) with the meeting point and the host's WhatsApp.
// booking_email_log makes every e-mail go out at most once. Without RESEND_API_KEY nothing is sent and nothing is
// logged (the response says so), so the e-mails go out on the first run after the key is set: no silent success.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import {
  adminNewRequestEmail, reminderDue, reminderEmail, reminderStartDate, sameHex, travellerEmail, TRAVELLER_EVENTS,
  type BookingRow, type Email, type ReminderRow, type TravellerEvent,
} from './emails.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const COLUMNS = 'ref,status,kind,items,start_date,end_date,guests,full_name,email,lang,host_note,meeting_point,proposed_start,proposed_end,token_hash,created_at,updated_at';

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const resendKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('BOOKING_FROM') ?? 'Morocco AI Tour <bookings@moroccoaitour.com>';
  const site = (Deno.env.get('SITE_URL') ?? 'https://moroccoaitour.com').replace(/\/$/, '');
  const adminTo = Deno.env.get('BOOKING_ADMIN_EMAIL') ?? '';
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  const alreadySent = async (ref: string, event: string) => {
    const { data } = await db.from('booking_email_log').select('ref').eq('ref', ref).eq('event', event).maybeSingle();
    return !!data;
  };
  const deliver = async (email: Email): Promise<{ sent: boolean; reason?: string }> => {
    if (!resendKey) return { sent: false, reason: 'RESEND_API_KEY not set' };
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [email.to], subject: email.subject, text: email.text }),
    });
    return res.ok ? { sent: true } : { sent: false, reason: `resend ${res.status}` };
  };
  const send = async (ref: string, event: string, email: Email): Promise<{ sent: boolean; reason?: string }> => {
    const r = await deliver(email);
    if (!r.sent) return r;
    // A duplicate key here means a parallel run sent it too; the log keeps one row either way.
    await db.from('booking_email_log').insert({ ref, event });
    return { sent: true };
  };
  // MSJ-513: the reminder is logged BEFORE it is sent, and not sent when the log refuses the row (for example a
  // database without migration 20261219000200). Otherwise every 10-minute run would send it again that day.
  const sendOnce = async (ref: string, event: string, email: Email): Promise<{ sent: boolean; reason?: string }> => {
    if (!resendKey) return { sent: false, reason: 'RESEND_API_KEY not set' };
    const { error: logError } = await db.from('booking_email_log').insert({ ref, event });
    if (logError) return { sent: false, reason: `not logged, not sent: ${logError.message}` };
    const r = await deliver(email);
    if (!r.sent) await db.from('booking_email_log').delete().eq('ref', ref).eq('event', event);
    return r;
  };

  const cronSecret = Deno.env.get('CRON_SECRET') ?? '';
  const headerSecret = req.headers.get('x-cron-secret') ?? '';
  const isCron = !!headerSecret && sameHex(headerSecret, cronSecret);

  if (!isCron) {
    // Browser call: { ref, token } from the traveller who just sent the request.
    const body = await req.json().catch(() => ({})) as { ref?: unknown; token?: unknown };
    const ref = typeof body.ref === 'string' ? body.ref.trim() : '';
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    if (!/^MAT-[A-Z0-9]{4,16}$/.test(ref) || !/^[0-9a-f]{32,128}$/.test(token)) return json(400, { error: 'bad_request' });
    const { data: row, error } = await db.from('guest_booking_requests').select(COLUMNS).eq('ref', ref).maybeSingle();
    if (error) return json(500, { error: 'lookup_failed' });
    if (!row || !sameHex(await sha256Hex(token), row.token_hash)) return json(404, { error: 'not_found' });
    if (await alreadySent(ref, 'requested')) return json(200, { sent: false, reason: 'already sent' });
    const link = `${site}/my-bookings?token=${encodeURIComponent(token)}`;
    const result = await send(ref, 'requested', travellerEmail(row as BookingRow, 'requested', link));
    return json(200, result);
  }

  // Cron run: status e-mails to travellers, new-request e-mails to the founders. Last 14 days only.
  const since = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString();
  const { data: rows, error } = await db.from('guest_booking_requests').select(COLUMNS).gte('updated_at', since).order('updated_at');
  if (error) return json(500, { error: error.message });
  const { data: logRows } = await db.from('booking_email_log').select('ref,event').in('ref', (rows ?? []).map((r) => r.ref));
  const done = new Set((logRows ?? []).map((l) => `${l.ref}:${l.event}`));

  const results: { ref: string; event: string; sent: boolean; reason?: string }[] = [];
  for (const row of (rows ?? []) as (BookingRow & { created_at: string })[]) {
    if (adminTo && row.created_at >= since && !done.has(`${row.ref}:admin_new`)) {
      const r = await send(row.ref, 'admin_new', adminNewRequestEmail(row, adminTo, `${site}/admin`));
      results.push({ ref: row.ref, event: 'admin_new', ...r });
    }
    if ((TRAVELLER_EVENTS as string[]).includes(row.status) && !done.has(`${row.ref}:${row.status}`)) {
      const r = await send(row.ref, row.status, travellerEmail(row, row.status as TravellerEvent));
      results.push({ ref: row.ref, event: row.status, ...r });
    }
  }
  // MSJ-513: day-before reminders. Confirmed requests starting tomorrow, whenever they were confirmed (not only the
  // last 14 days). booking_email_log keeps it to one reminder per request.
  const now = new Date();
  const { data: soon, error: soonError } = await db.from('guest_booking_requests').select(`${COLUMNS},host_whatsapp`)
    .eq('status', 'confirmed').eq('start_date', reminderStartDate(now));
  if (soonError) results.push({ ref: '-', event: 'reminder', sent: false, reason: soonError.message });
  const soonRows = (soon ?? []) as ReminderRow[];
  const { data: sentReminders } = soonRows.length
    ? await db.from('booking_email_log').select('ref').eq('event', 'reminder').in('ref', soonRows.map((r) => r.ref))
    : { data: [] as { ref: string }[] };
  const reminded = new Set((sentReminders ?? []).map((l) => l.ref));
  for (const row of soonRows) {
    if (reminded.has(row.ref) || !reminderDue(row, now)) continue;
    const r = await sendOnce(row.ref, 'reminder', reminderEmail(row));
    results.push({ ref: row.ref, event: 'reminder', ...r });
  }

  return json(200, {
    checked: (rows ?? []).length,
    reminders_checked: soonRows.length,
    sent: results.filter((r) => r.sent).length,
    admin_email_set: !!adminTo,
    results,
  });
});
