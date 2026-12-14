import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { ShareButton, shareLink } from '../components/molecules/ShareButton';
import { OfficialAccounts } from '../components/atoms/OfficialAccounts';
import { OFFICIAL_ACCOUNTS, shareUrl } from '../config/social';
import { axeViolations } from './axeHelper';

// MSJ-203: share buttons (Web Share API, clipboard fallback) and the official-accounts row.
const nav = navigator as Navigator & { share?: unknown; clipboard?: unknown };
const setNav = (share: unknown, clipboard: unknown) => {
  Object.defineProperty(nav, 'share', { value: share, configurable: true, writable: true });
  Object.defineProperty(nav, 'clipboard', { value: clipboard, configurable: true, writable: true });
};
afterEach(() => { cleanup(); setNav(undefined, undefined); vi.restoreAllMocks(); });

describe('MSJ-203 shareLink', () => {
  it('uses navigator.share with the absolute public URL when the browser has it', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    setNav(share, { writeText });
    const res = await shareLink({ url: shareUrl('/guides/x'), title: 'X', text: 'About X' });
    expect(res).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'X', text: 'About X', url: 'https://moroccoaitour.com/guides/x' });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('falls back to copying the link when there is no share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNav(undefined, { writeText });
    expect(await shareLink({ url: 'https://moroccoaitour.com/destinations/fes', title: 'Fès' })).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('https://moroccoaitour.com/destinations/fes');
  });

  it('copies the link when the share sheet refuses, and does nothing when the visitor closes it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNav(vi.fn().mockRejectedValue(Object.assign(new Error('no'), { name: 'NotAllowedError' })), { writeText });
    expect(await shareLink({ url: 'https://moroccoaitour.com/', title: 'Home' })).toBe('copied');
    writeText.mockClear();
    setNav(vi.fn().mockRejectedValue(Object.assign(new Error('closed'), { name: 'AbortError' })), { writeText });
    expect(await shareLink({ url: 'https://moroccoaitour.com/', title: 'Home' })).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('reports failure when neither works', async () => {
    setNav(undefined, undefined);
    expect(await shareLink({ url: 'https://moroccoaitour.com/', title: 'Home' })).toBe('failed');
    setNav(undefined, { writeText: vi.fn().mockRejectedValue(new Error('denied')) });
    expect(await shareLink({ url: 'https://moroccoaitour.com/', title: 'Home' })).toBe('failed');
  });
});

describe('MSJ-203 ShareButton', () => {
  it('opens the share sheet from the button (44px, labelled with what is shared) and passes axe', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setNav(share, undefined);
    const { container } = render(<ShareButton path="/destinations/fes" title="Fès" text="Old medina" />);
    const btn = screen.getByRole('button', { name: 'Share: Fès' });
    expect(btn.className).toMatch(/min-h-\[44px\]/);
    fireEvent.click(btn);
    await waitFor(() => expect(share).toHaveBeenCalledWith({ title: 'Fès', text: 'Old medina', url: 'https://moroccoaitour.com/destinations/fes' }));
    expect(await screen.findByText('Shared.')).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('shows a visible "Link copied" status after the clipboard fallback', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNav(undefined, { writeText });
    render(<ShareButton path="/planner?cities=fes,marrakech" title="Fès, Marrakech" label="share.route" />);
    fireEvent.click(screen.getByRole('button', { name: 'Share this route: Fès, Marrakech' }));
    const status = await screen.findByRole('status');
    await waitFor(() => expect(status).toHaveTextContent('Link copied.'));
    expect(writeText).toHaveBeenCalledWith('https://moroccoaitour.com/planner?cities=fes,marrakech');
    expect(status.className).not.toMatch(/sr-only/);
  });

  it('shows the link in a box to copy by hand when the device can neither share nor copy', async () => {
    setNav(undefined, undefined);
    render(<ShareButton path="/guides/x" title="X" />);
    fireEvent.click(screen.getByRole('button', { name: 'Share: X' }));
    expect(await screen.findByLabelText('Link to share')).toHaveValue('https://moroccoaitour.com/guides/x');
    expect(screen.getByRole('status')).toHaveTextContent('could not share or copy');
  });
});

describe('MSJ-203 official accounts and no third-party script', () => {
  it('renders nothing while no official handle is configured, and only https links once given', () => {
    expect(OFFICIAL_ACCOUNTS).toEqual([]); // the owner has not given the handles: none may be invented
    const { container } = render(<OfficialAccounts />);
    expect(container).toBeEmptyDOMElement();
    render(<OfficialAccounts accounts={[{ network: 'Example', url: 'https://example.org/us' }]} />);
    expect(screen.getByRole('link', { name: 'Example' })).toHaveAttribute('href', 'https://example.org/us');
  });

  it('adds no share widget script and leaves the CSP alone', () => {
    const src = readFileSync('components/molecules/ShareButton.tsx', 'utf8');
    expect(src).not.toMatch(/<script|addthis|sharethis|connect\.facebook|platform\.twitter|createElement\('script'\)/i);
    for (const f of ['firebase.json', 'vercel.json']) {
      const cfg = readFileSync(f, 'utf8');
      expect(cfg).not.toMatch(/facebook\.net|twitter\.com|addthis|sharethis/i);
    }
  });
});
