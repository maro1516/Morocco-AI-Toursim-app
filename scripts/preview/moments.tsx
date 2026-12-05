// Dev-only preview of the unlock moments (rank-up banner, quest note, sound toggle) for screenshots and the Norman audit (MSJ-358).
// Usage: /scripts/preview/moments.html?lang=ar   (&calm=1 is the OS setting, set in the browser, not here)
import React from 'react';
import ReactDOM from 'react-dom/client';
import '../../index.css';
import { setLang, type Lang } from '../../services/i18n';
import { ExplorerMoments } from '../../components/ExplorerMoments';
import { ExplorerRank } from '../../components/ExplorerRank';
import { ExplorerQuests } from '../../components/ExplorerQuests';
import { explorerRank, type ExplorerInput } from '../../services/explorer';
import { loadCities } from '../../services/cityService';
import type { ExplorerData } from '../../hooks/useExplorerData';

const q = new URLSearchParams(location.search);
const lang = (q.get('lang') as Lang) || 'en';
setLang(lang);
document.documentElement.lang = lang;
document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
const input: ExplorerInput = { regionsVisited: ['R0', 'R1'], totalRegions: 12, placeIds: ['fes-02', 'chf-03'], hasPlanned: true, hasSaharaPack: false };
const data: ExplorerData = { stamps: [], placeIds: input.placeIds, input, rank: explorerRank(input), status: 'ready', citiesReady: true };
void loadCities();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
    <ExplorerMoments moments={{ rankUp: 'medina', quests: ['blue-pearl'], dismissRank: () => undefined }} />
    <ExplorerRank data={data} />
    <ExplorerQuests data={data} fresh={['blue-pearl']} />
  </div>,
);
