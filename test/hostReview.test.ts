import { describe, it, expect, beforeEach } from 'vitest';
import {
  parseHostReviewParams, validateProposal, ensureHostToken, verifyHostToken, buildHostReviewLink,
  approveAvailability, proposeNewTime, readNotices, unreadNoticeRequestIds, markNoticesRead, HOST_COPY,
} from '../services/hostReview';
import { BOOKING_REQUESTS_KEY } from '../services/bookingRequest';
import { stepsFor } from '../services/myBookings';

const seed = (status: string = 'pending') => {
  window.localStorage.setItem(BOOKING_REQUESTS_KEY, JSON.stringify([
    { id: 'REQ-1', status, createdAt: '2026-12-01T10:00:00Z', items: [], source: { kind: 'riad' }, form: { startDate: '2026-12-20', endDate: '2026-12-22', guests: 2, fullName: 'Ada', email: 'a@b.co', phone: '+212600000000' } },
  ]));
};

describe('MSJ-421 host review', () => {
  beforeEach(() => { window.localStorage.clear(); });

  it('parses the review path and ignores other paths', () => {
    expect(parseHostReviewParams('/partner/review', '?ref=REQ-1&token=abc')).toEqual({ open: true, ref: 'REQ-1', token: 'abc' });
    expect(parseHostReviewParams('/partner/review/', '?ref=REQ-1').open).toBe(true);
    expect(parseHostReviewParams('/', '').open).toBe(false);
  });

  it('validates a proposal', () => {
    expect(validateProposal({ startDate: '', endDate: '', reason: '' })).toEqual({ startDate: 'required', reason: 'required' });
    expect(validateProposal({ startDate: '2026-12-10', endDate: '2026-12-09', reason: 'x' }).endDate).toBe('dates');
    expect(validateProposal({ startDate: '2026-12-10', endDate: '', reason: 'Full' })).toEqual({});
  });

  it('issues a stable host token and builds the link', () => {
    const t = ensureHostToken('REQ-1');
    expect(ensureHostToken('REQ-1')).toBe(t);
    expect(verifyHostToken('REQ-1', t)).toBe(true);
    expect(verifyHostToken('REQ-1', 'nope')).toBe(false);
    expect(buildHostReviewLink('https://x.test', 'REQ-1')).toBe(`https://x.test/partner/review?ref=REQ-1&token=${t}`);
  });

  it('approves availability with a note and notifies the traveler', () => {
    seed();
    const t = ensureHostToken('REQ-1');
    const res = approveAvailability('REQ-1', t, '  Meet at Bab Agnaou  ');
    expect(res.ok).toBe(true);
    const saved = JSON.parse(window.localStorage.getItem(BOOKING_REQUESTS_KEY)!)[0];
    expect(saved.status).toBe('approved');
    expect(saved.hostResponse.note).toBe('Meet at Bab Agnaou');
    expect(readNotices()).toHaveLength(1);
    expect(unreadNoticeRequestIds()).toEqual(['REQ-1']);
    markNoticesRead();
    expect(unreadNoticeRequestIds()).toEqual([]);
  });

  it('proposes a new time with a reason', () => {
    seed();
    const t = ensureHostToken('REQ-1');
    const res = proposeNewTime('REQ-1', t, { startDate: '2026-12-24', endDate: '', reason: 'Fully booked' });
    expect(res.ok).toBe(true);
    const saved = JSON.parse(window.localStorage.getItem(BOOKING_REQUESTS_KEY)!)[0];
    expect(saved.status).toBe('time_proposed');
    expect(saved.hostResponse.startDate).toBe('2026-12-24');
    expect(saved.hostResponse.reason).toBe('Fully booked');
    expect(readNotices()[0].kind).toBe('time_proposed');
  });

  it('refuses a bad token, an unknown request, a confirmed request and an empty proposal', () => {
    seed();
    expect(approveAvailability('REQ-1', 'wrong', '')).toEqual({ ok: false, error: 'invalid_token' });
    const t = ensureHostToken('REQ-1');
    expect(proposeNewTime('REQ-1', t, { startDate: '', endDate: '', reason: '' })).toEqual({ ok: false, error: 'invalid' });
    const t2 = ensureHostToken('REQ-9');
    expect(approveAvailability('REQ-9', t2, '')).toEqual({ ok: false, error: 'not_found' });
    seed('confirmed');
    expect(approveAvailability('REQ-1', t, '')).toEqual({ ok: false, error: 'closed' });
    expect(readNotices()).toHaveLength(0);
  });

  it('keeps the stepper sensible for the new statuses', () => {
    expect(stepsFor('approved').map(s => s.state)).toEqual(['done', 'done', 'current']);
    expect(stepsFor('time_proposed').map(s => s.state)).toEqual(['done', 'current', 'todo']);
  });

  it('has copy in every language with the same keys', () => {
    const keys = Object.keys(HOST_COPY.en).sort();
    expect(Object.keys(HOST_COPY.fr).sort()).toEqual(keys);
    expect(Object.keys(HOST_COPY.ar).sort()).toEqual(keys);
    expect(HOST_COPY.en.approve).toBe('Approve Availability');
    expect(HOST_COPY.en.propose).toBe('Propose New Time/Date');
  });
});
