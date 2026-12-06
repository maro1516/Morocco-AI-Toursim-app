// Epic MSJ-409 (EP-FLOW-1): header, destination → planner handoff, unified planner, guide → planner.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import React from 'react';
import { Destinations } from '../components/Destinations';
import { ExperiencesHub } from '../components/ExperiencesHub';
import { useRoadmap, setRoadmapState, DRAFT_KEY } from '../hooks/useRoadmap';
import { parsePath, pathFor } from '../services/route';
import { plannerStart } from '../components/PlannerWorkspace';
import { GUIDE_PLANS } from '../services/guidePlans';
import { buildCatalog, catalogQuery, filterCatalog, parseCatalogQuery } from '../services/catalog';
import { FLOW_DICTS, ft } from '../services/i18nFlow';
import { citySlug } from '../services/slug';
import guides from '../data/guides.json';
import morocco from '../data/morocco.json';

vi.mock('../components/organisms/ExploreMap', () => ({ default: () => <div>map</div> }));
vi.mock('../components/organisms/DestinationMap', () => ({ default: () => <div>map</div> }));

const cities = morocco as any[];
const slugs = new Set(cities.map((c) => citySlug(c)));

describe('flow strings EN/FR/AR (MSJ-413..415)', () => {
  const keys = Object.keys(FLOW_DICTS.en);
  it.each(['fr', 'ar'] as const)('%s has every key, none empty, same {placeholders}', (l) => {
    const d = FLOW_DICTS[l] as Record<string, string>;
    const en = FLOW_DICTS.en as Record<string, string>;
    const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
    expect(keys.filter((k) => !d[k]?.trim())).toEqual([]);
    expect(keys.filter((k) => holes(en[k]) !== holes(d[k]))).toEqual([]);
  });
  it('Arabic uses no Latin letters outside brand names', () => {
    const ALLOWED = /Morocco AI Tour|OpenStreetMap|\.ics|\{\w+\}/g;
    expect(keys.filter((k) => /[A-Za-z]/.test((FLOW_DICTS.ar as Record<string, string>)[k].replace(ALLOWED, '')))).toEqual([]);
  });
  it('fills placeholders', () => {
    expect(ft('handoff.add', { city: 'Fès' }, 'fr')).toBe('+ Ajouter Fès à mon voyage');
  });
});

describe('routes (MSJ-413, MSJ-415)', () => {
  it('/experiences has its own address; /trip-planner and /tour-builder land on the planner', () => {
    expect(parsePath('/experiences')).toEqual({ tab: 'experiences' });
    expect(pathFor('experiences')).toBe('/experiences');
    expect(parsePath('/trip-planner')).toEqual({ tab: 'planner' });
    expect(parsePath('/tour-builder')).toEqual({ tab: 'planner' });
  });
  it('the planner opens the builder tab from /tour-builder or ?mode=builder', () => {
    const id = (slug: string) => cities.find((c) => citySlug(c) === slug)?.id;
    expect(plannerStart('/tour-builder', '', id).mode).toBe('builder');
    expect(plannerStart('/planner', '?mode=builder', id).mode).toBe('builder');
    expect(plannerStart('/planner', '', id).mode).toBe('advisor');
    expect(plannerStart('/planner', '?cities=marrakech,fes,nowhere', id).ids).toEqual([id('marrakech'), id('fes')]);
  });
  it('every travel guide has an itinerary of real cities for "Load This Itinerary"', () => {
    for (const g of guides) {
      const plan = GUIDE_PLANS.find((p) => p.guide === g.slug);
      expect(plan, g.slug).toBeDefined();
      for (const c of plan!.cities) expect(slugs.has(c), c).toBe(true);
      expect(plan!.cities).toContain(g.city);
    }
    const id = (slug: string) => cities.find((c) => citySlug(c) === slug)?.id;
    const s = plannerStart('/planner', '?guide=marrakech-in-3-days', id);
    expect(s.plan?.days).toBe(3);
    expect(s.ids).toEqual([id('marrakech')]);
  });
});

const Page: React.FC<{ onSee?: (slug: string) => void; onPlanner?: () => void }> = ({ onSee, onPlanner }) => {
  const { roadmap, addToRoadmap, removeFromRoadmap } = useRoadmap();
  return (
    <Destinations standalone initialCitySlug="marrakech" roadmap={roadmap} onAddToRoadmap={addToRoadmap} onRemoveFromRoadmap={removeFromRoadmap}
      onAddToReservations={() => {}} onSeeExperiences={(c) => onSee?.(citySlug(c))} onGoPlanner={onPlanner} onOpenGuide={() => {}} />
  );
};

describe('city page handoff bar (MSJ-414)', () => {
  beforeEach(() => { localStorage.clear(); act(() => setRoadmapState([])); });

  it('adds the city to the shared trip (mat_trip_draft) with feedback and a planner shortcut', async () => {
    const onPlanner = vi.fn();
    render(<Page onPlanner={onPlanner} />);
    const bar = (await screen.findAllByText((_, el) => el?.hasAttribute('data-handoff-bar') ?? false))[0] as HTMLElement;
    fireEvent.click(within(bar).getByRole('button', { name: '+ Add Marrakech to My Trip' }));
    expect(within(bar).getByRole('status').textContent).toContain('Marrakech added to your trip.');
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY)!).cities).toEqual([cities.find((c) => c.name === 'Marrakech').id]);
    fireEvent.click(within(bar).getByRole('button', { name: 'Go to Trip Planner' }));
    expect(onPlanner).toHaveBeenCalled();
  });

  it('"See Riads & Experiences in Marrakech" hands the city slug over', async () => {
    const onSee = vi.fn();
    render(<Page onSee={onSee} />);
    fireEvent.click(await screen.findByRole('button', { name: 'See Riads & Experiences in Marrakech' }));
    expect(onSee).toHaveBeenCalledWith('marrakech');
  });

  it('the "Travel Guides" toggle shows the guides instead of the city cards', () => {
    render(<Page />);
    const toggle = screen.getByRole('button', { name: /Travel Guides/ });
    fireEvent.click(toggle);
    expect(document.querySelectorAll('[data-dest-guides] li')).toHaveLength(guides.length);
    expect(document.getElementById('dest-grid')!.hidden).toBe(true);
  });
});

describe('Experiences & Riads page (target of the new top-bar link)', () => {
  it('filters by URL: category and city, with a "Show All Morocco" reset', () => {
    window.history.replaceState(null, '', '/experiences?city=marrakech');
    render(<ExperiencesHub />);
    const items = [...document.querySelectorAll('[data-catalog] > li')];
    const all = buildCatalog(cities);
    expect(items).toHaveLength(filterCatalog(all, { category: '', cities: ['marrakech'] }).length);
    expect(screen.getByText(/matching your trip: Marrakech/)).toBeDefined();
    fireEvent.click(screen.getAllByRole('button', { name: 'Show All Morocco' })[0]);
    expect(document.querySelectorAll('[data-catalog] > li')).toHaveLength(all.length);
    expect(window.location.search).toBe('');
  });
  it('round-trips the query string', () => {
    const f = parseCatalogQuery('?category=riads&city=Marrakech,fes');
    expect(f).toEqual({ category: 'riads', cities: ['marrakech', 'fes'] });
    expect(catalogQuery(f)).toBe('?category=riads&city=marrakech,fes');
    expect(parseCatalogQuery('?category=bogus').category).toBe('');
  });
});
