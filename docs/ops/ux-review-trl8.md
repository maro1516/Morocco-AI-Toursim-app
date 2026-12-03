# UX review for TRL 8 (MSJ-211) — 3 December 2026

**Scope:** 10 screens × 2 devices (phone 390×844, desktop 1440×900) × 3 languages (EN, FR, AR) = 60 screen checks,
plus the 12 end-to-end journeys. Screens: home, destinations, destination detail, planner, guide, Sahara mode, FAQ,
page not found, expenses (employee demo profile), VAT report (finance demo profile).
**Method:** Nielsen's 10 heuristics on the screenshots, plus automatic checks by `scripts/ux-review.mjs`: sideways
overflow, control size (WCAG 2.2 target size 24 px, comfort size 44 px), Latin words left on Arabic screens, axe
WCAG 2.1 AA. Re-run: `npm run build && npx vite preview --port 4173 &` then `node scripts/ux-review.mjs` (screenshots
in `ux/`, not committed).

Severity: **1** blocks a task or breaks trust · **2** makes a task hard or fails WCAG AA · **3** friction · **4** polish.

## Fixed in this review

| # | Sev | Heuristic | Finding | Fix |
| --- | --- | --- | --- | --- |
| U1 | 1 | Honesty (match between system and real world) | The VAT screen showed invented expenses and called hotel and meal VAT "recoverable", which Moroccan law excludes (CGI art. 106) | MSJ-34: real VAT report from the user's expenses, rules in Postgres, reasons per line, CSV |
| U2 | 2 | Honesty | With the AI switched off, the home H1 said "…with AI" and the planner said "let our AI craft…" | AI-off wording in EN/FR/AR (`aiKey()`), same flag as MSJ-181 |
| U3 | 2 | WCAG 1.4.3 | Inactive language buttons 4.34:1; "Restaurant" chip 3.07:1 at 10 px | slate-600 (≥ 7:1); amber-800 at 11 px |
| U4 | 2 | WCAG 2.5.3 | Language buttons show "FR" but are named "Français" (speech users cannot say what they see) | Names "Français (FR)", "English (EN)", "العربية (ع)" |
| U5 | 2 | WCAG 2.5.8 / phone ergonomics | Footer links, "Details", hero dots, breadcrumbs, "Split costs" under 24 px tall | 44 px targets; hero dots keep the thin bar inside a 44 px button |
| U6 | 2 | WCAG 1.4.11 / 2.4.7 | "Explain" help icons: 2.6:1 icon contrast, focus outline removed | slate-500 icon, visible focus ring, larger target |
| U7 | 3 | Consistency | Guide breadcrumbs in English on French and Arabic screens | Translated (nav.home, footer.guides) |
| U8 | 3 | Recognition | Expense form had no place for the supplier ICE needed to deduct VAT | Optional ICE field with 15-digit check and a one-line explanation |

**After the fixes** (same sweep, re-run on the final build): 0 axe serious/critical issues, 0 sideways overflow and
0 script errors on all 60 screen checks (before: 1-3 colour-contrast issues on every desktop screen). Controls under
24 px fell from up to 27 per screen to these exempt or equivalent cases only: labelled checkboxes whose whole row is
the target (Sahara packing list, planner), the planner's range slider, the inline "Wikimedia Commons" credit link, and
the map's attribution links and markers on desktop. e2e 12/12 with axe clean.

## Open, ticketed (not severity 1)

| # | Sev | Finding | Where it goes |
| --- | --- | --- | --- |
| O1 | 2 | Arabic screens are 50-98 % Latin text: destination data, guide bodies, Sahara mode, planner labels, expenses and the new VAT report are in English. French has the same gaps on the same screens (e.g. "Split costs with your group") | MSJ-205 (Arabic UI strings), MSJ-206 (Arabic content), MSJ-193; French covered by the same string extraction |
| O2 | 3 | Phone: 20-24 of 29 controls on home are under 44 px (between 24 and 44): passes AA, below the comfortable size | Raise in the MSJ-205 pass (same components) |
| O3 | 3 | Partner journey (pricing → request plan) and community journey (post → vote → share) do not exist yet, so they could not be reviewed | MSJ-196, MSJ-202 (review them when built) |
| O4 | 4 | "All 40 destinations" link on home is 20 px tall | Next UX pass |

## Task-success script for the 5 user tests (human, MSJ-213)
The moderated test script is in `docs/ops/user-tests.md` (5 tasks, success = done without help in the time limit,
target ≥ 80 %). Add one finance task now that the VAT report exists: *"Your company asks for the VAT on last quarter's
business expenses. Find out how much can be deducted and download the file for the accountant."* Success: the tester
reaches the VAT report, picks the quarter and downloads the CSV within 3 minutes.
