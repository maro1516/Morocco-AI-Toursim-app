import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { VatLine } from '../services/vat';

// MSJ-34: the VAT report shows only what the database returns; no sample figures.
const getVatLines = vi.fn();
vi.mock('../services/dataService', () => ({ dataService: { getVatLines: () => getVatLines() } }));
vi.mock('../services/telemetry', () => ({ reportError: vi.fn() }));
const { VatRecovery } = await import('../components/VatRecovery');
const { periodOptions } = await import('../services/vat');

const thisPeriodDate = () => {
  const p = periodOptions()[0]; // current quarter, e.g. 2026-Q4
  const [y, q] = p.split('-Q').map(Number);
  return `${y}-${String((q - 1) * 3 + 1).padStart(2, '0')}-05`;
};
const line = (over: Partial<VatLine>): VatLine => ({
  id: crypto.randomUUID(), userId: 'u', date: thisPeriodDate(), merchant: 'Shop', category: 'Other', amount: 120,
  currency: 'MAD', status: 'approved', supplierIce: '001234567000089', rate: 20, vat: 20, vatFromReceipt: false,
  deductible: true, reason: 'Deductible (CGI art. 98)', noRule: false, ...over,
});

describe('VatRecovery (VAT report)', () => {
  beforeEach(() => getVatLines.mockReset());

  it('shows the real totals and the reason for each line', async () => {
    getVatLines.mockResolvedValue([
      line({ merchant: 'Office supplies' }),
      line({ merchant: 'Riad Stay', category: 'Accommodation', amount: 1100, rate: 10, vat: 100, deductible: false, reason: 'Excluded from deduction (CGI art. 106-I)' }),
    ]);
    render(<VatRecovery />);
    expect(await screen.findByText('Office supplies')).toBeDefined();
    expect(screen.getByText('Riad Stay')).toBeDefined();
    expect(screen.getByText(/Excluded from deduction/)).toBeDefined();
    expect(screen.getByText('VAT paid').parentElement?.textContent).toMatch(/120,00/);
    expect(screen.getByText('Deductible').parentElement?.textContent).toMatch(/20,00/);
    expect(screen.queryByText('Nomad Restaurant')).toBeNull(); // old mock data is gone
    expect(getVatLines).toHaveBeenCalledTimes(1);
  });

  it('says so when there are no expenses in the period', async () => {
    getVatLines.mockResolvedValue([]);
    render(<VatRecovery />);
    expect(await screen.findByText(/No expenses in/)).toBeDefined();
    expect((screen.getByRole('button', { name: /Download CSV/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('explains when the database update is not applied yet', async () => {
    getVatLines.mockRejectedValueOnce(new Error("Could not find the table 'public.vat_lines' in the schema cache (PGRST205)"));
    render(<VatRecovery />);
    expect(await screen.findByText(/not switched on yet/)).toBeDefined();
  });

  it('shows an error with a retry, never a silent fallback', async () => {
    getVatLines.mockRejectedValueOnce(new Error('network down')).mockResolvedValueOnce([line({ merchant: 'After retry' })]);
    render(<VatRecovery />);
    fireEvent.click(await screen.findByRole('button', { name: /Try again/i }));
    expect(await screen.findByText('After retry')).toBeDefined();
  });
});
