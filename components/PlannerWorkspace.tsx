// MSJ-415 (epic MSJ-409): one trip-planning workspace at /planner (also /trip-planner and /tour-builder).
// Two tabs with a clear difference (Norman: conceptual model): the advisor suggests a whole itinerary
// (ItineraryGenerator), the day-by-day builder lets the traveller order the cities (TourBuilder).
// The header shows the trip's cities, so cities added on Destinations are already there (no blank screen).
// With no cities saved, it shows the cities of the plan on screen instead of "No cities yet" above a plan.
// ?guide=<slug> loads a travel guide's itinerary; ?cities=<slug,slug> adds those cities to the trip.
import React, { Suspense, lazy, useState } from 'react';
import { MessageCircle, MapPin, X } from 'lucide-react';
import { useFlowI18n } from '../services/i18nFlow';
import { AI_ENABLED } from '../services/brand';
import { useCities } from '../services/cityService';
import { citySlug } from '../services/slug';
import { setRoadmapState } from '../hooks/useRoadmap';
import { openAssistant } from '../services/assistant';
import { guidePlan } from '../services/guidePlans';
import { GUIDES } from './GuidePage';
import { ShareButton } from './molecules/ShareButton';

const ItineraryGenerator = lazy(() => import('./ItineraryGenerator').then((m) => ({ default: m.ItineraryGenerator })));
const TourBuilder = lazy(() => import('./TourBuilder').then((m) => ({ default: m.TourBuilder })));

export type PlannerMode = 'advisor' | 'builder';

/** Reads the start mode and applies ?guide= / ?cities= to the trip once (before the tabs render). */
export function plannerStart(path: string, search: string, cityIds: (slug: string) => string | undefined) {
  const q = new URLSearchParams(search);
  const mode: PlannerMode = path.startsWith('/tour-builder') || q.get('mode') === 'builder' ? 'builder' : 'advisor';
  const plan = guidePlan(q.get('guide'));
  const slugs = plan ? plan.cities : (q.get('cities') ?? '').split(',').filter(Boolean);
  const ids = slugs.map(cityIds).filter((id): id is string => Boolean(id));
  return { mode, plan, ids };
}

interface Props {
  roadmap: string[];
  onUpdateRoadmap: (next: string[]) => void;
  onNavigateToSpend?: () => void;
  onShowNotification?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const PlannerWorkspace: React.FC<Props> = ({ roadmap, onUpdateRoadmap, onNavigateToSpend, onShowNotification }) => {
  const { ft } = useFlowI18n();
  const cities = useCities();
  const [start] = useState(() => {
    const s = plannerStart(window.location.pathname, window.location.search, (slug) => cities.find((c) => citySlug(c) === slug)?.id);
    if (s.ids.length) setRoadmapState((prev) => [...prev, ...s.ids.filter((id) => !prev.includes(id))]);
    // A guide builds its trip straight away in the advisor tab (ItineraryGenerator reads ?guide= too).
    if (window.location.pathname !== '/planner') {
      const q = new URLSearchParams(window.location.search);
      if (s.mode === 'builder') q.set('mode', 'builder');
      const qs = q.toString();
      window.history.replaceState(null, '', `/planner${qs ? `?${qs}` : ''}`);
    }
    return s;
  });
  const [mode, setMode] = useState<PlannerMode>(start.mode);
  const [planCities, setPlanCities] = useState<string[]>([]);
  const shownPlanCities = mode === 'advisor' ? planCities : [];
  const guide = start.plan ? GUIDES.find((g) => g.slug === start.plan!.guide) : undefined;
  const tripCities = roadmap.map((id) => cities.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => Boolean(c));

  const pick = (m: PlannerMode) => {
    setMode(m);
    const q = new URLSearchParams(window.location.search);
    if (m === 'builder') q.set('mode', 'builder'); else q.delete('mode');
    const qs = q.toString();
    window.history.replaceState(null, '', `/planner${qs ? `?${qs}` : ''}`);
  };

  const tab = (m: PlannerMode, label: string) => (
    <button type="button" role="tab" id={`planner-tab-${m}`} aria-selected={mode === m} aria-controls={`planner-panel-${m}`}
      onClick={() => pick(m)}
      className={`min-h-[48px] px-5 rounded-full text-sm font-bold transition-colors ${mode === m ? 'bg-cedar text-white shadow' : 'text-slate-700 hover:bg-white'}`}>
      {label}
    </button>
  );

  return (
    <div>
      <div className="max-w-7xl mx-auto px-4 md:px-6 pt-8">
        <div className="rounded-3xl bg-white border border-slate-100 p-4 md:p-5 flex flex-col gap-4" data-planner-header>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-slate-900">{ft('planner.yourTrip')}:</span>
            {tripCities.length ? tripCities.map((c) => (
              <span key={c.id} className="inline-flex items-center gap-1 rounded-full bg-ivoire border border-gold/30 ps-3 pe-1 text-sm font-semibold text-slate-800">
                <MapPin className="w-3.5 h-3.5 text-gold-deep" aria-hidden="true" /> {c.name}
                <button type="button" onClick={() => onUpdateRoadmap(roadmap.filter((id) => id !== c.id))}
                  aria-label={ft('draft.removeCity', { city: c.name })} className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-white">
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </span>
            )) : shownPlanCities.length ? (
              <>
                {shownPlanCities.map((name) => (
                  <span key={name} className="inline-flex items-center gap-1 rounded-full bg-ivoire border border-gold/30 px-3 min-h-[36px] text-sm font-semibold text-slate-800">
                    <MapPin className="w-3.5 h-3.5 text-gold-deep" aria-hidden="true" /> {name}
                  </span>
                ))}
                <span className="text-xs text-slate-600">{ft('planner.inPlan')}</span>
              </>
            ) : <span className="text-sm text-slate-600">{ft('planner.noCities')}</span>}
          </div>
          {/* MSJ-203: the route as a public link (/planner?cities=…) that opens the same cities for whoever gets it. */}
          {tripCities.length > 0 && (
            <ShareButton path={`/planner?cities=${tripCities.map((c) => citySlug(c)).join(',')}`} label="share.route"
              title={tripCities.map((c) => c.name).join(', ')} />
          )}
          {guide && start.plan && (
            <p role="status" className="text-sm text-cedar font-semibold">
              {ft('planner.fromGuide', { title: guide.title, cities: tripCities.filter((c) => start.ids.includes(c.id)).map((c) => c.name).join(', '), n: start.plan.days })}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label={ft('planner.tabs')} className="inline-flex flex-wrap gap-1 rounded-full bg-slate-100 p-1">
              {tab('advisor', ft(AI_ENABLED ? 'planner.tab.advisor' : 'planner.tab.advisor.off'))}
              {tab('builder', ft('planner.tab.builder'))}
            </div>
            <button type="button" onClick={() => openAssistant('advice')}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full text-sm font-semibold text-cedar hover:bg-ivoire">
              <MessageCircle className="w-4 h-4" aria-hidden="true" /> {ft('planner.chat')}
            </button>
          </div>
          <p className="text-xs text-slate-600">{ft(mode === 'advisor' ? 'planner.tab.advisorHint' : 'planner.tab.builderHint')}</p>
        </div>
      </div>
      <div role="tabpanel" id={`planner-panel-${mode}`} aria-labelledby={`planner-tab-${mode}`}>
        <Suspense fallback={<div className="min-h-[40vh]" />}>
          {mode === 'advisor'
            ? <ItineraryGenerator roadmap={roadmap} onNavigateToSpend={onNavigateToSpend} onShowNotification={onShowNotification} onPlanCities={setPlanCities} />
            : <div className="max-w-7xl mx-auto px-4 md:px-6 py-8"><TourBuilder roadmap={roadmap} onUpdateRoadmap={onUpdateRoadmap} /></div>}
        </Suspense>
      </div>
    </div>
  );
};
