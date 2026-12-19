import { describe, it, expect } from 'vitest';
import {
  addDays, localDateHour, reminderDue, reminderEmail, reminderStartDate, whatsappLink, type ReminderRow,
} from '../supabase/functions/booking-email/emails';

// MSJ-513 (Viator benchmark): one reminder the day before a confirmed trip, from 8:00 Morocco time, with the meeting
// point and the host's WhatsApp. Pure functions; the Edge Function adds Resend and the send log.
const row = (over: Partial<ReminderRow> = {}): ReminderRow => ({
  ref: 'MAT-ABCD1234', status: 'confirmed', kind: 'chauffeur', items: [{ id: 'chauffeur-L1', name: 'Day with driver', type: 'chauffeur' }],
  start_date: '2027-03-10', end_date: null, guests: 2, full_name: 'Amina Benali', email: 'amina@example.com', lang: 'en',
  host_note: null, meeting_point: 'Bab Boujloud, 9:00', proposed_start: null, proposed_end: null, host_whatsapp: '+212 600 000 000', ...over,
});

describe('when the reminder goes out', () => {
  it('reads the date and hour in Morocco', () => {
    // Morocco is UTC+0 or UTC+1 depending on the period: these times are far enough from midnight for both.
    const mid = localDateHour(new Date('2027-03-09T10:00:00Z'));
    expect(mid.date).toBe('2027-03-09');
    expect([10, 11]).toContain(mid.hour);
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(reminderStartDate(new Date('2027-03-09T10:00:00Z'))).toBe('2027-03-10');
  });

  it('only for a confirmed trip starting tomorrow, from 8:00', () => {
    const morning = new Date('2027-03-09T09:00:00Z');
    expect(reminderDue(row(), morning)).toBe(true);
    expect(reminderDue(row(), new Date('2027-03-09T05:00:00Z'))).toBe(false);
    expect(reminderDue(row({ status: 'requested' }), morning)).toBe(false);
    expect(reminderDue(row({ status: 'cancelled' }), morning)).toBe(false);
    expect(reminderDue(row({ start_date: '2027-03-11' }), morning)).toBe(false);
    expect(reminderDue(row({ start_date: '2027-03-09' }), morning)).toBe(false);
  });
});

describe('reminder e-mail', () => {
  it('carries the dates, the meeting point and the host WhatsApp, and no private link', () => {
    const e = reminderEmail(row());
    expect(e.to).toBe('amina@example.com');
    expect(e.subject).toBe('Your trip starts tomorrow (MAT-ABCD1234)');
    expect(e.text).toContain('Hello Amina,');
    expect(e.text).toContain('Day with driver');
    expect(e.text).toContain('Meeting point: Bab Boujloud, 9:00');
    expect(e.text).toContain('https://wa.me/212600000000');
    expect(e.text).not.toContain('token');
  });

  it('asks to message the host when there is no meeting point, and drops an unusable number', () => {
    const e = reminderEmail(row({ meeting_point: null, host_whatsapp: '12' }));
    expect(e.text).toContain('has not given a meeting point');
    expect(e.text).not.toContain('wa.me');
    expect(whatsappLink(null)).toBeNull();
  });

  it('writes in the language of the request', () => {
    expect(reminderEmail(row({ lang: 'fr' })).subject).toBe('Votre voyage commence demain (MAT-ABCD1234)');
    expect(reminderEmail(row({ lang: 'ar' })).text).toContain('نقطة اللقاء');
  });
});
