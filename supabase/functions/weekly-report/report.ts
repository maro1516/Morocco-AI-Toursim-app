// MSJ-121: the Monday metrics e-mail, as pure functions (no Deno, no network) so it is unit-tested with Vitest.
// Reads two rows of public.weekly_metrics (last full week and the week before) and writes plain text.
// No invented numbers: a missing figure is shown as "n/a", and revenue says where it comes from.

export interface WeekRow {
  week_start: string; new_users: number; activated_users: number; consented_sessions: number;
  itineraries_generated: number; booking_requests: number; bookings_confirmed: number; confirmed_amount: number | string;
  active_users: number; retained_users: number; ai_tokens: number; feedback_count: number; feedback_avg: number | string | null;
}

const n = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));

function change(cur: number | null, prev: number | null): string {
  if (cur === null || prev === null) return '';
  if (prev === 0) return cur === 0 ? ' (same)' : ' (new)';
  const pct = Math.round(((cur - prev) / prev) * 100);
  return pct === 0 ? ' (same)' : ` (${pct > 0 ? '+' : ''}${pct}%)`;
}

const rate = (num: number | null, den: number | null) =>
  num === null || den === null || den === 0 ? 'n/a' : `${Math.round((num / den) * 100)}%`;

/** Picks the last complete week: rows come newest first, and row 0 is the week in progress. */
export function lastFullWeeks(rows: WeekRow[]): { cur: WeekRow | null; prev: WeekRow | null } {
  return { cur: rows[1] ?? null, prev: rows[2] ?? null };
}

export function weeklyReportText(cur: WeekRow, prev: WeekRow | null, aiCostPerMillionTokens: number | null): { subject: string; text: string } {
  const line = (label: string, key: keyof WeekRow) => {
    const c = n(cur[key]); const p = prev ? n(prev[key]) : null;
    return `- ${label}: ${c === null ? 'n/a' : c}${change(c, p)}`;
  };
  const tokens = n(cur.ai_tokens) ?? 0;
  const active = n(cur.active_users) ?? 0;
  const aiCost = aiCostPerMillionTokens === null ? null : (tokens / 1_000_000) * aiCostPerMillionTokens;
  const text = [
    `Morocco AI Tour, week of ${cur.week_start}`,
    '',
    'Traffic and product',
    line('Visitor sessions', 'consented_sessions'),
    line('Itineraries generated', 'itineraries_generated'),
    line('New accounts', 'new_users'),
    line('Active users', 'active_users'),
    '',
    'Bookings',
    line('Booking requests', 'booking_requests'),
    line('Confirmed bookings', 'bookings_confirmed'),
    `- Request to confirmation: ${rate(n(cur.bookings_confirmed), n(cur.booking_requests))}`,
    `- Paid through the platform: ${Number(cur.confirmed_amount ?? 0).toFixed(2)} (travellers pay hosts on site, so this stays 0 until online payment is live)`,
    '',
    'Activation and retention',
    `- Activation (new accounts that saved a trip or booked within 7 days): ${rate(n(cur.activated_users), n(cur.new_users))}`,
    `- Retention (active this week and last week): ${rate(n(cur.retained_users), active)}`,
    `- Feedback: ${n(cur.feedback_count) ?? 0} answers, average ${cur.feedback_avg === null ? 'n/a' : cur.feedback_avg}`,
    '',
    'Unit economics',
    `- AI tokens used: ${tokens}`,
    aiCost === null
      ? '- AI cost: set AI_COST_PER_MILLION_TOKENS to see it'
      : `- AI cost: about ${aiCost.toFixed(2)} USD, ${active ? (aiCost / active).toFixed(3) : 'n/a'} USD per active user`,
    '- Revenue per active user: 0 until online payment is live',
    '',
    'Source: public.weekly_metrics (Supabase). Weeks start on Monday, UTC.',
  ].join('\n');
  return { subject: `Weekly metrics, week of ${cur.week_start}`, text };
}
