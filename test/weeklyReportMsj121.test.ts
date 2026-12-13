import { describe, it, expect } from 'vitest';
import { lastFullWeeks, weeklyReportText, type WeekRow } from '../supabase/functions/weekly-report/report';

// MSJ-121: the Monday metrics e-mail (pure text; the Edge Function only reads weekly_metrics and calls Resend).
const week = (week_start: string, over: Partial<WeekRow> = {}): WeekRow => ({
  week_start, new_users: 4, activated_users: 1, consented_sessions: 120, itineraries_generated: 30, booking_requests: 5,
  bookings_confirmed: 2, confirmed_amount: '0', active_users: 10, retained_users: 3, ai_tokens: 2_000_000,
  feedback_count: 2, feedback_avg: '4.50', ...over,
});

describe('weekly report', () => {
  it('uses the last complete week, not the one in progress', () => {
    const rows = [week('2026-12-14'), week('2026-12-07'), week('2026-11-30')];
    expect(lastFullWeeks(rows).cur?.week_start).toBe('2026-12-07');
    expect(lastFullWeeks(rows).prev?.week_start).toBe('2026-11-30');
    expect(lastFullWeeks([week('2026-12-14')]).cur).toBeNull();
  });

  it('shows figures, week-on-week change and rates', () => {
    const { subject, text } = weeklyReportText(week('2026-12-07'), week('2026-11-30', { booking_requests: 4, consented_sessions: 120 }), 0.5);
    expect(subject).toBe('Weekly metrics, week of 2026-12-07');
    expect(text).toContain('- Booking requests: 5 (+25%)');
    expect(text).toContain('- Visitor sessions: 120 (same)');
    expect(text).toContain('- Request to confirmation: 40%');
    expect(text).toContain('- AI cost: about 1.00 USD, 0.100 USD per active user');
  });

  it('never invents a number', () => {
    const { text } = weeklyReportText(week('2026-12-07', { new_users: 0, active_users: 0, booking_requests: 0, feedback_avg: null }), null, null);
    expect(text).toContain('- Activation (new accounts that saved a trip or booked within 7 days): n/a');
    expect(text).toContain('- Request to confirmation: n/a');
    expect(text).toContain('set AI_COST_PER_MILLION_TOKENS');
    expect(text).toContain('average n/a');
  });
});
