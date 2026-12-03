import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { commonsThumb, md5 } from '../services/commons';
import { commonsDirect } from '../scripts/content.mjs';
import cities from '../data/morocco.json';

describe('commons thumbnails (MSJ-210)', () => {
  it('md5 matches Node crypto, including non-ASCII names', () => {
    for (const s of ['', 'a', 'Koutoubia_Mosque,Marrakech,Morocco.jpg', 'Fès_el_Bali.jpg', 'Aït_Ben_Haddou.JPG', 'x'.repeat(120)]) {
      expect(md5(s)).toBe(createHash('md5').update(s).digest('hex'));
    }
  });
  it('builds the same direct URL as the build script for every destination photo', () => {
    for (const c of cities as { image?: string }[]) {
      if (!c.image) continue;
      expect(commonsThumb(c.image, 1280)).toBe(commonsDirect(c.image, 1280));
    }
  });
  it('leaves other URLs and non-photo files unchanged', () => {
    expect(commonsThumb('https://example.com/a.jpg')).toBe('https://example.com/a.jpg');
    expect(commonsThumb(undefined)).toBeUndefined();
    const svg = 'https://commons.wikimedia.org/wiki/Special:FilePath/Flag_of_Morocco.svg';
    expect(commonsThumb(svg)).toBe(svg);
  });
});
