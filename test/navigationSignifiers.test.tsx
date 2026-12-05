import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { ScrollStrip } from '../components/molecules/ScrollStrip';
import { TripBar } from '../components/molecules/TripBar';

// jsdom has no layout: give the strip a size so it overflows (or not).
function sizeStrip(scrollWidth: number, clientWidth: number) {
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get() { return this.dataset?.testWide ? scrollWidth : 0; } });
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return this.dataset?.testWide ? clientWidth : 0; } });
}

const Strip: React.FC = () => (
  <ScrollStrip label="Explore sections">
    {['Overview', 'City Guides', 'Riads', 'Sahara Treks', 'Events', 'Food'].map((n) => <button key={n}>{n}</button>)}
  </ScrollStrip>
);

const mark = () => {
  const row = screen.getByRole('group', { name: 'Explore sections' });
  row.dataset.testWide = '1';
  return row;
};

describe('navigation signifiers (MSJ-309)', () => {
  beforeEach(() => { (Element.prototype as any).scrollBy = vi.fn(); });

  it('a strip that overflows shows a "Show more" arrow that scrolls about one screen', () => {
    sizeStrip(900, 390);
    render(<Strip />);
    const row = mark();
    act(() => { window.dispatchEvent(new Event('resize')); });
    const next = screen.getByRole('button', { name: 'Show more' });
    fireEvent.click(next);
    expect((row as any).scrollBy).toHaveBeenCalledWith(expect.objectContaining({ left: 390 * 0.8 }));
  });

  it('a strip that fits shows no arrow', () => {
    sizeStrip(300, 390);
    render(<Strip />);
    mark();
    act(() => { window.dispatchEvent(new Event('resize')); });
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show previous' })).toBeNull();
  });

  it('every strip item stays a reachable button', () => {
    sizeStrip(900, 390);
    render(<Strip />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(expect.arrayContaining(['Overview', 'Food']));
  });

  it('the trip bar tells the assistant button to make room', () => {
    const seen: boolean[] = [];
    const on = (e: Event) => seen.push((e as CustomEvent<boolean>).detail);
    window.addEventListener('mat:tripbar', on);
    const { rerender, unmount } = render(<TripBar count={0} onSeeRoute={() => {}} />);
    rerender(<TripBar count={2} onSeeRoute={() => {}} />);
    unmount();
    window.removeEventListener('mat:tripbar', on);
    expect(seen).toEqual([false, false, true, false]);
  });
});
