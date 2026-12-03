// MSJ-244: the finished itinerary as a postcard image (1080×1350, JPEG) to share with friends.
// Drawn in the browser on a canvas: route sketch from the real stop coordinates, city names,
// "My N days in Morocco", brand mark. No personal data is drawn.
import type { ItineraryResponse } from '../types';
import { stopsFrom, type Stop } from '../components/map/RouteAnimation';

export type PostcardTheme = 'desert' | 'medina' | 'ocean';

const THEMES: Record<PostcardTheme, { from: string; to: string; ink: string; accent: string }> = {
  desert: { from: '#F3D9A4', to: '#C65B39', ink: '#3B1F0E', accent: '#FFF7E8' },
  medina: { from: '#F6F3ED', to: '#C8A25A', ink: '#0F4C3A', accent: '#FFFFFF' },
  ocean: { from: '#DDF1F4', to: '#2F7C9A', ink: '#0B2F3F', accent: '#FFFFFF' },
};

const DESERT = ['Merzouga', 'Zagora', 'Errachidia', 'Guelmim', 'Laâyoune', 'Ouarzazate', 'Tinghir', 'Dadès'];
const COAST = ['Essaouira', 'Agadir', 'Taghazout', 'Dakhla', 'Asilah', 'El Jadida', 'Saïdia', 'Al Hoceima', 'Sidi Ifni', 'Larache', 'Safi', 'Tangier'];

/** Picks the postcard style from where the trip goes: desert, coast or medinas. */
export function themeFor(stops: Stop[]): PostcardTheme {
  const has = (list: string[]) => stops.filter((s) => list.some((n) => s.location.includes(n))).length;
  const d = has(DESERT), c = has(COAST);
  if (d && d >= c) return 'desert';
  if (c) return 'ocean';
  return 'medina';
}

/** Projects stop coordinates into a box, keeping the map's proportions (north up). */
export function project(stops: Stop[], box: { x: number; y: number; w: number; h: number }): { x: number; y: number }[] {
  if (!stops.length) return [];
  const lats = stops.map((s) => s.lat), lngs = stops.map((s) => s.lng);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats), minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  const spanLat = Math.max(maxLat - minLat, 0.5), spanLng = Math.max(maxLng - minLng, 0.5);
  const scale = Math.min(box.w / spanLng, box.h / spanLat);
  const offX = box.x + (box.w - spanLng * scale) / 2, offY = box.y + (box.h - spanLat * scale) / 2;
  return stops.map((s) => ({ x: offX + (s.lng - minLng) * scale, y: offY + (maxLat - s.lat) * scale }));
}

export interface PostcardText { headline: string; brand: string; dayWord: string }

/** Draws the postcard and returns it as a JPEG blob (well under 400 KB). */
export async function drawPostcard(it: ItineraryResponse, text: PostcardText): Promise<Blob> {
  const W = 1080, H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser');
  try { await document.fonts?.ready; } catch { /* fonts optional */ }
  const stops = stopsFrom(it.itinerary);
  const th = THEMES[themeFor(stops)];

  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, th.from); g.addColorStop(1, th.to);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Postcard frame and stamp corner.
  ctx.strokeStyle = th.accent; ctx.lineWidth = 6; ctx.setLineDash([18, 12]);
  ctx.strokeRect(40, 40, W - 80, H - 80); ctx.setLineDash([]);

  ctx.fillStyle = th.ink;
  ctx.font = '700 76px "Playfair Display Variable", "Playfair Display", serif';
  wrap(ctx, text.headline, 90, 170, W - 180, 88);

  // Route sketch.
  const box = { x: 140, y: 380, w: W - 280, h: 620 };
  const pts = project(stops, box);
  ctx.strokeStyle = th.ink; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.setLineDash([22, 16]);
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke(); ctx.setLineDash([]);
  pts.forEach((p, i) => {
    ctx.fillStyle = th.ink; ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = th.accent; ctx.font = '700 22px "Open Sans Variable", "Open Sans", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), p.x, p.y + 8);
    ctx.fillStyle = th.ink; ctx.font = '700 30px "Open Sans Variable", "Open Sans", sans-serif';
    const below = p.y + 70 < box.y + box.h + 60;
    ctx.fillText(stops[i].location, Math.min(Math.max(p.x, 180), W - 180), below ? p.y + 66 : p.y - 44);
    ctx.textAlign = 'start';
  });

  // Day list.
  ctx.fillStyle = th.ink; ctx.font = '600 30px "Open Sans Variable", "Open Sans", sans-serif';
  const list = stops.map((s, i) => `${i + 1}. ${s.location} · ${text.dayWord} ${s.days.length > 1 ? `${s.days[0]}–${s.days[s.days.length - 1]}` : s.days[0]}`);
  list.slice(0, 6).forEach((line, i) => ctx.fillText(line, 90, 1080 + i * 40));

  ctx.font = '700 34px "Open Sans Variable", "Open Sans", sans-serif'; ctx.textAlign = 'end';
  ctx.fillText(text.brand, W - 90, H - 80);

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the image'))), 'image/jpeg', 0.88));
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += lineH; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

/** Shares the postcard (Web Share with a file) or downloads it. Returns how it went. */
export async function sharePostcard(blob: Blob, fileName: string, shareText: string, url: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], fileName, { type: 'image/jpeg' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text: shareText, url });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return 'downloaded';
}
