---
description: Daily production health check (Sprint 4 onwards)
---
Delegate to devops-sre:
1. Supabase: security and performance advisors, Edge Function error logs for the last 24h,
   auth errors, database size.
2. `ai_usage`: calls and estimated Gemini cost for the last 24h, top 5 users by calls.
3. Error tracker: new issues and error rate against the SLO.
4. Uptime: availability for the last 24h and 30 days.
Append a dated 5-line summary to `docs/ops/log.md`. Open an incident in `docs/ops/incidents/`
for anything breaching an SLO, and tell Marouane.
