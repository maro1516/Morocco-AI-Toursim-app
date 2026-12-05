import { useEffect, useMemo, useState } from 'react';
import { useCities } from '../services/cityService';
import { useAuth } from './useAuth';
import { dataService } from '../services/dataService';
import { getTripPack } from '../services/tripPack';
import { computeStamps, visitedCities, type Stamp, type StampSources } from '../services/delight';
import { explorerRank, type ExplorerInput, type ExplorerRank } from '../services/explorer';

// MSJ-245 + MSJ-355: the one place that gathers the visitor's own passport data (roadmap and pack on this device,
// saved trips through RLS). PassportStamps and ExplorerRank both read it, so nothing is fetched twice.

const LAST_ITINERARY_KEY = 'mat_last_itinerary_v1';

function readRoadmap(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem('mat_roadmap_v1') ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}
const hasLocal = (key: string) => { try { return Boolean(localStorage.getItem(key)); } catch { return false; } };

export interface ExplorerData {
  /** Labels of special stamps are i18n keys, translated when shown. */
  stamps: Stamp[];
  placeIds: string[];
  input: ExplorerInput;
  rank: ExplorerRank;
  /** 'loading' while trips saved to the account are read; 'error' when that read failed (device data still counts). */
  status: 'loading' | 'ready' | 'error';
  citiesReady: boolean;
}

/** `enabled=false` skips the account read (a parent already holds the data and passes it down). */
export function useExplorerData(enabled = true): ExplorerData {
  const cities = useCities();
  const { currentUser: user } = useAuth();
  const [savedLocations, setSavedLocations] = useState<string[]>([]);
  const [hasSavedTrip, setHasSavedTrip] = useState(false);
  const [status, setStatus] = useState<ExplorerData['status']>(user && enabled ? 'loading' : 'ready');

  useEffect(() => {
    if (!enabled) return;
    if (!user) { setSavedLocations([]); setHasSavedTrip(false); setStatus('ready'); return; }
    let live = true;
    setStatus('loading');
    dataService.getItineraries()
      .then((trips) => {
        if (!live) return;
        setHasSavedTrip(trips.length > 0);
        setSavedLocations(trips.flatMap((tr) => (tr.itinerary ?? []).map((d) => d.location)));
        setStatus('ready');
      })
      .catch(() => { if (live) setStatus('error'); });
    return () => { live = false; };
  }, [user, enabled]);

  return useMemo(() => {
    const src: StampSources = {
      roadmapIds: readRoadmap(),
      savedTripLocations: savedLocations,
      hasPlanned: hasLocal(LAST_ITINERARY_KEY),
      hasSaharaPack: Boolean(getTripPack()),
      hasSavedTrip,
    };
    const stamps = computeStamps(src, cities, (k) => k);
    const regionStamps = stamps.filter((s) => s.kind === 'region');
    const placeIds = visitedCities(src, cities).map((c) => c.id);
    const input: ExplorerInput = {
      regionsVisited: regionStamps.filter((s) => s.unlocked).map((s) => s.label),
      totalRegions: regionStamps.length,
      placeIds,
      hasPlanned: src.hasPlanned,
      hasSaharaPack: src.hasSaharaPack,
    };
    return { stamps, placeIds, input, rank: explorerRank(input), status, citiesReady: cities.length > 0 };
  }, [cities, savedLocations, hasSavedTrip, status]);
}
