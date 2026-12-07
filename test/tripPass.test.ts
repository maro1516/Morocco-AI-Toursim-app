import { describe, it, expect, beforeEach } from 'vitest';
import {
  confirmBooking, acceptProposal, declineProposal, buildIcs, icsFileName, nextDay, mapUrl, whatsappUrl, PASS_COPY,
} from '../services/tripPass';
import { BOOKING_REQUESTS_KEY, readBookingRequests } from '../services/bookingRequest';
import { stepsFor } from '../services/myBookings';

const seed = (status: string, extra: Record<string, unknown> = {}) => {
  window.localStorage.setItem(BOOKING_REQUESTS_KEY, JSON.stringify([
    {
      id: 'REQ-1', status, createdAt: '2026-12-01T10:00:00Z', source: { kind: 'riad', name: 'Riad Yasmine' },
      items: [{ id: 'r1', name: 'Riad Yasmine', type: 'riad', city: 'Marrakech' }],
      form: { startDate: '2026-12-20', endDate: '2026-12-22', guests: 2, fullName: 'Ada', email: 'a@b.co', phone: '+212600000000' },
      ...extra,
    },
  ]));
};

describe('MSJ-422 traveler confirmation', () => {
  beforeEach(() => window.localStorage.clear());

  it('confirms an approved request and stamps the time', () => {
    seed('approved');
    const res = confirmBooking('REQ-1');
    expect(res.ok).toBe(true);
    const rec = readBookingRequests()[0];
    expect(rec.status).toBe('confirmed');
    expect(rec.confirmedAt).toBeTruthy();
  });

  it('refuses to confirm a pending request or an unknown one', () => {
    seed('pending');
    expect(confirmBooking('REQ-1')).toEqual({ ok: false, error: 'wrong_status' });
    expect(confirmBooking('NOPE')).toEqual({ ok: false, error: 'not_found' });
    expect(readBookingRequests()[0].status).toBe('pending');
  });

  it('accepting a proposal applies the host dates and confirms', () => {
    seed('time_proposed', { hostResponse: { type: 'time_proposed', startDate: '2026-12-26', endDate: '2026-12-28', reason: 'Full', at: '2026-12-02T10:00:00Z' } });
    expect(acceptProposal('REQ-1').ok).toBe(true);
    const rec = readBookingRequests()[0];
    expect(rec.status).toBe('confirmed');
    expect(rec.form.startDate).toBe('2026-12-26');
    expect(rec.form.endDate).toBe('2026-12-28');
  });

  it('declining a proposal keeps the original dates and closes the request', () => {
    seed('time_proposed', { hostResponse: { type: 'time_proposed', startDate: '2026-12-26', reason: 'Full', at: '2026-12-02T10:00:00Z' } });
    expect(declineProposal('REQ-1').ok).toBe(true);
    const rec = readBookingRequests()[0];
    expect(rec.status).toBe('declined');
    expect(rec.form.startDate).toBe('2026-12-20');
  });

  it('cannot accept a proposal on an approved request', () => {
    seed('approved');
    expect(acceptProposal('REQ-1')).toEqual({ ok: false, error: 'wrong_status' });
  });

  it('stepper: confirmed is all done, declined stops after requested', () => {
    expect(stepsFor('confirmed').map(s => s.state)).toEqual(['done', 'done', 'done']);
    expect(stepsFor('declined').map(s => s.state)).toEqual(['done', 'todo', 'todo']);
  });
});

describe('MSJ-422 Trip Pass extras', () => {
  beforeEach(() => window.localStorage.clear());

  it('nextDay handles month and year ends', () => {
    expect(nextDay('2026-12-31')).toBe('20270101');
    expect(nextDay('2026-12-22')).toBe('20261223');
  });

  it('builds a valid all-day .ics with an exclusive end date', () => {
    seed('confirmed', { confirmedAt: '2026-12-03T09:30:00.000Z' });
    const rec = readBookingRequests()[0];
    const ics = buildIcs(rec);
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261220');
    expect(ics).toContain('DTEND;VALUE=DATE:20261223');
    expect(ics).toContain('UID:REQ-1@morocco-ai-tour');
    expect(ics).toContain('LOCATION:Riad Yasmine\\, Marrakech');
    expect(ics).toContain('END:VCALENDAR');
    expect(icsFileName(rec)).toBe('trip-pass-REQ-1.ics');
  });

  it('single-day request ends the next day', () => {
    seed('confirmed', { form: { startDate: '2026-12-20', endDate: '', guests: 1, fullName: 'A', email: 'a@b.co', phone: '+2126000000' } });
    expect(buildIcs(readBookingRequests()[0])).toContain('DTEND;VALUE=DATE:20261221');
  });

  it('builds the OSM pin and the WhatsApp link', () => {
    seed('confirmed');
    const rec = readBookingRequests()[0];
    expect(mapUrl(rec)).toContain('openstreetmap.org/search?query=');
    expect(decodeURIComponent(mapUrl(rec))).toContain('Riad Yasmine, Marrakech, Morocco');
    const wa = whatsappUrl(rec, 'en');
    expect(wa.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(wa)).toContain('REQ-1');
  });

  it('has EN, FR and AR copy with every key filled', () => {
    for (const lang of ['en', 'fr', 'ar'] as const) {
      for (const v of Object.values(PASS_COPY[lang])) expect(v.length).toBeGreaterThan(0);
    }
    expect(PASS_COPY.en.confirmCta).toBe('Confirm My Reservation (Pay On-Site)');
  });
});
