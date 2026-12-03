# Runbook: personal data breach

A breach is any loss, leak, unauthorised access to or change of personal data (accounts, bookings, expenses,
receipts, feedback). Draft pending counsel review (MSJ-131); follow it until counsel replaces it.

1. **Contain (first hour):** revoke the access path (rotate keys: `key-rotation.md`; fix or tighten the RLS policy
   with a migration; take a feature offline). Do not delete logs or data: they are evidence.
2. **Record** in `docs/ops/postmortems/<date>-breach.md`: when it started, when noticed, what data, how many people,
   which countries, cause, actions with times. Keep this record even if you decide not to notify.
3. **Assess the risk to people:** what could happen to them (fraud, embarrassment, loss of control of the account).
4. **Notify, if required (decide within 24 hours of noticing):**
   - Morocco (Law 09-08): inform the CNDP and follow its instructions; confirm the exact obligation with counsel.
   - Visitors in the EU/EEA/UK: if GDPR applies to them, notify the competent authority within 72 hours of becoming
     aware when the breach is likely to put people at risk, and tell the people directly when the risk is high.
   - Processors: Supabase and Google have their own breach duties towards us; check their status pages and emails.
5. **Tell affected users** in plain words: what happened, what data, what we did, what they should do
   (for example change their password), and how to reach us (privacy@moroccoaitour.com once MSJ-153 is done).
6. **Postmortem** within 5 days and a Jira Bug for each fix; re-run `supabase/tests/rls_isolation.sql`.
