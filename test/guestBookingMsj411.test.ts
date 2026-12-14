import { describe, it, expect, beforeEach, vi } from 'vitest';

// MSJ-411: requests go to the server (anonymous RPC), with an honest e-mail fallback while migration 053 is not live.
const rpc = vi.fn();
const invoke = vi.fn();
vi.mock('../services/supabaseClient', () => ({
  supabase: { rpc: (...a: unknown[]) => rpc(...a), functions: { invoke: (...a: unknown[]) => invoke(...a) } }, isSupabaseConfigured: true,
}));

import { emptyForm, readBookingRequests, sendBookingRequest, BookingRequestRecord } from '../services/bookingRequest';
import {
  buildMagicLink, fetchServerStatuses, mergeServerRows, parseMyBookingsParams, sha256Hex, stepsFor, ServerBookingRow,
} from '../services/myBookings';
import { parsePath } from '../services/route';

const good = () => ({ ...emptyForm(), startDate: '2027-03-10', endDate: '2027-03-14', guests: 2, fullName: ' Amina B ', email: 'amina@example.com', phone: '+212 600 000 000' });
const riad = { kind: 'riad' as const, id: 'r1', name: 'Riad Dar', city: 'Fes' };

beforeEach(() => {
  rpc.mockReset();
  invoke.mockReset();
  invoke.mockResolvedValue({ data: { sent: false }, error: null });
  const store: Record<string, string> = {};
  (globalThis as any).window = { localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } } };
});

describe('sendBookingRequest', () => {
  it('stores the server reference and private token, status requested', async () => {
    rpc.mockResolvedValue({ data: [{ ref: 'MAT-ABCD1234', token: 'tok123' }], error: null });
    const { record, channel } = await sendBookingRequest(riad, good(), 'fr');
    expect(channel).toBe('server');
    expect(rpc).toHaveBeenCalledWith('submit_booking_request', expect.objectContaining({
      _kind: 'riad', _start_date: '2027-03-10', _end_date: '2027-03-14', _guests: 2, _full_name: 'Amina B', _lang: 'fr',
    }));
    expect(record).toMatchObject({ id: 'MAT-ABCD1234', token: 'tok123', status: 'requested' });
    expect(readBookingRequests()[0].id).toBe('MAT-ABCD1234');
    // MSJ-110: the confirmation e-mail is requested with the reference and the private token.
    expect(invoke).toHaveBeenCalledWith('booking-email', { body: { ref: 'MAT-ABCD1234', token: 'tok123' } });
  });

  it('keeps the request when the confirmation e-mail call fails', async () => {
    rpc.mockResolvedValue({ data: [{ ref: 'MAT-ABCD1234', token: 'tok123' }], error: null });
    invoke.mockRejectedValue(new Error('network'));
    const { channel } = await sendBookingRequest(riad, good(), 'en');
    expect(channel).toBe('server');
  });

  it('falls back to the e-mail hand-off when the server function is not deployed', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.submit_booking_request' } });
    const { record, channel } = await sendBookingRequest(riad, good(), 'en');
    expect(channel).toBe('email');
    expect(record.status).toBe('pending');
    expect(record.token).toBeUndefined();
  });

  it('shows any other server error and stores nothing', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: '53400', message: 'too many requests, try again later' } });
    await expect(sendBookingRequest(riad, good(), 'en')).rejects.toThrow('too many requests');
    expect(readBookingRequests()).toHaveLength(0);
  });

  it('refuses an invalid form without calling the server', async () => {
    await expect(sendBookingRequest(riad, emptyForm(), 'en')).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('private link', () => {
  it('server requests get a device-independent /my-bookings link', () => {
    expect(buildMagicLink('https://x.ma', 'MAT-1', 'abc')).toBe('https://x.ma/my-bookings?token=abc');
  });
  it('parses /my-bookings?token= and routes it to home', () => {
    expect(parseMyBookingsParams('?token=abc', '/my-bookings')).toEqual({ open: true, token: 'abc', server: true });
    expect(parseMyBookingsParams('', '/')).toEqual({ open: false });
    expect(parsePath('/my-bookings')).toEqual({ tab: 'home' });
  });
});

describe('server statuses', () => {
  const row = async (over: Partial<ServerBookingRow> = {}): Promise<ServerBookingRow> => ({
    ref: 'MAT-1', token_hash: await sha256Hex('tok1'), status: 'time_proposed', kind: 'riad',
    items: [{ id: 'r1', name: 'Riad Dar', type: 'riad', city: 'Fes' }], start_date: '2027-03-10', end_date: '2027-03-14', guests: 2,
    host_note: 'Full that week', proposed_start: '2027-03-17', proposed_end: '2027-03-21',
    created_at: '2026-12-07T10:00:00Z', updated_at: '2026-12-07T11:00:00Z', ...over,
  });

  it('hashes like the database (sha256 hex)', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('updates a local request with the host answer', async () => {
    const local = { id: 'MAT-1', token: 'tok1', status: 'requested', createdAt: '2026-12-07T10:00:00Z' } as BookingRequestRecord;
    const merged = mergeServerRows([local], [await row()], { [await sha256Hex('tok1')]: 'tok1' }, 'en');
    expect(merged[0]).toMatchObject({ status: 'time_proposed', hostNote: 'Full that week', proposedStart: '2027-03-17' });
  });

  it('adds a request opened from the private link on another device', async () => {
    rpc.mockResolvedValue({ data: [await row({ status: 'approved' })], error: null });
    const result = await fetchServerStatuses([], 'tok1', 'en');
    expect(rpc).toHaveBeenCalledWith('booking_requests_by_tokens', { _tokens: ['tok1'] });
    expect(result?.linkFound).toBe(true);
    expect(result?.records[0]).toMatchObject({ id: 'MAT-1', status: 'approved', token: 'tok1', form: { guests: 2 } });
  });

  it('reports an unknown link and returns null when the server cannot answer', async () => {
    rpc.mockResolvedValueOnce({ data: [], error: null });
    expect((await fetchServerStatuses([], 'nope', 'en'))?.linkFound).toBe(false);
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'missing' } });
    expect(await fetchServerStatuses([], 'tok1', 'en')).toBeNull();
  });

  it('stops the stepper after a decline', () => {
    expect(stepsFor('declined').map(s => s.state)).toEqual(['done', 'todo', 'todo']);
    expect(stepsFor('time_proposed').map(s => s.state)).toEqual(['done', 'current', 'todo']);
  });
});
