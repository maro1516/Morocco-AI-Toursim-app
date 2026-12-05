// Dev-only preview of the share card section with sample progress, for screenshots and the Norman audit (MSJ-357).
// Usage: /scripts/preview/card.html?stage=some|all|none|error&lang=ar   (error = the canvas fails)
import React from 'react';
import ReactDOM from 'react-dom/client';
import '../../index.css';
import { setLang, type Lang } from '../../services/i18n';
import { ExplorerRank } from '../../components/ExplorerRank';
import { ExplorerShare } from '../../components/ExplorerShare';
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
  none: {}, some: { regionsVisited: regions(5), placeIds: ['fes-02', 'rab-06', 'mek-11', 'chf-03', 'iml-19'], hasSaharaPack: true, hasPlanned: true },
  all: { regionsVisited: regions(12), placeIds: ['fes-02', 'rab-06', 'mek-11', 'mar-01', 'chf-03', 'iml-19', 'ess-05'], hasSaharaPack: true, hasPlanned: true },
  error: { regionsVisited: regions(2), placeIds: ['fes-02'], hasPlanned: true },
};
const stage = q.get('stage') || 'some';
const input: ExplorerInput = { regionsVisited: [], totalRegions: 12, placeIds: [], hasPlanned: false, hasSaharaPack: false, ...STAGES[stage] };
const EMOJI = ['🕌', '🏺', '💙', '🐪', '🏛️', '🌆', '🏄', '💧', '🌵', '🏜️', '🪁', '🌅', '🗺️', '⭐', '🌙'];
const on = stage === 'all' ? 15 : stage === 'some' ? 8 : 3;
const stamps = EMOJI.map((emoji, i) => ({ id: `s${i}`, kind: 'region' as const, label: `S${i}`, emoji, unlocked: i < on }));
const data: ExplorerData = { stamps, placeIds: input.placeIds, input, rank: explorerRank(input), status: 'ready', citiesReady: true };
if (stage === 'error') HTMLCanvasElement.prototype.getContext = () => null;
void loadCities();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <div className="max-w-3xl mx-auto px-4 py-10 space-y-6"><ExplorerRank data={data} /><ExplorerShare data={data} name={q.get('noname') ? null : 'Amina Benali'} /></div>,
);
