// MSJ-482: the browser tab title and meta description follow the page language. /fr/ used to start with the
// pre-rendered French title, then the app replaced it with the English one once it loaded.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act } from '@testing-library/react';
import React from 'react';
import fs from 'node:fs';
import { setLang, t } from '../services/i18n';
import { HOME_TITLE, siteDescription } from '../services/brand';
import { localTabMeta, localDestinationsMeta, localGuidesMeta } from '../services/pageMeta';
import PAGE_META from '../data/page-meta.json';

vi.mock('../services/supabaseClient', async () => (await import('./supabaseMock')).supabaseClientModule);
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: any) => <div>{children}</div>,
  TileLayer: () => <div />,
  Marker: ({ children }: any) => <div>{children}</div>,
  Popup: ({ children }: any) => <div>{children}</div>,
  Polyline: () => <div />,
  useMap: vi.fn().mockReturnValue({ setView: vi.fn(), fitBounds: vi.fn() }),
}));
vi.mock('../components/organisms/ExploreMap', () => ({ default: () => <div>route</div> }));
vi.mock('framer-motion', () => {
  const React = require('react');
  const Dummy = React.forwardRef(({ children, className, style, onClick, ...props }: any, ref: any) => (
    <div ref={ref} className={className} style={style} onClick={onClick} {...props}>{children}</div>
  ));
  Dummy.displayName = 'Dummy';
  return {
    motion: { div: Dummy, button: Dummy, nav: Dummy, span: Dummy, h1: Dummy, h2: Dummy, p: Dummy, ul: Dummy, li: Dummy },
    AnimatePresence: ({ children }: any) => <>{children}</>,
  };
});
vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({ currentUser: null, activeRole: 'user', permissions: [], setActiveRole: vi.fn(), isLoading: false, logout: vi.fn() }),
}));

import App from '../App';
import { NotificationProvider } from '../components/NotificationProvider';
import { Destinations } from '../components/Destinations';
import { GuidesIndex } from '../components/GuidePage';

window.scrollTo = vi.fn();
const description = () => document.querySelector('meta[name="description"]')?.getAttribute('content');
const prerender = fs.readFileSync('scripts/prerender.mjs', 'utf8');

beforeEach(() => {
  localStorage.clear();
  document.head.innerHTML = '<meta name="description" content="" /><meta property="og:title" content="" />';
});
afterEach(() => act(() => setLang('en')));

describe('MSJ-482: the app keeps the tab title in the page language', () => {
  it('MSJ-482: /fr/ keeps the pre-rendered French title and description after the app loads', () => {
    act(() => setLang('fr'));
    render(<NotificationProvider><App /></NotificationProvider>);
    expect(document.title).toBe('Planifiez votre voyage au Maroc | Morocco AI Tour');
    expect(description()).toBe(PAGE_META.home.fr.description);
    expect(document.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe(document.title);
  });

  it('MSJ-482: /es/ keeps the Spanish title; switching language updates the title; English is unchanged', () => {
    act(() => setLang('es'));
    render(<NotificationProvider><App /></NotificationProvider>);
    expect(document.title).toBe('Planifica tu viaje a Marruecos | Morocco AI Tour');
    expect(description()).toBe(PAGE_META.home.es.description);
    act(() => setLang('en'));
    expect(document.title).toBe(HOME_TITLE);
    expect(description()).toBe(siteDescription(40));
    act(() => setLang('ar'));
    expect(document.title).toBe('خطط لرحلتك إلى المغرب | جول');
  });

  it('MSJ-482: /fr/destinations/fes has a French title (was "Fès Travel Guide: Things to Do & Best Time")', () => {
    act(() => setLang('fr'));
    render(<Destinations standalone initialCitySlug="fes" roadmap={[]} onAddToRoadmap={() => {}} onRemoveFromRoadmap={() => {}} onAddToReservations={() => {}} />);
    expect(document.title).toBe('Fès : guide de voyage, que faire et quand partir | Morocco AI Tour');
    expect(description()).toBe(t('meta.city.description', { city: 'Fès' }, 'fr'));
  });

  it('MSJ-482: the destination name follows the reader (Tanger, Tánger) and English keeps its titles', () => {
    expect(localDestinationsMeta({ name: 'Tangier' }, 40, 'fr')?.title).toBe('Tanger : guide de voyage, que faire et quand partir | Morocco AI Tour');
    expect(localDestinationsMeta({ name: 'Tangier' }, 40, 'es')?.title).toBe('Tánger: guía de viaje, qué hacer y cuándo ir | Morocco AI Tour');
    expect(localDestinationsMeta(null, 40, 'es')?.title).toBe('Destinos en Marruecos: 40 lugares que visitar | Morocco AI Tour');
    expect(localDestinationsMeta(null, 40, 'en')).toBeNull();
    expect(localTabMeta('privacy', 'en')).toBeNull();
    expect(localGuidesMeta('en')).toBeNull();
  });

  it('MSJ-482: the guides index title follows the language', () => {
    act(() => setLang('es'));
    render(<GuidesIndex go={() => {}} />);
    expect(document.title).toBe('Guías de viaje a Marruecos | Morocco AI Tour');
    expect(description()).toBe(t('meta.guides.description', {}, 'es'));
  });

  it('MSJ-482: Arabic titles use the brand جول and no Latin letters', () => {
    const tabs = ['home', 'privacy', 'credits', 'faq', 'terms', 'planner', 'builder', 'sahara', 'experiences', 'map', 'bazaar', 'dashboard'];
    const metas = [...tabs.map((tab) => localTabMeta(tab, 'ar')!), localDestinationsMeta(null, 40, 'ar')!, localGuidesMeta('ar')!];
    for (const m of metas) {
      expect(m.title.endsWith(' | جول')).toBe(true);
      expect(`${m.title} ${m.description}`).not.toMatch(/[A-Za-z]/);
    }
  });

  it('MSJ-482: the English dictionary titles are the ones App.tsx TAB_META sets', () => {
    const app = fs.readFileSync('App.tsx', 'utf8');
    const rows = [...app.matchAll(/^ {2}(\w+): \{ title: pageTitle\('([^']*)'\), description: '((?:[^'\\]|\\.)*)' \},$/gm)];
    expect(rows.length).toBeGreaterThanOrEqual(8);
    for (const [, tab, title, desc] of rows) {
      expect(t(`meta.${tab}.title` as never, {}, 'en')).toBe(title);
      expect(t(`meta.${tab}.description` as never, {}, 'en')).toBe(desc.replace(/\\'/g, "'"));
    }
  });
});

describe('MSJ-482: pre-rendered /fr/ and /es/ titles = what the app sets', () => {
  it('MSJ-482: prerender.mjs reads the home title and description from data/page-meta.json', () => {
    expect(prerender).toContain("const HOME_META = read('data/page-meta.json').home;");
    for (const l of ['fr', 'es'] as const) {
      expect(prerender).toContain(`home: \`\${HOME_META.${l}.title} | \${BRAND}\`, desc: HOME_META.${l}.description,`);
      expect(localTabMeta('home', l)).toEqual({ title: `${PAGE_META.home[l].title} | Morocco AI Tour`, description: PAGE_META.home[l].description });
      // fitDescription in prerender.mjs cuts past 160 characters; within it the description is written as is.
      expect(PAGE_META.home[l].description.length).toBeLessThanOrEqual(160);
    }
    expect(prerender).not.toContain("home: 'Planifiez");
    expect(prerender).not.toContain("home: 'Planifica");
  });
});
