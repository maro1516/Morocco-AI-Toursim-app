# Gate check TRL6 (MSJ-101) — 2 December 2026

Hosting moved from the planned Lovable staging URL to Firebase Hosting (moroccoaitour.com); checks run there.

| # | Gate condition | Status | Evidence / what is missing |
| --- | --- | --- | --- |
| 1 | A new user signs up (email or Google) and signs in | PASS (email) · Google pending | Supabase Auth email sign-up and sign-in live; Google needs the OAuth client (MSJ-135, human) |
| 2 | They generate an itinerary (Gemini via an Edge Function) and save it | PARTIAL | Itinerary generation and saving work; with no Gemini key the plan comes from the offline guide. Needs MSJ-124 (key) then MSJ-144 (live check) |
| 3 | They book an activity and file an expense with a receipt upload | PASS | Booking requests (18+), expenses with receipt upload to the private `receipts` bucket |
| 4 | A second user cannot see any of it | PASS | `supabase/tests/rls_isolation.sql`: expenses, receipts, avatars, feedback, admin RPCs (run 2026-12-02) |
| 5 | No Express, Django or Firebase backend code remains; CI is green | PASS (3 Dec) | Retired stack deleted (MSJ-100); Firebase is used only for hosting. GitHub linked (MSJ-123): CI green on master (run 47003522409) and preprod (47005204678): tsc, 191+ unit tests, build, e2e |

**Result: not passed yet (3 Dec 2026).** GitHub and CI are done. Remaining: the Gemini key (MSJ-184 B1), then the
live AI check (MSJ-144, agent, minutes after the key is set); optionally Google sign-in test (MSJ-183 A3).
