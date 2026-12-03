import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PhotoCredit } from '../components/atoms/PhotoCredit';
import { photoInfo } from '../data/photos';

const url = 'https://commons.wikimedia.org/wiki/Special:FilePath/Merzouga_Dunes_2011.jpg?width=960';

describe('photo credits (MSJ-158)', () => {
  it('links the Commons file page; author and licence once fetched', () => {
    expect(photoInfo(url)).toEqual({ filePage: 'https://commons.wikimedia.org/wiki/File:Merzouga_Dunes_2011.jpg' });
    expect(photoInfo('https://example.com/x.jpg')).toBeNull();
  });
  it('renders as a caption line, not an overlay on the photo', () => {
    const { container } = render(<PhotoCredit src={url} />);
    const p = container.querySelector('p')!;
    expect(p.className).not.toMatch(/absolute/);
    expect(screen.getByRole('link', { name: 'Wikimedia Commons' }).getAttribute('href')).toContain('File:Merzouga_Dunes_2011.jpg');
  });
  it('no component places a photo credit on top of an image', async () => {
    const fs = await import('node:fs');
    for (const f of fs.readdirSync('components').filter((x) => x.endsWith('.tsx'))) {
      const src = fs.readFileSync(`components/${f}`, 'utf8');
      expect(src, f).not.toMatch(/<PhotoCredit[^>]*className="[^"]*absolute/);
    }
  });
});
