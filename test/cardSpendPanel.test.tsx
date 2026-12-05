import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CardSpendPanel } from '../components/business/CardSpendPanel';
import { cardApi } from '../services/businessService';
import { axeViolations } from './axeHelper';
import type { User } from '../types';

vi.mock('../services/telemetry', () => ({ reportError: vi.fn(), track: vi.fn() }));
vi.mock('../services/supabaseClient', () => ({ supabase: {}, unwrap: (r: any) => r.data }));

const finance: User = { id: 'f1', email: 'f@x.ma', name: 'Fiona', role: 'finance_manager', companyId: 'co1' };
const holder: User = { id: 'e1', email: 'e@x.ma', name: 'Eve', role: 'employee', companyId: 'co1' };
const old = new Date(Date.now() - 20 * 86_400_000).toISOString().slice(0, 10);

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(cardApi, 'listCards').mockResolvedValue([{ id: 'c1', lastFour: '4417', holderId: 'e1', holderName: 'Eve', status: 'frozen', receiptBlocked: true }]);
  vi.spyOn(cardApi, 'listTransactions').mockResolvedValue([
    { id: 't1', cardId: 'c1', amount: 980, currency: 'MAD', merchant: 'Riad Yasmine', date: old, expenseId: null, hasReceipt: false },
    { id: 't2', cardId: 'c1', amount: 240, currency: 'MAD', merchant: 'Cafe Atlas', date: old, expenseId: 'e9', hasReceipt: true },
  ]);
  vi.spyOn(cardApi, 'getBlockDays').mockResolvedValue(7);
});

describe('CardSpendPanel (MSJ-220)', () => {
  it('cardholder: says the card is paused, why, and how to fix it; shows each charge state', async () => {
    render(<CardSpendPanel user={holder} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Card •••• 4417 is paused until the missing receipts are added.');
    expect(screen.getByText(/Add each charge as an expense with its receipt photo/)).toBeInTheDocument();
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    expect(screen.getByText('Claim and receipt in')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add a card charge' })).toBeNull();
  });

  it('finance: adding a charge reports whether it matched a claim', async () => {
    const add = vi.spyOn(cardApi, 'addTransaction').mockResolvedValue(
      { id: 't3', cardId: 'c1', amount: 120, currency: 'MAD', merchant: 'Petit Taxi', date: old, expenseId: 'e5', hasReceipt: false });
    render(<CardSpendPanel user={finance} />);
    const submit = await screen.findByRole('button', { name: 'Add a card charge' });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Merchant'), { target: { value: 'Petit Taxi' } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '120' } });
    fireEvent.click(submit);
    await waitFor(() => expect(add).toHaveBeenCalledWith(expect.objectContaining({ cardId: 'c1', amount: 120, currency: 'MAD', merchant: 'Petit Taxi' })));
    expect(await screen.findByText('Charge saved and matched to a claim.')).toBeInTheDocument();
  });

  it('finance: a statement with a full card number is refused before anything is saved', async () => {
    const add = vi.spyOn(cardApi, 'addTransaction');
    const { container } = render(<CardSpendPanel user={finance} />);
    await screen.findByRole('button', { name: 'Add a card charge' });
    const file = new File(['last4,date,amount,currency,merchant\n4111111111111111,2026-11-10,240,MAD,Cafe'], 's.csv', { type: 'text/csv' });
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
    expect(await screen.findByText(/File refused: it contains what looks like a full card number/)).toBeInTheDocument();
    expect(add).not.toHaveBeenCalled();
  });

  it('finance: saving the rule names the new rule', async () => {
    const save = vi.spyOn(cardApi, 'setBlockDays').mockResolvedValue();
    render(<CardSpendPanel user={finance} />);
    const select = await screen.findByLabelText('Pause after');
    const btn = screen.getByRole('button', { name: 'Save' });
    expect(btn).toBeDisabled(); // nothing changed yet
    fireEvent.change(select, { target: { value: '' } });
    fireEvent.click(btn);
    await waitFor(() => expect(save).toHaveBeenCalledWith('co1', null));
    expect(await screen.findByText('Saved: Never pause.')).toBeInTheDocument();
  });

  it('has no axe violations (finance view)', async () => {
    const { container } = render(<CardSpendPanel user={finance} />);
    await screen.findByRole('button', { name: 'Add a card charge' });
    expect(await axeViolations(container)).toEqual([]);
  });
});
