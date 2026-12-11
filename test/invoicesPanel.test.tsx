import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { InvoicesPanel } from '../components/business/InvoicesPanel';
import { NewExpenseModal } from '../components/NewExpenseModal';
import { invoiceApi, spendApi, type SupplierInvoice } from '../services/businessService';
import { axeViolations } from './axeHelper';
import type { User } from '../types';

vi.mock('../services/telemetry', () => ({ reportError: vi.fn(), track: vi.fn() }));
vi.mock('../services/supabaseClient', () => ({ supabase: {}, unwrap: (r: any) => r.data }));

const staff: User = { id: 'e1', email: 'e@x.ma', name: 'Eve', role: 'employee', companyId: 'co1' };
const manager: User = { id: 'm1', email: 'm@x.ma', name: 'Mo', role: 'employee', companyId: 'co1' };
const inv = (o: Partial<SupplierInvoice>): SupplierInvoice => ({
  id: 'i1', supplier: 'Atlas Bus', invoiceNumber: 'F-1', amount: 4200, currency: 'MAD', taxAmount: 700, invoiceDate: '2026-11-21', dueDate: null,
  filePath: null, fileHash: null, bookingId: null, status: 'pending', approvalStep: 'manager', approverId: 'm1', submittedBy: 'e1', createdAt: '2026-11-21T10:00:00Z', ...o,
});

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(invoiceApi, 'list').mockResolvedValue([inv({})]);
});

const fill = () => {
  fireEvent.change(screen.getByLabelText('Supplier'), { target: { value: 'Atlas Bus' } });
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '4200' } });
};

describe('InvoicesPanel (MSJ-223)', () => {
  it('warns about a likely duplicate before saving, and still lets the person send it', async () => {
    vi.spyOn(invoiceApi, 'findDuplicates').mockResolvedValue([{ id: 'i1', supplier: 'Atlas Bus', amount: 4200, currency: 'MAD', date: '2026-11-21', status: 'pending', reason: 'same_amount_date' }]);
    const submit = vi.spyOn(invoiceApi, 'submit').mockResolvedValue(inv({ id: 'i2' }));
    render(<InvoicesPanel user={staff} />);
    await screen.findAllByText(/Atlas Bus/);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('This looks like an invoice already entered');
    expect(alert).toHaveTextContent('same supplier, amount and date');
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'It is a different invoice: send anyway' }));
    await waitFor(() => expect(submit).toHaveBeenCalled());
    expect(await screen.findByText('Invoice from Atlas Bus sent for approval.')).toBeInTheDocument();
  });

  it('a colleague\'s invoice warns without its status (the database hides its details, MSJ-371)', async () => {
    vi.spyOn(invoiceApi, 'findDuplicates').mockResolvedValue([{ id: 'i9', supplier: 'Atlas Bus', amount: 4200, currency: 'MAD', date: '2026-11-21', status: null, reason: 'same_number' }]);
    render(<InvoicesPanel user={staff} />);
    await screen.findAllByText(/Atlas Bus/);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('same invoice number');
    expect(alert).toHaveTextContent('entered by a colleague');
  });

  it('sends straight away when nothing looks the same; VAT above the amount is stopped', async () => {
    vi.spyOn(invoiceApi, 'findDuplicates').mockResolvedValue([]);
    const submit = vi.spyOn(invoiceApi, 'submit').mockResolvedValue(inv({ id: 'i3', supplier: 'Riad' }));
    render(<InvoicesPanel user={staff} />);
    await screen.findAllByText(/Atlas Bus/);
    fill();
    fireEvent.change(screen.getByLabelText(/VAT included/), { target: { value: '5000' } });
    expect(screen.getByText('VAT cannot be more than the amount.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send for approval' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/VAT included/), { target: { value: '700' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
    await waitFor(() => expect(submit).toHaveBeenCalledWith('co1', expect.objectContaining({ supplier: 'Atlas Bus', amount: 4200, taxAmount: 700 }), null, null));
  });

  it('the approver sees it waiting and learns where it goes next', async () => {
    const decide = vi.spyOn(invoiceApi, 'decide').mockResolvedValue('pending/finance');
    render(<InvoicesPanel user={manager} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(decide).toHaveBeenCalledWith('i1', true));
    expect(await screen.findByText('Approved. It now goes to finance.')).toBeInTheDocument();
  });

  it('the submitter cannot decide their own invoice (no buttons)', async () => {
    render(<InvoicesPanel user={staff} />);
    await screen.findAllByText(/Atlas Bus/);
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.getByText('Waiting for the manager')).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<InvoicesPanel user={manager} />);
    await screen.findByRole('button', { name: 'Approve' });
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('NewExpenseModal duplicate warning (MSJ-223)', () => {
  it('asks before saving a claim that looks like one I already have', async () => {
    vi.spyOn(spendApi, 'listCostCentresSafe').mockResolvedValue([]);
    vi.spyOn(invoiceApi, 'findDuplicateExpenses').mockResolvedValue([{ id: 'x', supplier: 'Cafe Clock', amount: 120, currency: 'MAD', date: '2026-11-22', status: 'pending', reason: 'same_amount_date' }]);
    const onSubmit = vi.fn();
    const { container } = render(<NewExpenseModal isOpen onClose={() => {}} onSubmit={onSubmit} />);
    fireEvent.change(container.querySelector('input[type=number]')!, { target: { value: '120' } });
    fireEvent.change(screen.getByPlaceholderText('e.g., Cafe de Paris'), { target: { value: 'Cafe Clock' } });
    fireEvent.change(screen.getByPlaceholderText(/Explain the business purpose/), { target: { value: 'Client lunch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Expense' }));
    expect(await screen.findByText('You already have a similar claim')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'It is different: save anyway' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ amount: 120, merchant: 'Cafe Clock' })));
  });
});

describe('Invoice reading with AI (MSJ-224)', () => {
  it('is not offered while the AI is switched off (site default)', async () => {
    vi.spyOn(invoiceApi, 'list').mockResolvedValue([]);
    const { container } = render(<InvoicesPanel user={staff} />);
    await screen.findByRole('button', { name: 'Send for approval' });
    const pdf = new File(['%PDF'], 'f.pdf', { type: 'application/pdf' });
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [pdf] } });
    expect(screen.queryByRole('button', { name: 'Read the invoice with AI' })).toBeNull();
  });
});
