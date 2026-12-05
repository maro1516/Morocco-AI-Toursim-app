# Don Norman Principles UX Audit Report: Company tools (Perk benchmark, epic MSJ-217)

Skill: `.claude/skills/don-norman-principles-audit` (with `ui-ux-pro-max` rule checks and the `ui-design-review` lens on
tokens and hierarchy). Date: 2026-12-05. Build: branch `feat/MSJ-217-perk-business` (preprod + master merged).
Screens: the dev-only preview `scripts/preview/business.html` with sample data, Playwright at 390×844 and 1366×850,
EN/FR/AR. Screenshots: `docs/ux/shots/2026-12-05-company-tools/`. Automated checks on every screen: no page errors,
no horizontal overflow on phones, tap targets ≥ 44 px, axe clean in each component test.

Tasks walked: (1) employee claims a per diem for a trip, (2) cardholder understands why the card is paused and fixes it,
(3) finance enters a card charge and reads the spend dashboard, (4) staff send a supplier invoice that looks duplicated,
(5) travel manager sees who travels where and calls an emergency number, (6) admin sets up two-step sign-in,
(7) employee connects Claude, (8) finance approves claims (MSJ-218 inbox).

## Executive Summary
Strengths: one "Company tools" entry with a card per tool that says what it does; every rule enforced in Postgres and
explained in place; every action answers in a live status line; nothing is typed that the system can compute
(per diem, mileage); duplicates warn but never block; AI promises nothing while it is switched off.
Weaknesses left: the approvals inbox (MSJ-218) and the older Spend tabs are still English-only (MSJ-205); the duty-of-care
pin map has no outline, so it is a hint rather than a map.

**Overall Score (company tools)**: 8.5/10 — before this run the corporate area scored about 6/10 on the same checklist
(English-only screens, an "AI will auto-fill" promise while AI is off, approval buttons under 44 px, amounts formatted two ways).
Site-wide score stays 7/10 (2026-12-05 audit) until MSJ-205 translates the remaining corporate tabs.
**Critical Issues**: 0 · **High Priority Issues**: 0 (2 found and fixed during the audit)

## Principle Evaluations

### 1. Discoverability — Good
- One hub, ten tools, each a card with a plain description (screenshot `phone-hub-*`). Only restricted tools carry an
  audience chip ("For finance"); a chip on every card said nothing, so it was removed during the audit.
- Lazy-loaded: the Spend screen does not pay for the tools until the tab is opened.
- Left (Low): an employee sees "Policy groups and blocked places" described in manager terms; inside, a read-only note explains.

### 2. Affordance — Good
- Cards are full buttons with hover and focus rings; primary/secondary buttons use the MSJ-310 tokens; destructive actions
  are red text buttons that open an inline confirmation instead of acting at once.
- Phone numbers in duty of care are large tap targets with a phone icon (`tel:` links).

### 3. Signifiers — Good
- Every field has a visible label and, where needed, a hint (ERP code format, rate source, CSV columns).
- Status chips: "Overdue / Receipt missing / No claim yet / Claim and receipt in", "Possible duplicate",
  "Waiting for the manager / finance". The AI-filled form says "Filled in by AI from the receipt. Check each field".

### 4. Feedback — Good
- A polite live region on every panel names the result ("Charge saved and matched to a claim", "Per diem for Casablanca
  sent for approval", "Approved. It now goes to finance.").
- System states are told, not hidden: the paused-card banner says why and what to do; schedules say "Not sent yet";
  a missing rate says who must add it.

### 5. Mapping — Good (2 fixes during the audit)
- Fixed: the policy screen showed each person's name far from their dropdown on desktop, under a repeated "Policy groups"
  label; the name is now the dropdown's label, side by side.
- Fixed: on phones the invoice "Approve" wrapped away from "Reject"; the decision pair is now one group, "Open the file" apart.
- Previews sit next to the inputs they summarise (days × rate = total; km × rate = total).

### 6. Constraints — Excellent
- Buttons stay disabled until the input is valid, with the reason shown inline (VAT above amount, due before invoice date,
  ERP code characters, 6-digit code, trip ending before it starts, 0–5000 km).
- Found and fixed: `step="0.1"` made the browser refuse "87.36 km"; the field now takes any decimal (the database rounds).
- Hard rules live in the database: blocked places, card pause, computed per diems, no self-approval, 2FA for admin/finance,
  no full card numbers (a CSV with one is refused before anything is saved).
- Safe switch: 2FA enforcement can only be turned on from a session that already passed the second step.

### 7. Conceptual Models — Good
- Money is shown one way everywhere (`MAD 4,200.00`, reader's locale) — the approvals inbox was aligned during the audit;
  currencies are never added together ("Not included: 3 × EUR").
- AI honesty: with AI off, the receipt area says "Attach the receipt photo… then enter the details" and the "AI Assist"
  button is hidden (it used to insert canned text under an AI label, CLAUDE.md rule 6).
- RTL: date ranges are isolated as left-to-right so "12-10 → 12-08" no longer flips in Arabic (found and fixed).
- Left (Medium): MSJ-218 inbox and older Spend tabs are English inside FR/AR pages (MSJ-205).

## Prioritized Issues (open)
1. English-only approvals inbox and Spend tabs in FR/AR - Medium - Conceptual model — MSJ-205 slice (ratchet in place).
2. Duty-of-care map is pins on a blank box - Low - Mapping — add the official country outline from an open dataset or drop the map on phones.
3. Employee sees the policy tool described for managers - Low - Discoverability — audience-aware description.

## Fixed during this audit
Hub audience chips (noise) · KPI tiles invisible on the page background · cardholder rule line without context ·
invoice fields overflowing on phones · invoice decision buttons split · RTL date ranges · approvals tap targets and money
format · per-person policy dropdown mapping · "87.36 km" refused by the browser · "Add another device" wording.

## Limitations and Next Steps
Expert walk-through on sample data, not user testing; screens behind sign-in were rendered through the preview harness.
Next: owner applies migrations 040–047 on preprod, then a 5-user hallway test of tasks 1, 2 and 4 on phones (one Arabic
and one French speaker), and the MSJ-205 slice for the approvals inbox.
