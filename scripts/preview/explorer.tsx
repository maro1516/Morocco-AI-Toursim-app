// Dev-only preview of the Explorer rank with sample stamps, for screenshots and the Norman audit (MSJ-355).
// Usage: /scripts/preview/explorer.html?stage=none|curious|medina|atlas|sahara|caravan|error&lang=fr
import React from 'react';
import ReactDOM from 'react-dom/client';
import '../../index.css';
import { setLang, type Lang } from '../../services/i18n';
import { ExplorerRank } from '../../components/ExplorerRank';
import { explorerRank, type ExplorerInput } from '../../services/explorer';
import type { ExplorerData } from '../../hooks/useExplorerData';

const q = new URLSearchParams(location.search);
const lang = (q.get('lang') as Lang) || 'en';
setLang(lang);
document.documentElement.lang = lang;
document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
const regions = (n: number) => Array.from({ length: n }, (_, i) => `R${i}`);
const STAGES: Record<string, Partial<ExplorerInput>> = {
  none: {}, curious: { regionsVisited: regions(1) }, medina: { regionsVisited: regions(2) },
  atlas: { regionsVisited: regions(4), placeIds: ['iml-19'] }, sahara: { regionsVisited: regions(6), placeIds: ['iml-19', 'mer-04'] },
  caravan: { regionsVisited: regions(12) }, error: { hasPlanned: true },
};
const stage = q.get('stage') || 'medina';
const input: ExplorerInput = { regionsVisited: [], totalRegions: 12, placeIds: [], hasPlanned: false, hasSaharaPack: false, ...STAGES[stage] };
const data: ExplorerData = { stamps: [], placeIds: input.placeIds, input, rank: explorerRank(input), status: stage === 'error' ? 'error' : 'ready', citiesReady: true };

ReactDOM.createRoot(document.getElementById('root')!).render(
  <div className="max-w-3xl mx-auto px-4 py-10"><ExplorerRank data={data} /></div>,
);
