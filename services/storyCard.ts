// MSJ-343 (epic MSJ-336): the youth trip as a vertical story card (1080×1920 JPEG) for Instagram/TikTok/WhatsApp status.
// Same rules as the postcard (MSJ-244): drawn in the browser, route sketch from real stop coordinates,
// real city names only, no personal data, no event, venue or price. Content stays inside the story safe zone
// (about 250 px kept clear at the top and bottom, where apps draw their own bars).
import type { ItineraryResponse } from '../types';
import { stopsFrom, type Stop } from '../components/map/RouteAnimation';
import { project, themeFor, type PostcardTheme } from './postcard';

export interface StoryTheme { from: string; to: string; ink: string; accent: string }

const BASE: Record<PostcardTheme, StoryTheme> = {
  desert: { from: '#F3D9A4', to: '#C65B39', ink: '#3B1F0E', accent: '#FFF7E8' },
  medina: { from: '#F6F3ED', to: '#C8A25A', ink: '#0F4C3A', accent: '#FFFFFF' },
  ocean: { from: '#DDF1F4', to: '#2F7C9A', ink: '#0B2F3F', accent: '#FFFFFF' },
};
const SNOW: StoryTheme = { from: '#F4F9FD', to: '#6B8FB5', ink: '#10243B', accent: '#FFFFFF' };
const NIGHT: StoryTheme = { from: '#2B2D5B', to: '#0E1030', ink: '#FFF7E8', accent: '#F3D9A4' };

/** Look of the card: the youth mood decides first (snow, night), otherwise the route (desert, coast, medinas). */
export function storyThemeFor(moodId: string | null | undefined, stops: Stop[]): StoryTheme {
  if (moodId === 'y-snow') return SNOW;
  if (moodId === 'y-nights') return NIGHT;
  if (moodId === 'y-beach') return BASE.ocean;
  return BASE[themeFor(stops)];
}

export const STORY_SIZE = { w: 1080, h: 1920 } as const;
/** Cities listed under the route; more would fall outside the safe zone. */
export const STORY_MAX_LINES = 5;

export interface StoryText { headline: string; brand: string; dayWord: string }

export async function drawStoryCard(it: ItineraryResponse, text: StoryText, moodId?: string | null): Promise<Blob> {
  const { w: W, h: H } = STORY_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser');
  try { await document.fonts?.ready; } catch { /* fonts optional */ }
  const stops = stopsFrom(it.itinerary);
  const th = storyThemeFor(moodId, stops);

  const g = ctx.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, th.from); g.addColorStop(1, th.to);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = th.ink;
  ctx.font = '700 88px "Playfair Display Variable", "Playfair Display", serif';
  wrapLines(ctx, text.headline, 90, 380, W - 180, 100);

  const box = { x: 130, y: 640, w: W - 260, h: 640 };
  const pts = project(stops, box);
  ctx.strokeStyle = th.ink; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.setLineDash([24, 18]);
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke(); ctx.setLineDash([]);
  pts.forEach((p, i) => {
    ctx.fillStyle = th.accent; ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = th.ink; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = th.ink; ctx.font = '700 26px "Open Sans Variable", "Open Sans", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), p.x, p.y + 9);
    ctx.font = '700 32px "Open Sans Variable", "Open Sans", sans-serif';
    const below = p.y + 80 < box.y + box.h + 60;
    ctx.fillText(stops[i].location, Math.min(Math.max(p.x, 190), W - 190), below ? p.y + 74 : p.y - 50);
    ctx.textAlign = 'start';
  });

  ctx.fillStyle = th.ink; ctx.font = '600 36px "Open Sans Variable", "Open Sans", sans-serif';
  stopLines(stops, text.dayWord).forEach((line, i) => ctx.fillText(line, 90, 1380 + i * 50));

  ctx.font = '700 40px "Open Sans Variable", "Open Sans", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(text.brand, W / 2, 1640);
  ctx.textAlign = 'start';

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the image'))), 'image/jpeg', 0.88));
}

/** "1. City · Day 1–2" lines, at most STORY_MAX_LINES. Real stops only. */
export function stopLines(stops: Stop[], dayWord: string): string[] {
  return stops.slice(0, STORY_MAX_LINES).map((s, i) => `${i + 1}. ${s.location} · ${dayWord} ${s.days.length > 1 ? `${s.days[0]}–${s.days[s.days.length - 1]}` : s.days[0]}`);
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number) {
  let line = '';
  let yy = y;
  for (const w of text.split(' ')) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += lineH; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}
