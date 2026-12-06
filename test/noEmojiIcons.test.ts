import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

// MSJ-390: public travel screens use the lucide line icons, not raw emojis (they render differently on every phone).
// The Explorer stamps and share card keep emojis on purpose: they are the collectible badges.
const FILES = [
  'App.tsx', 'components/QuickStart.tsx', 'components/YouthSection.tsx', 'components/ItineraryGenerator.tsx',
  'components/organisms/RoadmapVisual.tsx', 'components/organisms/ExploreMap.tsx', 'components/Dashboard.tsx',
  'components/AdminDashboard.tsx', 'services/quickTrips.ts',
];
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

describe('no raw emoji icons on travel screens (MSJ-390)', () => {
  for (const f of FILES) {
    it(f, () => {
      const hits = fs.readFileSync(f, 'utf8').split('\n')
        .map((line, i) => [i + 1, line] as const)
        .filter(([, line]) => !line.trim().startsWith('//') && EMOJI.test(line.replace(/✦/g, '')));
      expect(hits.map(([n, l]) => `${f}:${n} ${l.trim().slice(0, 80)}`)).toEqual([]);
    });
  }
});
