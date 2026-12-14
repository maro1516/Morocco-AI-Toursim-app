import { describe, it, expect } from 'vitest';
import { adminNewRequestEmail, itemNames, langOf, sameHex, travellerEmail, type BookingRow } from '../supabase/functions/booking-email/emails';

// MSJ-110: booking e-mails (pure templates; the Edge Function only adds Resend and the send log).
const row = (over: Partial<BookingRow> = {}): BookingRow => ({
  ref: 'MAT-ABCD1234', status: 'requested', kind: 'riad', items: [{ id: 'r1', name: 'Riad Dar', type: 'riad', city: 'Fes' }],
  start_date: '2027-03-10', end_date: '2027-03-14', guests: 2, full_name: 'Amina Benali', email: 'amina@example.com',
  lang: 'en', host_note: null, meeting_point: null, proposed_start: null, proposed_end: null, ...over,
});

describe('travellerEmail', () => {
  it('first e-mail carries the reference, the dates and the private link', () => {
    const e = travellerEmail(row(), 'requested', 'https://moroccoaitour.com/my-bookings?token=abc');
    expect(e.to).toBe('amina@example.com');
    expect(e.subject).toContain('MAT-ABCD1234');
    expect(e.text).toContain('Hello Amina,');
    expect(e.text).toContain('Riad Dar');
    expect(e.text).toContain('2027-03-10 → 2027-03-14');
    expect(e.text).toContain('https://moroccoaitour.com/my-bookings?token=abc');
    expect(e.text).toContain('Nothing has been charged');
  });

  it('later e-mails never carry a link and point to the first e-mail', () => {
    const e = travellerEmail(row({ status: 'approved', host_note: 'Welcome!' }), 'approved');
    expect(e.text).not.toContain('http');
    expect(e.text).toContain('first e-mail');
    expect(e.text).toContain('Note from the host: Welcome!');
  });

  it('shows the proposed dates and the meeting point when they apply', () => {
    expect(travellerEmail(row({ proposed_start: '2027-03-12', proposed_end: '2027-03-15' }), 'time_proposed').text)
      .toContain('Proposed dates: 2027-03-12 → 2027-03-15');
    expect(travellerEmail(row({ meeting_point: 'Bab Boujloud' }), 'confirmed').text).toContain('Meeting point: Bab Boujloud');
  });

  it('writes in the language of the request, English otherwise', () => {
    expect(travellerEmail(row({ lang: 'fr' }), 'confirmed').subject).toBe('Votre réservation est confirmée (MAT-ABCD1234)');
    expect(travellerEmail(row({ lang: 'ar' }), 'requested').text).toContain('مرحباً Amina');
    expect(langOf('de')).toBe('en');
  });

  it('a declined request does not talk about payment', () => {
    expect(travellerEmail(row(), 'declined').text).not.toContain('charged');
  });
});

describe('adminNewRequestEmail', () => {
  it('names the request without the traveller contact details', () => {
    const e = adminNewRequestEmail(row(), 'founders@example.com', 'https://moroccoaitour.com/admin');
    expect(e.to).toBe('founders@example.com');
    expect(e.subject).toBe('New booking request MAT-ABCD1234');
    expect(e.text).not.toContain('amina@example.com');
    expect(e.text).toContain('https://moroccoaitour.com/admin');
  });
});

describe('helpers', () => {
  it('reads item names defensively', () => {
    expect(itemNames(null)).toEqual([]);
    expect(itemNames([{ name: ' A ' }, { title: 'B' }, 'C', 3, {}])).toEqual(['A', 'B', 'C']);
  });
  it('compares hashes in constant time and refuses empty values', () => {
    expect(sameHex('ab12', 'ab12')).toBe(true);
    expect(sameHex('ab12', 'ab13')).toBe(false);
    expect(sameHex('', '')).toBe(false);
  });
});
