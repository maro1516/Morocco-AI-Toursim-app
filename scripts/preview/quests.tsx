// Dev-only preview of the rank and quests with sample progress, for screenshots and the Norman audit (MSJ-356).
// Usage: /scripts/preview/quests.html?stage=none|some|most|all|error|loading&lang=fr
import React from 'react';
import ReactDOM from 'react-dom/client';
import '../../index.css';
import { setLang, type Lang } from '../../services/i18n';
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
const regions = (n: number) => Array.from({ length: n }, (_, i) => `R${i}`);
const STAGES: Record<string, Partial<ExplorerInput>> = {
  none: {}, some: { regionsVisited: regions(2), placeIds: ['fes-02', 'rab-06', 'chf-03'] },
  most: { regionsVisited: regions(5), placeIds: ['fes-02', 'rab-06', 'mek-11', 'chf-03', 'iml-19'], hasSaharaPack: true },
  all: { regionsVisited: regions(12), placeIds: ['fes-02', 'rab-06', 'mek-11', 'mar-01', 'chf-03', 'iml-19', 'ess-05'], hasSaharaPack: true },
  error: { hasPlanned: true }, loading: {},
};
const stage = q.get('stage') || 'some';
const input: ExplorerInput = { regionsVisited: [], totalRegions: 12, placeIds: [], hasPlanned: false, hasSaharaPack: false, ...STAGES[stage] };
const data: ExplorerData = {
  stamps: [], placeIds: input.placeIds, input, rank: explorerRank(input),
  status: stage === 'error' ? 'error' : stage === 'loading' ? 'loading' : 'ready', citiesReady: true,
};
void loadCities();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <div className="max-w-3xl mx-auto px-4 py-10 space-y-6"><ExplorerRank data={data} /><ExplorerQuests data={data} /></div>,
);
