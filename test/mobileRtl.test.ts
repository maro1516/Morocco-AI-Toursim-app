import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { t } from '../services/i18n';

// MSJ-392: thumb-zone and RTL guards that are cheap to check from the source.
const read = (f: string) => fs.readFileSync(f, 'utf8');

describe('mobile and RTL ergonomics (MSJ-392)', () => {
  it('direction arrows flip in Arabic', () => {
    expect(read('index.css')).toMatch(/\[dir="rtl"\] :is\(\.lucide-arrow-right/);
    expect(read('index.css')).toMatch(/\[dir="rtl"\] \.rtl-flip/);
    expect(read('components/molecules/WhereToCard.tsx')).toContain('rtl-flip');
  });
  it('city card icon buttons are 44 px tap targets', () => {
    expect(read('components/CityCard.tsx').match(/w-11 h-11/g)?.length).toBe(2);
  });
  it('the compact guide button keeps a visible word in every language', () => {
    for (const l of ['en', 'fr', 'ar'] as const) expect(t('chat.fabShort', {}, l).length).toBeGreaterThan(0);
    expect(read('components/TravelAssistant.tsx')).toContain("t('chat.fabShort')");
  });
  it('safe areas are honoured on notched phones', () => {
    expect(read('index.html')).toContain('viewport-fit=cover');
    expect(read('components/ConsentBanner.tsx')).toContain('safe-area-inset-bottom');
  });
});
