import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ExpenseInsights } from '../components/ExpenseInsights';
import { CardsPanel } from '../components/CardsPanel';
import type { Expense, TravelPolicy } from '../types';

const policy: TravelPolicy = { id: 'p', companyId: 'c', maxHotelPricePerNight: 1000, maxFlightPrice: 3000, allowedCategories: ['Hotel', 'Meal', 'Flight', 'Transport'] };
const ex = (p: Partial<Expense>): Expense => ({ id: Math.random().toString(), userId: 'u', amount: 500, currency: 'MAD', category: 'Meals', date: '2026-11-01', merchant: 'Cafe', status: 'approved', isCompliant: true, taxAmount: 0, ...p });
const expenses = [
  ex({ merchant: 'Riad Atlas', category: 'Hotel', amount: 1400, status: 'pending', isCompliant: false }),
  ex({ merchant: 'Lunch', receiptUrl: 'r/1.jpg', taxAmount: 50 }),
  ex({ merchant: 'Taxi', category: 'Transport', amount: 80 }),
];

describe('ExpenseInsights', () => {
  it('values each expense against the policy', () => {
    render(<ExpenseInsights view="valuation" expenses={expenses} policy={policy} />);
    expect(screen.getByText('2 / 3')).toBeTruthy();
    expect(screen.getByText(/400 MAD above the hotel cap of 1000 MAD/)).toBeTruthy();
  });
  it('totals recoverable VAT from receipts only', () => {
    render(<ExpenseInsights view="vat" expenses={expenses} policy={policy} />);
    expect(screen.getByText('50 MAD')).toBeTruthy();
    expect(screen.getByText(/Eligible claims missing a receipt \(1\)/)).toBeTruthy();
  });
  it('lists audit findings for hotels, approvals and receipts', () => {
    render(<ExpenseInsights view="audit" expenses={expenses} policy={policy} />);
    expect(screen.getByText(/Hotel nights above the policy cap \(1\)/)).toBeTruthy();
    expect(screen.getByText(/Approved without a receipt \(1\)/)).toBeTruthy();
  });
  it('explains the empty state', () => {
    render(<ExpenseInsights view="vat" expenses={[]} policy={policy} />);
    expect(screen.getByText(/No expenses yet/)).toBeTruthy();
  });
});

describe('CardsPanel', () => {
  it('shows balances and the freeze action', () => {
    render(<CardsPanel cards={[{ id: 'c', userId: 'u', lastFour: '4242', expiry: '12/28', limit: 5000, spent: 1250, status: 'active' }]} onToggle={() => {}} busyId={null} />);
    expect(screen.getAllByText('3,750 MAD').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Freeze card/ })).toBeTruthy();
  });
  it('explains how cards are issued when there are none', () => {
    render(<CardsPanel cards={[]} onToggle={() => {}} busyId={null} />);
    expect(screen.getByText(/issued by your finance team/)).toBeTruthy();
  });
});
