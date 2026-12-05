import { describe, it, expect, vi, afterEach } from 'vitest';
import { cardLayout, cardName, badgeShape, shareExplorerCard, CARD_W, CARD_H, SAFE_TOP, SAFE_BOTTOM, type CardInput } from '../services/explorerCard';

const base: CardInput = {
  rtl: false, tier: 3, eyebrow: 'Explorer rank', rankName: 'Atlas Climber', stampsLine: '6 of 15 stamps',
  questsLine: '2 of 5 quests complete', emojis: ['🕌', '🏺', '💙', '🐪', '🏛️', '🌆'], site: 'moroccoaitour.com',
};

afterEach(() => { vi.restoreAllMocks(); });

describe('MSJ-357 cardLayout', () => {
  it('is 1080×1920 and carries rank, stamps, quests and the site', () => {
    const L = cardLayout(base);
    expect([L.width, L.height]).toEqual([CARD_W, CARD_H]);
    const byId = Object.fromEntries(L.texts.map((t) => [t.id, t.text]));
    expect(byId.rank).toBe('Atlas Climber');
    expect(byId.stamps).toBe('6 of 15 stamps');
    expect(byId.quests).toBe('2 of 5 quests complete');
    expect(byId.site).toBe('moroccoaitour.com');
    expect(L.emojis.map((e) => e.emoji)).toEqual(base.emojis);
  });

  it('draws no name unless one is given, and never an email', () => {
    expect(cardLayout(base).texts.some((t) => t.id === 'name')).toBe(false);
    expect(cardLayout({ ...base, name: null }).texts.some((t) => t.id === 'name')).toBe(false);
    expect(cardLayout({ ...base, name: 'amina@example.com' }).texts.some((t) => t.id === 'name')).toBe(false);
    expect(cardLayout({ ...base, name: 'Amina' }).texts.find((t) => t.id === 'name')?.text).toBe('Amina');
    const all = JSON.stringify(cardLayout({ ...base, name: 'a@b.co' }));
    expect(all).not.toContain('@');
  });

  it('cardName trims, collapses spaces and shortens long names', () => {
    expect(cardName('  Amina   B. ')).toBe('Amina B.');
    expect(cardName('')).toBeNull();
    expect(cardName(undefined)).toBeNull();
    expect([...cardName('x'.repeat(60))!].length).toBe(28);
  });

  it('keeps every item inside the Stories safe area and the canvas', () => {
    const L = cardLayout({ ...base, name: 'Amina', emojis: Array(20).fill('🕌') });
    for (const t of L.texts) {
      expect(t.y).toBeGreaterThanOrEqual(SAFE_TOP);
      expect(t.y).toBeLessThanOrEqual(SAFE_BOTTOM);
      expect(t.x).toBeGreaterThan(0); expect(t.x).toBeLessThan(CARD_W);
    }
    expect(L.emojis).toHaveLength(15);
    for (const e of L.emojis) { expect(e.x - e.size / 2).toBeGreaterThan(0); expect(e.x + e.size / 2).toBeLessThan(CARD_W); expect(e.y + e.size / 2).toBeLessThanOrEqual(SAFE_BOTTOM); }
    expect(L.badge.cy - L.badge.discR).toBeGreaterThanOrEqual(SAFE_TOP);
  });

  it('centres a short row and fills rows of five', () => {
    const one = cardLayout({ ...base, emojis: ['🕌'] }).emojis;
    expect(one[0].x).toBe(CARD_W / 2);
    const seven = cardLayout({ ...base, emojis: Array(7).fill('🕌') }).emojis;
    expect(seven.filter((e) => e.y === seven[0].y)).toHaveLength(5);
    expect(seven.filter((e) => e.y !== seven[0].y)).toHaveLength(2);
  });

  it('mirrors the emoji order for Arabic (rows fill from the right)', () => {
    const ltr = cardLayout({ ...base, emojis: ['a', 'b', 'c'] }).emojis;
    const rtl = cardLayout({ ...base, rtl: true, emojis: ['a', 'b', 'c'] }).emojis;
    expect(ltr[0].x).toBeLessThan(ltr[2].x);
    expect(rtl[0].x).toBeGreaterThan(rtl[2].x);
    expect(cardLayout({ ...base, rtl: true }).rtl).toBe(true);
  });

  it('shrinks a long rank title and drops the eyebrow when there is no rank', () => {
    const long = cardLayout({ ...base, rankName: 'Un très long nom de rang' }).texts.find((t) => t.id === 'rank')!;
    expect(long.size).toBeLessThan(88);
    expect(cardLayout({ ...base, rankName: '' }).texts.some((t) => t.id === 'eyebrow')).toBe(false);
  });
});

describe('MSJ-357 badgeShape', () => {
  it('lights one petal per rank earned', () => {
    expect(badgeShape(0).petals.filter((p) => p.lit)).toHaveLength(0);
    expect(badgeShape(3).petals.filter((p) => p.lit)).toHaveLength(3);
    expect(badgeShape(5).petals.every((p) => p.lit)).toBe(true);
    expect(badgeShape(5).fill).toBe('#0F4C3A');
  });
});

describe('MSJ-357 shareExplorerCard', () => {
  const blob = new Blob(['x'], { type: 'image/png' });
  const stubUrl = () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }));
  };

  it('shares the file when the browser can share files', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { share, canShare: vi.fn(() => true) });
    expect(await shareExplorerCard(blob, 'moroccoaitour.com')).toBe('shared');
    expect(share.mock.calls[0][0].files[0].type).toBe('image/png');
  });

  it('downloads when files cannot be shared', async () => {
    stubUrl();
    Object.assign(navigator, { share: vi.fn(), canShare: vi.fn(() => false) });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await shareExplorerCard(blob, 'x')).toBe('downloaded');
    expect(click).toHaveBeenCalled();
  });

  it('reports cancelled when the person closes the share sheet, and falls back to a download on other failures', async () => {
    stubUrl();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    Object.assign(navigator, { canShare: vi.fn(() => true), share: vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' })) });
    expect(await shareExplorerCard(blob, 'x')).toBe('cancelled');
    Object.assign(navigator, { share: vi.fn().mockRejectedValue(new Error('boom')) });
    expect(await shareExplorerCard(blob, 'x')).toBe('downloaded');
  });
});
