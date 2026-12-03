import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ApprovalInbox, swipeOutcome, SWIPE_THRESHOLD_PX } from '../components/ApprovalInbox';
import { dataService } from '../services/dataService';
import type { Expense, User } from '../types';

vi.mock('../services/telemetry', () => ({ reportError: vi.fn(), track: vi.fn() }));
vi.mock('../services/dataService', () => ({
  dataService: {
    getApprovalQueue: vi.fn(),
    decideExpenses: vi.fn(),
    getApprovalLimit: vi.fn(async () => 500),
    getCompanyApprovers: vi.fn(async () => []),
    setApprovalManager: vi.fn(),
    saveApprovalLimit: vi.fn(),
  },
}));

const claim = (over: Partial<Expense>): Expense => ({
  id: 'c1', userId: 'u1', amount: 200, currency: 'MAD', category: 'Meals', date: '2026-11-01',
  merchant: 'Cafe A', status: 'pending', isCompliant: true, taxAmount: 0,
  approvalPath: 'manager', approvalStep: 'manager', approverId: 'm1', ...over,
});

const manager: User = { id: 'm1', email: 'm@x.ma', name: 'Mo', role: 'user', companyId: 'co1' };
const finance: User = { id: 'f1', email: 'f@x.ma', name: 'Fiona', role: 'finance_manager', companyId: 'co1' };

describe('swipeOutcome', () => {
  it('approves on a long drag to the right and rejects on a long drag to the left', () => {
    expect(swipeOutcome(SWIPE_THRESHOLD_PX)).toBe('approve');
    expect(swipeOutcome(400)).toBe('approve');
    expect(swipeOutcome(-SWIPE_THRESHOLD_PX)).toBe('reject');
    expect(swipeOutcome(-400)).toBe('reject');
  });
  it('ignores short drags, so scrolling and taps never decide a claim', () => {
    expect(swipeOutcome(0)).toBeNull();
    expect(swipeOutcome(SWIPE_THRESHOLD_PX - 1)).toBeNull();
    expect(swipeOutcome(-(SWIPE_THRESHOLD_PX - 1))).toBeNull();
  });
});

describe('ApprovalInbox', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing for a person with no claims to decide', async () => {
    vi.mocked(dataService.getApprovalQueue).mockResolvedValue([]);
    const { container } = render(<ApprovalInbox user={manager} />);
    await waitFor(() => expect(dataService.getApprovalQueue).toHaveBeenCalled());
    expect(container.querySelector('section')).toBeNull();
  });

  it('lists the claims waiting for the signed-in person with their stage', async () => {
    vi.mocked(dataService.getApprovalQueue).mockResolvedValue([
      claim({ id: 'c1', merchant: 'Cafe A' }),
      claim({ id: 'c2', merchant: 'Riad B', approvalPath: 'manager_finance', amount: 800 }),
    ]);
    render(<ApprovalInbox user={manager} />);
    expect(await screen.findByText('Cafe A')).toBeDefined();
    expect(screen.getByText('Riad B')).toBeDefined();
    expect(screen.getByText('2 waiting for you')).toBeDefined();
    expect(screen.getByText('Your approval, then finance')).toBeDefined();
  });

  it('approves one claim with its button and reports the decision', async () => {
    vi.mocked(dataService.getApprovalQueue)
      .mockResolvedValueOnce([claim({ id: 'c1', merchant: 'Cafe A' })])
      .mockResolvedValueOnce([]);
    vi.mocked(dataService.decideExpenses).mockResolvedValue({ decided: 1, skipped: 0 });
    const notify = vi.fn();
    render(<ApprovalInbox user={manager} onShowNotification={notify} />);
    fireEvent.click(await screen.findByRole('button', { name: /^Approve$/ }));
    await waitFor(() => expect(dataService.decideExpenses).toHaveBeenCalledWith(['c1'], true));
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Approved 1 claim.', 'success'));
  });

  it('rejects the selected claims in bulk and says how many were skipped', async () => {
    vi.mocked(dataService.getApprovalQueue)
      .mockResolvedValueOnce([claim({ id: 'c1', merchant: 'Cafe A' }), claim({ id: 'c2', merchant: 'Riad B' })])
      .mockResolvedValueOnce([]);
    vi.mocked(dataService.decideExpenses).mockResolvedValue({ decided: 1, skipped: 1 });
    const notify = vi.fn();
    render(<ApprovalInbox user={manager} onShowNotification={notify} />);
    fireEvent.click(await screen.findByLabelText('Select the claim at Cafe A'));
    fireEvent.click(screen.getByRole('button', { name: 'Reject selected' }));
    await waitFor(() => expect(dataService.decideExpenses).toHaveBeenCalledWith(['c1'], false));
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Rejected 1 claim. 1 skipped: not yours to decide now.', 'success'));
  });

  it('select all picks every claim for a bulk decision', async () => {
    vi.mocked(dataService.getApprovalQueue).mockResolvedValue([claim({ id: 'c1' }), claim({ id: 'c2', merchant: 'Riad B' })]);
    render(<ApprovalInbox user={manager} />);
    fireEvent.click(await screen.findByLabelText('Select all'));
    expect(screen.getByText('2 selected')).toBeDefined();
  });

  it('keeps a finance manager on the page with the rules panel, even with an empty queue', async () => {
    vi.mocked(dataService.getApprovalQueue).mockResolvedValue([]);
    render(<ApprovalInbox user={finance} />);
    expect(await screen.findByText('No claims are waiting for a decision.')).toBeDefined();
    expect(screen.getByText('Approval rules and approvers')).toBeDefined();
  });

  it('a long swipe right approves the claim, a long swipe left rejects it, and a short drag does nothing', async () => {
    vi.mocked(dataService.getApprovalQueue).mockResolvedValue([claim({ id: 'c1', merchant: 'Cafe A' })]);
    vi.mocked(dataService.decideExpenses).mockResolvedValue({ decided: 1, skipped: 0 });
    render(<ApprovalInbox user={manager} />);
    const card = (await screen.findByText('Cafe A')).closest('div[aria-describedby]') as HTMLElement;

    const swipe = (from: number, to: number) => {
      fireEvent.pointerDown(card, { clientX: from, pointerId: 1, button: 0 });
      fireEvent.pointerMove(card, { clientX: to, pointerId: 1 });
      fireEvent.pointerUp(card, { clientX: to, pointerId: 1 });
    };

    swipe(100, 110); // a tap-sized drag
    expect(dataService.decideExpenses).not.toHaveBeenCalled();

    swipe(100, 100 + SWIPE_THRESHOLD_PX + 20);
    await waitFor(() => expect(dataService.decideExpenses).toHaveBeenCalledWith(['c1'], true));

    vi.mocked(dataService.decideExpenses).mockClear();
    swipe(300, 300 - SWIPE_THRESHOLD_PX - 20);
    await waitFor(() => expect(dataService.decideExpenses).toHaveBeenCalledWith(['c1'], false));
  });

  it('reports a failed decision instead of failing silently', async () => {
    vi.mocked(dataService.getApprovalQueue).mockResolvedValue([claim({ id: 'c1' })]);
    vi.mocked(dataService.decideExpenses).mockRejectedValue(new Error('You cannot decide this claim'));
    const notify = vi.fn();
    render(<ApprovalInbox user={manager} onShowNotification={notify} />);
    fireEvent.click(await screen.findByRole('button', { name: /^Reject$/ }));
    await waitFor(() => expect(notify).toHaveBeenCalledWith('You cannot decide this claim', 'error'));
  });
});

describe('ApprovalInbox accessibility', () => {
  it('has no axe violations (colour contrast is checked in the browser e2e, not in jsdom)', async () => {
    const axe = (await import('axe-core')).default;
    vi.mocked(dataService.getApprovalQueue).mockResolvedValue([
      claim({ id: 'c1', merchant: 'Cafe A' }),
      claim({ id: 'c2', merchant: 'Riad B', approvalPath: 'manager_finance', approvalStep: 'manager' }),
    ]);
    const { container } = render(<ApprovalInbox user={manager} />);
    await screen.findByText('Cafe A');
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.passes.length).toBeGreaterThan(5); // axe actually ran its rules
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
