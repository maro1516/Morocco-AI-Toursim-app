import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, renderHook, act } from '@testing-library/react';
import { ExplorerMoments, SHARE_ID } from '../components/ExplorerMoments';
import { SoundToggle } from '../components/SoundToggle';
import { useMoments } from '../hooks/useMoments';
import { explorerRank, type ExplorerInput } from '../services/explorer';
import type { ExplorerData } from '../hooks/useExplorerData';
import { setLang } from '../services/i18n';
import { SOUND_KEY } from '../services/chime';
import { SEEN_KEY } from '../services/moments';
import { axeViolations } from './axeHelper';
import fs from 'node:fs';

const base: ExplorerInput = { regionsVisited: [], totalRegions: 12, placeIds: [], hasPlanned: false, hasSaharaPack: false };
const data = (o: Partial<ExplorerInput> = {}, status: ExplorerData['status'] = 'ready', citiesReady = true): ExplorerData => {
  const input = { ...base, ...o };
  return { stamps: [], placeIds: input.placeIds, input, rank: explorerRank(input), status, citiesReady };
};
const noop = () => undefined;

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); setLang('en'); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('MSJ-358 rank-up banner', () => {
  it('is an empty live region with nothing to celebrate, and announces the rank-up with a share button and a 44px dismiss', async () => {
    const { container, rerender } = render(<ExplorerMoments moments={{ rankUp: null, quests: [], dismissRank: noop }} />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    const dismiss = vi.fn();
    rerender(<ExplorerMoments moments={{ rankUp: 'medina', quests: [], dismissRank: dismiss }} />);
    expect(screen.getByRole('status')).toHaveTextContent("You're now Medina Wanderer!");
    expect(screen.getByRole('button', { name: 'Share my card' }).className).toContain('min-h-[48px]');
    const x = screen.getByRole('button', { name: 'Dismiss' });
    expect(x.className).toContain('min-h-[44px]');
    expect(x.className).toContain('min-w-[44px]');
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(x);
    expect(dismiss).toHaveBeenCalled();
  });

  it('Share my card scrolls to the share card and moves focus there', () => {
    const target = document.createElement('section');
    target.id = SHARE_ID; target.tabIndex = -1; target.scrollIntoView = vi.fn();
    document.body.appendChild(target);
    render(<ExplorerMoments moments={{ rankUp: 'atlas', quests: [], dismissRank: noop }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Share my card' }));
    expect(target.scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(target);
    target.remove();
  });

  it('announces a finished quest to screen readers', () => {
    render(<ExplorerMoments moments={{ rankUp: null, quests: ['blue-pearl'], dismissRank: noop }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Quest complete: The Blue Pearl.');
  });

  it('works and passes axe in French and Arabic (RTL)', async () => {
    for (const [lang, text] of [['fr', 'Vous êtes maintenant Flâneur de la médina !'], ['ar', 'أنت الآن جوّال المدينة العتيقة!']] as const) {
      setLang(lang);
      const { container, unmount } = render(<ExplorerMoments moments={{ rankUp: 'medina', quests: [], dismissRank: noop }} />);
      expect(screen.getByRole('status')).toHaveTextContent(text);
      expect(await axeViolations(container)).toEqual([]);
      unmount();
    }
  });

  it('prefers-reduced-motion: every animation class is switched off in the stylesheet, the text stays', () => {
    const css = fs.readFileSync('index.css', 'utf8');
    const block = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)', css.indexOf('.stamp-press, .moment-banner')));
    expect(block).toMatch(/\.stamp-press, \.moment-banner, \.moment-badge \{ animation: none; \}/);
    render(<ExplorerMoments moments={{ rankUp: 'medina', quests: [], dismissRank: noop }} />);
    expect(screen.getByRole('status')).toHaveTextContent("You're now Medina Wanderer!");
  });
});

describe('MSJ-358 sound toggle', () => {
  it('is muted by default, 44px+, aria-pressed, remembered, and the tap plays a chime', async () => {
    const start = vi.fn();
    const osc = () => ({ type: '', frequency: { value: 0 }, connect: (n: unknown) => n, start, stop: vi.fn() });
    const param = () => ({ setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), value: 0 });
    class Ctx {
      state = 'running'; currentTime = 0; destination = {};
      resume = vi.fn();
      createOscillator = osc;
      createBiquadFilter = () => ({ type: '', frequency: param(), connect: (n: unknown) => n });
      createGain = () => ({ gain: param(), connect: (n: unknown) => n });
    }
    vi.stubGlobal('AudioContext', Ctx);
    const { container } = render(<SoundToggle />);
    const btn = screen.getByRole('button', { name: 'Celebration chime' });
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    expect(btn.className).toContain('min-h-[44px]');
    expect(localStorage.getItem(SOUND_KEY)).toBeNull();
    expect(start).not.toHaveBeenCalled();
    fireEvent.click(btn);
    expect(btn).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem(SOUND_KEY)).toBe('1');
    expect(start).toHaveBeenCalled();
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(btn);
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    expect(localStorage.getItem(SOUND_KEY)).toBe('0');
    cleanup();
    localStorage.setItem(SOUND_KEY, '1');
    render(<SoundToggle />);
    expect(screen.getByRole('button', { name: 'Celebration chime' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('plays nothing without a sound API, and does not crash', () => {
    vi.stubGlobal('AudioContext', undefined);
    render(<SoundToggle />);
    expect(() => fireEvent.click(screen.getByRole('button', { name: 'Celebration chime' }))).not.toThrow();
  });
});

describe('MSJ-358 useMoments', () => {
  it('records silently on the first visit, shows a rank-up once, and shows nothing while loading', () => {
    const { result, rerender } = renderHook(({ d }) => useMoments(d), { initialProps: { d: data({ regionsVisited: ['A'] }, 'loading') } });
    expect(result.current.rankUp).toBeNull();
    expect(localStorage.getItem(SEEN_KEY)).toBeNull();
    rerender({ d: data({ regionsVisited: ['A'] }) }); // first visit: silent
    expect(result.current.rankUp).toBeNull();
    expect(JSON.parse(localStorage.getItem(SEEN_KEY)!)).toEqual({ rank: 'curious', quests: [] });
    rerender({ d: data({ regionsVisited: ['A', 'B'] }) }); // medina
    expect(result.current.rankUp).toBe('medina');
    act(() => result.current.dismissRank());
    expect(result.current.rankUp).toBeNull();
    rerender({ d: data({ regionsVisited: ['A', 'B'] }) });
    expect(result.current.rankUp).toBeNull();
    cleanup();
    const again = renderHook(() => useMoments(data({ regionsVisited: ['A', 'B'] })));
    expect(again.result.current.rankUp).toBeNull(); // next visit, same device: remembered
  });

  it('lists a quest finished since the last visit', () => {
    localStorage.setItem(SEEN_KEY, JSON.stringify({ rank: 'curious', quests: [] }));
    const { result } = renderHook(() => useMoments(data({ regionsVisited: ['A'], placeIds: ['chf-03'] })));
    expect(result.current.quests).toEqual(['blue-pearl']);
  });
});

describe('MSJ-358 stamp press and quest note', () => {
  it('a stamp unlocked since the last visit is pressed (.stamp-press); the first visit and loading stay quiet', async () => {
    const { PassportStamps } = await import('../components/PassportStamps');
    const stamps = [
      { id: 'a', kind: 'region' as const, label: 'Region A', emoji: '🕌', unlocked: true },
      { id: 'b', kind: 'region' as const, label: 'Region B', emoji: '🏺', unlocked: true },
    ];
    const d = (status: ExplorerData['status'], s = stamps): ExplorerData => ({ ...data(), stamps: s, status });
    const { container, rerender } = render(<PassportStamps data={d('loading')} />);
    expect(localStorage.getItem('mat_stamps_seen_v1')).toBeNull(); // loading: nothing decided
    rerender(<PassportStamps data={d('ready')} />); // first visit: recorded silently
    expect(container.querySelector('.stamp-press')).toBeNull();
    expect(screen.queryByText(/New stamp/)).toBeNull();
    rerender(<PassportStamps data={d('ready', [stamps[0], { ...stamps[1], unlocked: false }])} />);
    rerender(<PassportStamps data={d('ready')} />); // b unlocked since last look
    expect(container.querySelectorAll('.stamp-press')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('New stamp: Region B!');
  });

  it('a quest finished since the last visit gets a note on its card; others do not', async () => {
    vi.doMock('../services/cityService', () => ({ useCities: () => [{ id: 'chf-03', name: 'Chefchaouen' }] }));
    const { ExplorerQuests } = await import('../components/ExplorerQuests');
    const d = data({ placeIds: ['chf-03'], hasSaharaPack: true });
    render(<ExplorerQuests data={d} fresh={['blue-pearl']} />);
    expect(screen.getAllByText('Well done, you just finished this quest!')).toHaveLength(1);
    vi.doUnmock('../services/cityService');
  });
});
