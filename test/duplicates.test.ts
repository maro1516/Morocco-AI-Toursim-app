import { describe, it, expect } from 'vitest';
import { duplicateReason, flagDuplicates, sha256Hex } from '../services/duplicates';

const inv = (o: Record<string, unknown>) => ({ supplier: 'Riad Yasmine SARL', amount: 300, invoiceDate: '2026-11-20', invoiceNumber: 'F-118', fileHash: null, ...o });

describe('duplicate rule (MSJ-223)', () => {
  it('same file wins over everything', () => {
    expect(duplicateReason(inv({ fileHash: 'ab', supplier: 'X' }), inv({ fileHash: 'ab' }))).toBe('same_file');
  });
  it('same invoice number from a similar supplier, ignoring case and spaces', () => {
    expect(duplicateReason(inv({ invoiceNumber: ' f-118 ', amount: 1, supplier: 'RIAD YASMINE' }), inv({}))).toBe('same_number');
    expect(duplicateReason(inv({ invoiceNumber: 'F-118', amount: 1, supplier: 'Atlas Bus' }), inv({}))).toBeNull();
  });
  it('same supplier, amount and date', () => {
    expect(duplicateReason(inv({ invoiceNumber: null }), inv({ invoiceNumber: 'other' }))).toBe('same_amount_date');
    expect(duplicateReason(inv({ invoiceNumber: null, invoiceDate: '2026-11-21' }), inv({ invoiceNumber: 'other' }))).toBeNull();
  });
  it('flags the later of two look-alikes, pointing at the earlier one', () => {
    const rows = [
      { id: 'b', createdAt: '2026-11-21', ...inv({}) },
      { id: 'a', createdAt: '2026-11-20', ...inv({}) },
      { id: 'c', createdAt: '2026-11-22', ...inv({ supplier: 'Atlas Bus', invoiceNumber: 'Z' }) },
    ];
    expect(Object.fromEntries(flagDuplicates(rows))).toEqual({ b: { of: 'a', reason: 'same_number' } });
  });
  it('hashes the same bytes to the same SHA-256', async () => {
    const a = await sha256Hex(new TextEncoder().encode('invoice').buffer);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await sha256Hex(new TextEncoder().encode('invoice').buffer)).toBe(a);
    expect(await sha256Hex(new TextEncoder().encode('invoice2').buffer)).not.toBe(a);
  });
});
