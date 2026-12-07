import { describe, it, expect, beforeEach, vi } from 'vitest';

// MSJ-412: host answer, traveller confirmation, Trip Pass, cross-sells, post-trip rating (server does the checks).
const rpc = vi.fn();
vi.mock('../services/supabaseClient', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) }, isSupabaseConfigured: true }));

import type { BookingRequestRecord } from '../services/bookingRequest';
import {
  buildIcs, canRate, crossSells, hostRespond, mapUrl, parseHostReviewParams, rateBooking, travelerActions, travelerRespond,
  validateHostAnswer, whatsappUrl, LIFECYCLE_COPY,
} from '../services/bookingLifecycle';
import { mergeServerRows, sha256Hex } from '../services/myBookings';
import { parsePath } from '../services/route';

const rec = (over: Partial<BookingRequestRecord> = {}): BookingRequestRecord => ({
  id: 'MAT-1', token: 'tok', createdAt: '2026-12-07T10:00:00Z', status: 'confirmed', lang: 'en',
  source: { kind: 'riad', id: 'riad-01', name: 'Riad' },
  items: [{ id: 'riad-01', name: 'Riad Dar, Fes', type: 'riad', city: 'Marrakech' }],
  form: { startDate: '2027-03-10', endDate: '2027-03-12', guests: 2, fullName: 'A B', email: 'a@b.c', phone: '+212600000000', notes: '' },
  ...over,
} as BookingRequestRecord);

beforeEach(() => rpc.mockReset());

describe('traveller actions', () => {
  it('follows the status', () => {
    expect(travelerActions(rec({ status: 'approved' }))).toEqual(['confirm', 'cancel']);
    expect(travelerActions(rec({ status: 'time_proposed' }))).toEqual(['accept_time', 'decline_time']);
    expect(travelerActions(rec({ status: 'requested' }))).toEqual(['cancel']);
    expect(travelerActions(rec({ status: 'confirmed' }))).toEqual([]);
    expect(travelerActions(rec({ status: 'approved', token: undefined }))).toEqual([]);
  });
  it('sends the action to the server and surfaces its refusal', async () => {
    rpc.mockResolvedValueOnce({ data: 'confirmed', error: null });
    expect(await travelerRespond('tok', 'confirm')).toBe('confirmed');
    expect(rpc).toHaveBeenCalledWith('traveler_respond_booking', { _token: 'tok', _action: 'confirm' });
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'cannot confirm a request that is cancelled' } });
    await expect(travelerRespond('tok', 'confirm')).rejects.toThrow('cancelled');
  });
});

describe('Trip Pass', () => {
  it('builds an all-day .ics with an exclusive end date', () => {
    const ics = buildIcs(rec({ meetingPoint: 'Bab Boujloud' }));
    expect(ics).toContain('DTSTART;VALUE=DATE:20270310');
    expect(ics).toContain('DTEND;VALUE=DATE:20270313');
    expect(ics).toContain('LOCATION:Bab Boujloud\\, Marrakech\\, Morocco');
    expect(ics).toContain('SUMMARY:Trip Pass: Riad Dar\\, Fes');
  });
  it('map pin searches the meeting point; WhatsApp goes to the host number when given', () => {
    expect(mapUrl(rec({ meetingPoint: 'Bab Boujloud' }))).toContain(encodeURIComponent('Bab Boujloud, Marrakech, Morocco'));
    expect(whatsappUrl(rec({ hostWhatsapp: '+212 611 111 111' }), LIFECYCLE_COPY.en.whatsappMessage)).toMatch(/^https:\/\/wa\.me\/212611111111\?text=/);
    expect(whatsappUrl(rec(), 'x')).toMatch(/^https:\/\/wa\.me\/\?text=/);
  });
  it('suggests two other things in the same city, never the booked item', () => {
    const sells = crossSells(rec());
    expect(sells.length).toBeLessThanOrEqual(2);
    expect(sells.every(s => s.citySlug === 'marrakech' && s.id !== 'riad-01')).toBe(true);
    expect(crossSells(rec({ items: [{ id: 'x', name: 'X', type: 'trip' }] }))).toEqual([]);
  });
});

describe('post-trip rating', () => {
  const after = new Date('2027-03-20T12:00:00Z');
  it('only after the last day of a confirmed, unrated trip', () => {
    expect(canRate(rec(), new Date('2027-03-11T12:00:00Z'))).toBe(false);
    expect(canRate(rec(), after)).toBe(true);
    expect(canRate(rec({ rated: true }), after)).toBe(false);
    expect(canRate(rec({ status: 'approved' }), after)).toBe(false);
  });
  it('sends the rating', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null });
    await rateBooking('tok', 5, '  great ');
    expect(rpc).toHaveBeenCalledWith('rate_booking', { _token: 'tok', _rating: 5, _comment: 'great' });
  });
});

describe('host page', () => {
  it('opens on /partner/review and the route stays on home', () => {
    expect(parseHostReviewParams('/partner/review', '?token=abc')).toEqual({ open: true, token: 'abc', ref: undefined });
    expect(parseHostReviewParams('/', '?token=abc')).toEqual({ open: false });
    expect(parsePath('/partner/review')).toEqual({ tab: 'home' });
  });
  it('needs a reason to propose or decline, and a future date to propose', () => {
    expect(validateHostAnswer('approve', {})).toBeNull();
    expect(validateHostAnswer('decline', {})).toBe('reason');
    expect(validateHostAnswer('propose', { note: 'full', proposedStart: '2020-01-01' }, '2026-12-07')).toBe('date');
    expect(validateHostAnswer('propose', { note: 'full', proposedStart: '2026-12-10', proposedEnd: '2026-12-09' }, '2026-12-07')).toBe('date');
    expect(validateHostAnswer('propose', { note: 'full', proposedStart: '2026-12-10' }, '2026-12-07')).toBeNull();
  });
  it('a host link answers by token; the admin console answers by reference', async () => {
    rpc.mockResolvedValue({ data: 'approved', error: null });
    await hostRespond({ token: 'h1' }, 'approve', { meetingPoint: ' Gate ' });
    expect(rpc).toHaveBeenLastCalledWith('host_respond_booking', expect.objectContaining({ _token: 'h1', _ref: null, _action: 'approve', _meeting_point: 'Gate' }));
    await hostRespond({ ref: 'MAT-1' }, 'decline', { note: 'closed' });
    expect(rpc).toHaveBeenLastCalledWith('host_respond_booking', expect.objectContaining({ _token: null, _ref: 'MAT-1', _note: 'closed' }));
  });
});

describe('server merge (054 fields)', () => {
  it('keeps Trip Pass data and the accepted dates', async () => {
    const hash = await sha256Hex('tok');
    const merged = mergeServerRows([rec({ status: 'time_proposed' })], [{
      ref: 'MAT-1', token_hash: hash, status: 'confirmed', kind: 'riad', items: rec().items, start_date: '2027-03-17', end_date: '2027-03-19',
      guests: 2, host_note: null, proposed_start: '2027-03-17', proposed_end: '2027-03-19', created_at: '2026-12-07T10:00:00Z', updated_at: '',
      meeting_point: 'Gate', host_whatsapp: '+212611', confirmed_at: '2026-12-08T10:00:00Z', rated: false,
    }], { [hash]: 'tok' }, 'en');
    expect(merged[0]).toMatchObject({ status: 'confirmed', meetingPoint: 'Gate', hostWhatsapp: '+212611', form: { startDate: '2027-03-17', endDate: '2027-03-19', guests: 2 } });
  });
});
