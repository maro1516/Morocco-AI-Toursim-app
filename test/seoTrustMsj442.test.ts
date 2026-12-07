// MSJ-442 / MSJ-443: guide routes come from data/guides.json, the request drawer says who provides the service and
// where cancellation terms come from, and no guide carries an invented author.
import { describe, it, expect } from 'vitest';
import guides from '../data/guides.json';
import cities from '../data/morocco.json';
import { GUIDE_PLANS } from '../services/guidePlans';
import { REQUEST_COPY } from '../services/bookingRequest';

describe('MSJ-442 guide plans', () => {
  it('every guide has a plan of known cities, read by the planner', () => {
    const slugs = new Set((cities as { slug: string }[]).map((c) => c.slug));
    for (const g of guides as { slug: string; plan?: { cities: string[]; days: number } }[]) {
      expect(g.plan, g.slug).toBeTruthy();
      for (const c of g.plan!.cities) expect(slugs.has(c), `${g.slug}: ${c}`).toBe(true);
      expect(GUIDE_PLANS.find((p) => p.guide === g.slug)).toEqual({ guide: g.slug, cities: g.plan!.cities, days: g.plan!.days });
    }
  });
});

describe('MSJ-443 trust copy', () => {
  it('the request drawer names the host as provider and the cancellation terms, in EN/FR/AR', () => {
    expect(REQUEST_COPY.en.fulfilment).toMatch(/host.*cancellation/i);
    expect(REQUEST_COPY.fr.fulfilment).toMatch(/annulation/);
    expect(REQUEST_COPY.ar.fulfilment).toMatch(/الإلغاء/);
  });
  it('no guide names an author without a name', () => {
    for (const g of guides as { slug: string; author?: { name?: string } }[]) if (g.author) expect(g.author.name, g.slug).toBeTruthy();
  });
});
