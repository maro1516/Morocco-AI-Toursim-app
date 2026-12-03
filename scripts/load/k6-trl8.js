// MSJ-66 / S3-07: load test against production.
// Target (BACKLOG S3-07): 50 concurrent users; p95 < 2 s for page and data calls, < 15 s for AI calls.
//
// Budget guard: the site runs on the Firebase Spark plan (about 360 MB/day of hosting downloads).
// This test fetches compressed HTML only (no images, JS or CSS) and caps the run at about
// 1,500 page views, roughly 15-30 MB. Do not raise VUs or duration without checking that quota.
//
// AI scenario: 10 guest chat calls in total. Until the Gemini key is set (MSJ-124) the function
// answers 503 "not_configured", so this measures the function round trip only; the 15 s AI
// target is re-measured once AI is on (the guest limit of 20/hour caps the cost).
import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Trend } from 'k6/metrics';

const SITE = __ENV.SITE || 'https://moroccoaitour.com';
const SUPABASE = __ENV.SUPABASE_URL || 'https://bdketbmewlhnjbdzlkhb.supabase.co';
const KEY = __ENV.SUPABASE_KEY; // publishable key, public by design (RLS)

const pageTime = new Trend('page_ms', true);
const dataTime = new Trend('data_ms', true);
const aiTime = new Trend('ai_ms', true);

export const options = {
  scenarios: {
    browse: {
      executor: 'ramping-vus',
      exec: 'browse',
      startVUs: 0,
      stages: [
        { duration: '20s', target: 50 },
        { duration: '60s', target: 50 },
        { duration: '10s', target: 0 },
      ],
      gracefulRampDown: '5s',
    },
    ai: { executor: 'shared-iterations', exec: 'ai', vus: 2, iterations: 10, startTime: '25s', maxDuration: '90s' },
  },
  thresholds: {
    page_ms: ['p(95)<2000'],
    data_ms: ['p(95)<2000'],
    ai_ms: ['p(95)<15000'],
    'checks{kind:page}': ['rate>0.99'],
    'checks{kind:data}': ['rate>0.99'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'max'],
};

const PAGES = [
  '/',
  '/destinations',
  '/destinations/marrakech',
  '/destinations/fes',
  '/destinations/merzouga',
  '/guides',
  '/guides/marrakech-in-3-days',
  '/planner',
  '/faq',
];
const HTML = { headers: { 'Accept-Encoding': 'gzip, br', Accept: 'text/html' } };
const API = () => ({ headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Accept-Encoding': 'gzip' } });

export function setup() {
  // Wake the free-tier database (it hibernates when idle) so the cold start is not counted.
  for (let i = 0; i < 3; i++) {
    const r = http.get(`${SUPABASE}/rest/v1/cities?select=id&limit=1`, API());
    if (r.status === 200) break;
    sleep(5);
  }
}

export function browse() {
  group('page', () => {
    const path = PAGES[Math.floor(Math.random() * PAGES.length)];
    const r = http.get(SITE + path, HTML);
    pageTime.add(r.timings.duration);
    check(r, { 'page 200': (x) => x.status === 200 }, { kind: 'page' });
  });
  sleep(1 + Math.random() * 2);
  group('data', () => {
    const q = Math.random() < 0.5
      ? '/rest/v1/cities?select=id,name,region,lat,lng&order=name'
      : '/rest/v1/places?select=id,name,category,city_id&limit=50';
    const r = http.get(SUPABASE + q, API());
    dataTime.add(r.timings.duration);
    check(r, { 'data 200': (x) => x.status === 200 }, { kind: 'data' });
  });
  sleep(1 + Math.random() * 2);
}

export function ai() {
  const r = http.post(
    `${SUPABASE}/functions/v1/ai`,
    JSON.stringify({ task: 'chat', question: 'What is the best month to visit Fes?' }),
    { headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: `Bearer ${KEY}`, Origin: SITE }, timeout: '30s' },
  );
  aiTime.add(r.timings.duration);
  // 200 = answered; 503 not_configured and 429 rate_limited are handled answers, not failures.
  check(r, { 'ai handled': (x) => [200, 429, 503].includes(x.status) }, { kind: 'ai', status: String(r.status) });
  sleep(3);
}
