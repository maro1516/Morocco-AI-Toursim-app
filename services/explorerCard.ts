// MSJ-357 (epic MSJ-354): the explorer card, a 1080×1920 PNG for Stories. Drawn in the browser on a canvas from the
// visitor's own rank, stamps and quests. Nothing is uploaded or stored: the image lives in memory until shared or saved.
// The layout is a pure function (cardLayout) so it can be unit-tested; drawExplorerCard only paints it.
// Privacy: the name is drawn only when the caller passes one (the "Show my name" box); an email is never drawn.

export const CARD_W = 1080;
export const CARD_H = 1920;
/** Instagram/TikTok cover roughly the top 250 px and bottom 250 px of a Story: content stays inside. */
export const SAFE_TOP = 250;
export const SAFE_BOTTOM = CARD_H - 250;
export const CARD_FILE = 'moroccoaitour-explorer.png';

export const CARD_COLORS = { cedar: '#0F4C3A', cedarDark: '#0A3528', gold: '#C8A25A', ivoire: '#F6F3ED' } as const;

// ---------- Badge (shared by the profile SVG and the canvas, one source) ----------
export interface BadgePetal { x: number; y: number; r: number; lit: boolean }
export interface BadgeShape { fill: string; stroke: string; inner: string; petals: BadgePetal[] }

/** Zellige-style badge in a 100×100 box: colours by tier and one petal per rank earned. */
export function badgeShape(tier: number, ranks = 5): BadgeShape {
  const fill = tier <= 0 ? '#F1EDE3' : tier >= 5 ? '#0F4C3A' : '#F6F3ED';
  const stroke = tier <= 0 ? '#94A3B8' : tier >= 5 ? '#C8A25A' : '#8C6A1C';
  const inner = tier <= 0 ? '#CBD5E1' : tier >= 5 ? '#C8A25A' : '#0F4C3A';
  const petals = Array.from({ length: ranks }, (_, i) => {
    const a = (i * 2 * Math.PI) / ranks - Math.PI / 2;
    return { x: 50 + 11 * Math.cos(a), y: 50 + 11 * Math.sin(a), r: 4, lit: i < tier };
  });
  return { fill, stroke, inner, petals };
}

// ---------- Layout (pure) ----------
export interface CardInput {
  rtl: boolean;
  /** 1..5 (the rank's place in the ladder). */
  tier: number;
  eyebrow: string;
  rankName: string;
  stampsLine: string;
  questsLine: string;
  /** Emojis of the unlocked stamps only. */
  emojis: string[];
  /** Only set when the visitor ticked "Show my name". */
  name?: string | null;
  site: string;
}
export interface CardText { id: string; text: string; x: number; y: number; size: number; weight: number; font: 'serif' | 'sans'; color: string; maxWidth: number }
export interface CardEmoji { emoji: string; x: number; y: number; size: number }
export interface CardLayout {
  width: number; height: number; rtl: boolean; tier: number;
  texts: CardText[]; emojis: CardEmoji[];
  badge: { cx: number; cy: number; size: number; discR: number };
  frame: { x: number; y: number; w: number; h: number };
}

/** A name worth drawing: trimmed, never an email address, at most 28 characters. */
export function cardName(name?: string | null): string | null {
  const n = (name ?? '').replace(/\s+/g, ' ').trim();
  if (!n || n.includes('@')) return null;
  return n.length > 28 ? `${[...n].slice(0, 27).join('')}…` : n;
}

const MAX_EMOJIS = 15;
const PER_ROW = 5;

export function cardLayout(input: CardInput): CardLayout {
  const cx = CARD_W / 2;
  const maxW = CARD_W - 180;
  const name = cardName(input.name);
  const rankSize = [...input.rankName].length > 16 ? 72 : 88;
  const texts: CardText[] = [
    { id: 'eyebrow', text: input.rankName ? input.eyebrow : '', x: cx, y: 320, size: 36, weight: 700, font: 'sans', color: CARD_COLORS.gold, maxWidth: maxW },
    { id: 'rank', text: input.rankName, x: cx, y: 1000, size: rankSize, weight: 700, font: input.rtl ? 'sans' : 'serif', color: CARD_COLORS.ivoire, maxWidth: maxW },
    ...(name ? [{ id: 'name', text: name, x: cx, y: 1080, size: 44, weight: 600, font: 'sans' as const, color: CARD_COLORS.ivoire, maxWidth: maxW }] : []),
    { id: 'stamps', text: input.stampsLine, x: cx, y: 1170, size: 52, weight: 700, font: 'sans', color: CARD_COLORS.gold, maxWidth: maxW },
    { id: 'quests', text: input.questsLine, x: cx, y: 1240, size: 44, weight: 600, font: 'sans', color: CARD_COLORS.ivoire, maxWidth: maxW },
    { id: 'site', text: input.site, x: cx, y: 1650, size: 40, weight: 700, font: 'sans', color: CARD_COLORS.gold, maxWidth: maxW },
  ];
  // Stamp emojis in rows of five, centred; in right-to-left languages a row fills from the right.
  const list = input.emojis.slice(0, MAX_EMOJIS);
  const cell = 130;
  const emojis: CardEmoji[] = list.map((emoji, i) => {
    const row = Math.floor(i / PER_ROW);
    const inRow = Math.min(PER_ROW, list.length - row * PER_ROW);
    const col = i % PER_ROW;
    const pos = input.rtl ? inRow - 1 - col : col;
    return { emoji, x: cx + (pos - (inRow - 1) / 2) * cell, y: 1370 + row * 120, size: 84 };
  });
  return {
    width: CARD_W, height: CARD_H, rtl: input.rtl, tier: input.tier,
    texts: texts.filter((t) => t.text), emojis,
    badge: { cx, cy: 640, size: 360, discR: 250 },
    frame: { x: 48, y: 48, w: CARD_W - 96, h: CARD_H - 96 },
  };
}

// ---------- Painting (browser only) ----------
const FONT = {
  serif: '"Playfair Display Variable", "Playfair Display", Georgia, serif',
  sans: '"Open Sans Variable", "Open Sans", "Segoe UI", Tahoma, sans-serif',
};

function paintBadge(ctx: CanvasRenderingContext2D, b: CardLayout['badge'], tier: number) {
  const s = badgeShape(tier);
  ctx.fillStyle = CARD_COLORS.ivoire;
  ctx.beginPath(); ctx.arc(b.cx, b.cy, b.discR, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 8; ctx.strokeStyle = CARD_COLORS.gold; ctx.stroke();
  ctx.save();
  ctx.translate(b.cx - b.size / 2, b.cy - b.size / 2);
  ctx.scale(b.size / 100, b.size / 100);
  ctx.fillStyle = s.fill; ctx.strokeStyle = s.stroke; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.fillRect(18, 18, 64, 64); ctx.strokeRect(18, 18, 64, 64);
  ctx.save(); ctx.translate(50, 50); ctx.rotate(Math.PI / 4); ctx.translate(-50, -50);
  ctx.fillRect(18, 18, 64, 64); ctx.strokeRect(18, 18, 64, 64);
  ctx.restore();
  ctx.strokeStyle = s.inner; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(50, 50, 19, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.5;
  for (const p of s.petals) {
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    if (p.lit) { ctx.fillStyle = s.inner; ctx.fill(); }
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws the card and returns it as a PNG blob. Throws when the browser has no canvas. */
export async function drawExplorerCard(input: CardInput): Promise<Blob> {
  const L = cardLayout(input);
  const canvas = document.createElement('canvas');
  canvas.width = L.width; canvas.height = L.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser');
  try { await document.fonts?.ready; } catch { /* fonts optional */ }

  const g = ctx.createLinearGradient(0, 0, 0, L.height);
  g.addColorStop(0, CARD_COLORS.cedar); g.addColorStop(1, CARD_COLORS.cedarDark);
  ctx.fillStyle = g; ctx.fillRect(0, 0, L.width, L.height);
  ctx.strokeStyle = CARD_COLORS.gold; ctx.lineWidth = 5; ctx.setLineDash([18, 14]);
  ctx.strokeRect(L.frame.x, L.frame.y, L.frame.w, L.frame.h); ctx.setLineDash([]);

  paintBadge(ctx, L.badge, L.tier);

  ctx.direction = L.rtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  for (const t of L.texts) {
    let size = t.size;
    ctx.font = `${t.weight} ${size}px ${FONT[t.font]}`;
    while (size > 24 && ctx.measureText(t.text).width > t.maxWidth) { size -= 4; ctx.font = `${t.weight} ${size}px ${FONT[t.font]}`; }
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.textBaseline = 'middle';
  for (const e of L.emojis) {
    ctx.font = `${e.size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.fillText(e.emoji, e.x, e.y);
  }

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the image'))), 'image/png'));
}

export type CardShareResult = 'shared' | 'downloaded' | 'cancelled';

/** Web Share with the file when the browser can share files, otherwise a download. Nothing is sent to a server. */
export async function shareExplorerCard(blob: Blob, text: string): Promise<CardShareResult> {
  const file = new File([blob], CARD_FILE, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
      // The share sheet failed for another reason: fall through to the download so the visitor still gets the image.
    }
  }
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url; a.download = CARD_FILE;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
