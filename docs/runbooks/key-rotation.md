# Runbook: key rotation

Rotate at once if a key may have leaked (committed, pasted in a chat, shown in a screenshot), when someone with
access leaves, and otherwise every 12 months.

| Key | Where it lives | How to rotate |
| --- | --- | --- |
| Gemini API key | Supabase secret `GEMINI_API_KEY` | Google AI Studio / Cloud console → create new key restricted to the Generative Language API → `supabase secrets set GEMINI_API_KEY=<new>` → delete the old key → ask one question in the assistant to check. |
| Supabase service role key | Supabase only (Edge Functions read it automatically) | Supabase → Project settings → API → roll the key. Edge Functions pick it up; nothing in the repo uses it. |
| Supabase publishable (anon) key | `.env.production` (public by design) | Roll in Supabase, update `.env.production`, rebuild and deploy. |
| Firebase deploy service account | Owner's machine / CI secret only | Google Cloud → IAM → service account → new key → update the CI secret or local file → delete the old key. |
| Google OAuth client secret (when set up, MSJ-135) | Supabase Auth provider settings | Google Cloud → Credentials → reset secret → paste in Supabase → Auth → Providers → Google. |

After any rotation: run the Playwright smoke test and note the date in `docs/STATE.md`.
Never put a secret in the repo, a Jira comment or a chat.
