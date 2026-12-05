import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const uploadReceipt = vi.fn();
const parseReceipt = vi.fn();
vi.mock('../services/dataService', () => ({ dataService: { uploadReceipt: (f: File) => uploadReceipt(f) } }));
vi.mock('../services/aiService', () => ({ aiService: { parseReceipt: (f: File) => parseReceipt(f), summarize: vi.fn() } }));
// MSJ-224: the AI switch decides whether a receipt is sent for reading; each test sets it.
const flags = vi.hoisted(() => ({ ai: true }));
vi.mock('../services/brand', async (orig) => ({ ...(await orig<typeof import('../services/brand')>()), get AI_ENABLED() { return flags.ai; } }));
vi.mock('framer-motion', () => ({
  motion: { div: ({ children, className }: any) => <div className={className}>{children}</div> },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

import { NewExpenseModal } from '../components/NewExpenseModal';
import { AiError } from '../services/aiClient';

const photo = (size = 1000, type = 'image/jpeg') => new File([new Uint8Array(size)], 'r.jpg', { type });
const upload = (container: HTMLElement, file: File) =>
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });

describe('NewExpenseModal receipt scanning', () => {
  beforeEach(() => { uploadReceipt.mockReset(); parseReceipt.mockReset(); flags.ai = true; });

  it('with the AI switched off, attaches the receipt, never sends it for reading, and promises nothing (MSJ-224)', async () => {
    flags.ai = false;
    uploadReceipt.mockResolvedValue('u1/abc.jpg');
    const { container } = render(<NewExpenseModal isOpen onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByText('Attach the receipt photo')).toBeDefined();
    expect(screen.queryByText(/AI/)).toBeNull();
    upload(container, photo());
    await waitFor(() => expect(screen.getByText('Receipt attached (tap to replace)')).toBeDefined());
    expect(parseReceipt).not.toHaveBeenCalled();
  });

  it('keeps the receipt date and says the AI filled the form, leaving unread fields empty (MSJ-224)', async () => {
    uploadReceipt.mockResolvedValue('u1/abc.jpg');
    parseReceipt.mockResolvedValue({ merchant: 'Riad Yasmine', date: '2026-11-20', total: null, currency: 'MAD', tax: null, category: 'Hotel', invoiceNumber: null, supplierIce: null });
    const { container } = render(<NewExpenseModal isOpen onClose={vi.fn()} onSubmit={vi.fn()} />);
    upload(container, photo());
    expect(await screen.findByText(/Filled in by AI from the receipt\. Check each field/)).toBeDefined();
    expect(screen.getByText(/Some details could not be read clearly/)).toBeDefined();
    expect(screen.getByDisplayValue('2026-11-20')).toBeDefined();
    expect((container.querySelector('input[type=number]') as HTMLInputElement).value).toBe('');
  });

  it('stores the receipt, pre-fills the form and submits the receipt path and tax', async () => {
    uploadReceipt.mockResolvedValue('u1/abc.jpg');
    parseReceipt.mockResolvedValue({ merchant: 'Café Clock', date: '2026-11-30', total: 180, currency: 'MAD', tax: 18, category: 'Meal' });
    const onSubmit = vi.fn();
    const notify = vi.fn();
    const { container } = render(<NewExpenseModal isOpen onClose={vi.fn()} onSubmit={onSubmit} onShowNotification={notify} />);
    upload(container, photo());
    await waitFor(() => expect(screen.getByDisplayValue('Café Clock')).toBeDefined());
    expect(screen.getByDisplayValue('180')).toBeDefined();
    fireEvent.submit(container.querySelector('form')!);
    // MSJ-223: the form first checks for a similar claim (none here), then submits.
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ amount: 180, merchant: 'Café Clock', category: 'Meals', taxAmount: 18, receiptUrl: 'u1/abc.jpg', date: '2026-11-30' })));
  });

  it('keeps manual entry when the AI is unavailable', async () => {
    uploadReceipt.mockResolvedValue('u1/abc.jpg');
    parseReceipt.mockRejectedValue(new AiError('not_configured'));
    const notify = vi.fn();
    const { container } = render(<NewExpenseModal isOpen onClose={vi.fn()} onSubmit={vi.fn()} onShowNotification={notify} />);
    upload(container, photo());
    await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.stringMatching(/enter the details/), 'info'));
  });

  it('rejects files over 5 MB without uploading', async () => {
    const notify = vi.fn();
    const { container } = render(<NewExpenseModal isOpen onClose={vi.fn()} onSubmit={vi.fn()} onShowNotification={notify} />);
    upload(container, photo(6 * 1024 * 1024));
    expect(notify).toHaveBeenCalledWith(expect.stringMatching(/under 5 MB/), 'error');
    expect(uploadReceipt).not.toHaveBeenCalled();
  });
});
