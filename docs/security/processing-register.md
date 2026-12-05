# Register of processing activities — company tools (draft)

Status: **draft for counsel**, prepared for the CNDP declaration (Law 09-08), tracked in Jira MSJ-185 (C2/C3).
Started 2026-12-05 with the Perk-benchmark company tools (epic MSJ-217). Controller for company data: the customer
company; Morocco AI Tour acts as processor. Hosting: Supabase eu-west-1 (Ireland) — transfer authorisation needed (MSJ-185).

| # | Processing | Data | People | Purpose | Who can see it | Retention | Ticket |
|---|---|---|---|---|---|---|---|
| P1 | Duty of care | Name, declared work trip city and dates (no live location, no GPS) | Employees of a customer company | Reach travellers in an emergency | Travel and finance managers of the same company (`company_travellers`); traveller can opt out | As long as the trip record; deleted with the account | MSJ-225 |
| P2 | Card transactions | Last 4 digits, amount, merchant, date | Cardholders | Match spend to claims; pause a card until receipts are in | Cardholder; finance of the company | Company accounting period (to confirm with counsel; Moroccan commercial law keeps accounting records 10 years) | MSJ-220 |
| P3 | Per diems and mileage | Trip city/dates, distance, from/to places | Employees | Reimburse travel at company rates | Employee; manager; finance | Same as P2 | MSJ-221 |
| P4 | Supplier invoices | Supplier, amounts, invoice file (may contain names) | Staff who submit; supplier contacts | Approve and pay suppliers | Submitter, approver, finance | Same as P2 | MSJ-223 |
| P5 | Spend reports by e-mail | Company totals and claim lines (no person names in the e-mail body) | Employees (claim lines in the CSV) | Finance reporting | The finance address the company chose | Not kept by us after sending; provider retention per its terms | MSJ-222 |
| P6 | AI receipt reading | Receipt image or PDF (may contain names, card last digits) | Employees | Pre-fill the claim form | Sent to Google Gemini (paid tier only) for the call | Not stored by us beyond the receipt file; provider per its paid-tier terms | MSJ-224 |
| P7 | Read-only assistant connector (MCP) | The caller's own trips, claims, approvals, policy | Signed-in users | Ask your own data from an AI assistant | The caller only (same RLS as the app); call log | Call log 90 days | MSJ-227 |

## Safeguards in place (code)
- Row Level Security on every table above; rules tested in `supabase/tests/*_msj21x/22x_test.sql`.
- No full card numbers anywhere (no column for it; CSV import refuses files that contain one).
- Duty of care is trip-based only; opt-out in Company tools › Duty of care.
- AI receipt reading refuses to run unless the paid Gemini tier is declared (`GEMINI_PAID_TIER`).

## Open for counsel
1. Retention periods P2–P4 (10-year accounting rule vs. minimisation).
2. Whether duty of care should be opt-in rather than opt-out for Moroccan employees.
3. Transfer authorisation wording for Supabase (Ireland), Google (Gemini) and the e-mail provider (P5).
