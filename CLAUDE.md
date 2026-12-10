# Morocco AI Tour — agent operating manual

Read this file, then `docs/STATE.md`. Do NOT explore the repo to "get context":
`docs/CODEMAP.md` says where everything is. Re-analysing the codebase each run is
the single biggest token cost on this project; the docs below exist to avoid it.

## What this is
AI travel platform for Morocco: itinerary generation, bookings (riads, activities,
bazaar), plus a corporate layer (expenses, virtual cards, travel policies, VAT).
Goal: TRL9, i.e. proven with paying customers in production. One sprint = one TRL step.

## Target stack (decided: see docs/DECISIONS.md)
- Frontend: React 19 + Vite + TypeScript, static build hosted on **Firebase Hosting**
  (project `gen-lang-client-0843107815`, free Spark plan) at https://moroccoaitour.com (ADR-009).
- Backend: **Supabase** project `bdketbmewlhnjbdzlkhb` (eu-west-1): Postgres with RLS,
  Auth (email + Google), Storage (`receipts` bucket), Realtime (`notifications`),
  Edge Functions for every AI call.
- AI: Gemini, called ONLY from the `ai` Edge Function (one function, task router, rate
  limit, `ai_usage` log). Every AI feature falls back to the offline guide
  (`services/guide.ts`) so chat, itineraries and maps always work.
- Data: Morocco destinations live in `data/morocco.json` (single source: bundled for
  offline + `npm run seed:gen` -> `supabase/seed/morocco_seed.sql`).
- Retired (deleted 2026-12-01): Express server, Django, Firestore, Docker/nginx/App Engine/Netlify.
- Rule: never show invented numbers, users, prices or payments. Empty states instead.

## Where things are
- `docs/STATE.md`     current sprint, last run, next tasks, blockers. Update at end of run.
- `docs/BACKLOG.md`   the only task list. Task IDs `S{sprint}-{nn}`, `L-{nn}` (long-lead).
- `docs/CODEMAP.md`   one line per source file: purpose, data deps, sprint action.
- `docs/DECISIONS.md` architecture decisions (ADRs). Add one when you change direction.
- `docs/JIRA.md`     Jira project MSJ: epic keys and the backlog-ID → issue-key map.
- `supabase/migrations/` schema. Never edit an applied migration; add a new one.
- `.claude/agents/`   personas. `.claude/commands/` run commands.

## Reading code (Graphify)
- Code structure questions (definitions, callers, impact, tests, file deps): use Graphify
  first (`graphify_find`, `graphify_callers`, `graphify_impact` with `include_risk=true`,
  `graphify_tests_for`, `graphify_file_neighbors`, `query_graph`), before grep or whole files.
- Then read only the relevant line ranges, not whole files.
- Compare the result's `commitSha` with `git rev-parse HEAD`; if they differ, read the
  current file for anything changed since (`git diff --name-only <sha> HEAD`).

## Commands
- `npm ci` · `npm run dev` · `npx tsc --noEmit` · `npx vitest run` · `npm run build`
- `/next-task [persona]` · `/sprint <n>` · `/gate-check <n>` · `/handoff` · `/ops-check`

## Rules
1. Start: read STATE.md, then only your task's lines in BACKLOG.md and the CODEMAP rows it names.
2. Never read `node_modules/`, `dist/`, `package-lock.json`, `supabase/.temp/`.
3. Work through the persona that owns the task (`owner:` in BACKLOG.md).
4. Every data rule is enforced in Postgres (RLS + guard triggers), never only in the UI.
5. No secrets in the frontend. Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
6. No silent fallbacks: if AI fails, the UI says so. Canned text is labelled as such.
7. Definition of done: tsc clean, tests pass, build passes, Supabase advisors show no new
   security warnings, BACKLOG checkbox ticked with a one-line evidence note.
8. Touched a file's purpose or deps? Update its CODEMAP row.
9. Work autonomously. Administrative work (accounts, legal, filings, real users) is deferred to the
   latest gate that needs it and tracked in Jira epic **MSJ-95 (HUMAN)**. When you hit one: make sure
   an issue exists there (why, what it blocks, due gate, workaround, cost), link it as blocking the
   gate issue, use the workaround, and continue with the next autonomous task. Never fake a human step.
10. Interrupt Marouane ONLY when a payment blocks the next step. Send it as a push notification when
    that tool exists, otherwise as the first lines of your reply, in exactly this form:
    `Payment needed: <what>` / `Amount: <exact amount, currency, one-off or monthly> (checked <date>, <source>)`
    / `Pay here: <link>` / `Why: <one line>` / `Why we can't move on without it: <one line>` / `Jira: MSJ-<n>`.
    Label that issue `payment`. Look the price up the day you ask; never quote from memory.
11. Do not ask Marouane about anything else mid-sprint. Decisions within the plan are the personas'.
12. End every run with `/handoff` (it also syncs finished tasks to Jira).
