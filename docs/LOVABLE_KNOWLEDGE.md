# Project knowledge for Lovable (paste into Project settings → Knowledge)

Morocco AI Tour: AI travel platform for Morocco (itineraries, bookings, bazaar) with a corporate
layer (expenses, virtual cards, travel policies). Goal: paying customers in production (TRL9).

Backend: Supabase project bdketbmewlhnjbdzlkhb (eu-west-1). Use supabase-js only.
- Never call Gemini or any AI API from the browser. Call the Supabase Edge Functions.
- Never add Firebase, Express routes, fetch('/api/...') or localStorage as a data store.
- Every table has row-level security and guard triggers. Do not weaken them from the UI;
  if a write is rejected, show the error, do not work around it.
- Roles come from the user_roles table, not the profile.
- Receipts upload to storage bucket "receipts" at path <user_id>/<filename>.

Code conventions: TypeScript strict, no `any` in services, every async call has loading,
empty and error states, no empty catch blocks. Keep components in components/, data access in
services/. Read docs/CODEMAP.md to find files instead of scanning the repo.

Backlog and status: docs/BACKLOG.md and docs/STATE.md. Prefer mostly-visual tasks here;
data and security work is done by the engineering agents through GitHub.
