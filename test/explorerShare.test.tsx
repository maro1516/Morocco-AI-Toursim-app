import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import type { ExplorerData } from '../hooks/useExplorerData';
import { explorerRank, type ExplorerInput } from '../services/explorer';
import { setLang } from '../services/i18n';
import { axeViolations } from './axeHelper';

const draw = vi.fn();
vi.mock('../services/explorerCard', async (orig) => ({ ...(await orig<typeof import('../services/explorerCard')>()), drawExplorerCard: (...a: unknown[]) => draw(...a) }));
import { ExplorerShare } from '../components/ExplorerShare';

const base: ExplorerInput = { regionsVisited: ['R0', 'R1'], totalRegions: 12, placeIds: ['fes-02', 'chf-03'], hasPlanned: true, hasSaharaPack: false };
const stamps = [
  { id: 'a', kind: 'region' as const, label: 'A', emoji: '🕌', unlocked: true },
  { id: 'b', kind: 'region' as const, label: 'B', emoji: '🏺', unlocked: true },
  { id: 'c', kind: 'region' as const, label: 'C', emoji: '💙', unlocked: false },
];
const data = (o: Partial<ExplorerInput> = {}, status: ExplorerData['status'] = 'ready'): ExplorerData => {
  const input = { ...base, ...o };
  return { stamps, placeIds: input.placeIds, input, rank: explorerRank(input), status, citiesReady: true };
};

beforeEach(() => {
  draw.mockReset().mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
  Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:preview'), revokeObjectURL: vi.fn() });
});
afterEach(() => { cleanup(); setLang('en'); vi.restoreAllMocks(); });

describe('MSJ-357 ExplorerShare', () => {
  it('is hidden until there is a rank, and while stamps are loading', () => {
    const { container, rerender } = render(<ExplorerShare data={data({ regionsVisited: [], placeIds: [], hasPlanned: false })} name="Amina" />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ExplorerShare data={data({}, 'loading')} name="Amina" />);
    expect(container).toBeEmptyDOMElement();
    expect(draw).not.toHaveBeenCalled();
  });

  it('shows a preview with a text alternative, a 44px+ share button and passes axe', async () => {
    const { container } = render(<ExplorerShare data={data()} name="Amina" />);
    expect(screen.getByText('Preparing your image…')).toBeInTheDocument();
    const img = await screen.findByRole('img');
    expect(img.getAttribute('alt')).toContain('2 of 3 stamps');
    const btn = screen.getByRole('button', { name: 'Share image' });
    expect(btn.className).toContain('min-h-[48px]');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('keeps the name off by default and passes it to the card only when ticked; never the email', async () => {
    render(<ExplorerShare data={data()} name="Amina" />);
    await screen.findByRole('img');
    const box = screen.getByRole('checkbox', { name: /Show my name/ });
    expect(box).not.toBeChecked();
    expect(draw.mock.calls.at(-1)![0].name).toBeNull();
    fireEvent.click(box);
    await waitFor(() => expect(draw.mock.calls.at(-1)![0].name).toBe('Amina'));
    expect(JSON.stringify(draw.mock.calls)).not.toContain('@');
  });

  it('has no name checkbox when the account has no name', async () => {
    render(<ExplorerShare data={data()} name={null} />);
    await screen.findByRole('img');
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('shares the image with navigator.share when files can be shared', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { share, canShare: vi.fn(() => true) });
    render(<ExplorerShare data={data()} name="Amina" />);
    await screen.findByRole('img');
    fireEvent.click(screen.getByRole('button', { name: 'Share image' }));
    expect(await screen.findByText('Shared.')).toBeInTheDocument();
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0].files).toHaveLength(1);
  });

  it('downloads the PNG and says so when the browser cannot share files', async () => {
    Object.assign(navigator, { share: undefined, canShare: undefined });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<ExplorerShare data={data()} name="Amina" />);
    await screen.findByRole('img');
    fireEvent.click(screen.getByRole('button', { name: 'Share image' }));
    expect(await screen.findByText(/Image saved to this device/)).toBeInTheDocument();
    expect(click).toHaveBeenCalled();
  });

  it('says when sharing was cancelled', async () => {
    Object.assign(navigator, { canShare: vi.fn(() => true), share: vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' })) });
    render(<ExplorerShare data={data()} name="Amina" />);
    await screen.findByRole('img');
    fireEvent.click(screen.getByRole('button', { name: 'Share image' }));
    expect(await screen.findByText(/Sharing cancelled/)).toBeInTheDocument();
  });

  it('shows an error with a retry when the image cannot be drawn, and recovers', async () => {
    draw.mockRejectedValueOnce(new Error('no canvas'));
    const { container } = render(<ExplorerShare data={data()} name="Amina" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('The image could not be made on this device.');
    // MSJ-358: the Share button stays enabled in the error state and retries the image.
    expect(screen.getByRole('button', { name: 'Share image' })).toBeEnabled();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Share image' }));
    expect(await screen.findByRole('img')).toBeInTheDocument();
  });

  it('draws right-to-left Arabic text and passes axe in FR and AR', async () => {
    for (const lang of ['fr', 'ar'] as const) {
      setLang(lang);
      const { container, unmount } = render(<ExplorerShare data={data()} name="Amina" />);
      await screen.findByRole('img');
      const arg = draw.mock.calls.at(-1)![0];
      expect(arg.rtl).toBe(lang === 'ar');
      expect(arg.stampsLine).toBe(lang === 'ar' ? '2 من 3 أختام' : '2 tampons sur 3');
      expect(await axeViolations(container)).toEqual([]);
      unmount();
    }
  });
});
