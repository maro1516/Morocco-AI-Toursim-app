import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const uploadReceipt = vi.fn();
const parseReceipt = vi.fn();
vi.mock('../services/dataService', () => ({ dataService: { uploadReceipt: (f: File) => uploadReceipt(f) } }));
vi.mock('../services/aiService', () => ({ aiService: { parseReceipt: (f: File) => parseReceipt(f), summarize: vi.fn() } }));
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
  beforeEach(() => { uploadReceipt.mockReset(); parseReceipt.mockReset(); });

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
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ amount: 180, merchant: 'Café Clock', category: 'Meals', taxAmount: 18, receiptUrl: 'u1/abc.jpg' })));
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
