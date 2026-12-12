# Runbook: support and lead contact (MSJ-319)

How a message from a tourist or a partner reaches the right person, and what happens next.
Rules are enforced in Postgres (migration `20261205000033_support_leads.sql`); this page explains them.
Tests: `supabase/tests/leads_msj319_test.sql` (48 checks).

## Who answers what (MSJ-321, decided)

| Sender | Team | Who may own it | First reply (SLA, MSJ-322) |
| --- | --- | --- | --- |
| Partner or B2B (agency, riad, shop) | commercial | commercial agents, admins | 48 h by email/phone/in person; **24 h by form or WhatsApp** |
| Tourist (booking or trip question) | guide | guide agents, admins | 24 h |
| Data request (access, deletion) | privacy | admins only | 24 h |
| Anything else (unrouted) | founder | admins only | 24 h; the on-duty founder reviews unrouted mail once a day |

Guides never own a B2B lead (database constraint `leads_guide_not_b2b`).
Agents are added by an admin in `support_agents` (team `commercial` or `guide`); they are not app roles.

## Lead states (MSJ-320)

```mermaid
stateDiagram-v2
    [*] --> New: form, mail, WhatsApp, phone
    New --> Assigned: claimed or assigned
    New --> Lost: spam / duplicate (reason)
    Assigned --> Assigned: hand-over (commercial → guide allowed, never a B2B lead)
    Assigned --> Contacted: first outbound contact logged (stamps reply time)
    Assigned --> Lost: reason
    Contacted --> Qualified: needs and fit confirmed
    Contacted --> Lost: reason
    Qualified --> Booked: pilot signed / partner confirmed
    Qualified --> Lost: reason
    Booked --> [*]
    Lost --> [*]
```

- Owner and team change only while **Assigned**. Booked and Lost are final.
- **Contacted** cannot be set by hand: it follows the first outbound contact in the log.
- Lost always carries a reason. Every state, owner or team change is written to the contact log.

## Sequence (MSJ-325)

```mermaid
sequenceDiagram
    autonumber
    actor S as Sender (tourist or partner)
    participant DB as Supabase (leads, lead_contacts)
    participant T as Team (guide / commercial agents)
    participant F as On-duty founder (admin)
    S->>DB: submit_lead() from the form, or staff_record_lead() for mail / WhatsApp / phone
    DB->>DB: route by sender, set SLA due time, log "inbound"
    DB-->>T: notification "New … message" (privacy and unrouted: admins)
    T->>DB: assign_lead() (claim)
    T->>S: first reply (template team.first_reply)
    T->>DB: log_lead_contact(outbound) → Contacted, reply time stamped
    alt no reply before SLA
        DB-->>T: hourly job: "Reply overdue" (once per lead)
        DB-->>F: same warning to admins
    end
    T->>DB: move_lead(qualified) then move_lead(booked | lost, reason)
    F->>DB: daily: review founder-team leads, assign or close
```

The StickyFriend board holds the original sketches; these diagrams are the maintained copy.

## Daily routine (on-duty founder)

1. Admin console → **Leads** tab (or Account menu → **Leads inbox**; MSJ-332), or SQL: `select * from public.lead_sla_breaches();`
2. Assign or close every lead in team `founder` (template `founder.triage` when the sender type is unclear).
3. Check `privacy` leads: answer with `privacy.acknowledge`, verify the account holder, then act.

## Screens (MSJ-332)

- **Contact form**: /faq (section `#contact`) and the "Help & support" chat tab → `submit_lead`. Shows the database's
  "Too many messages" refusal as a rate-limit message.
- **Leads inbox**: Account menu → Leads inbox (admins and active agents; RLS decides which leads) and Admin console → Leads.
  Claim/assign (`assign_lead`), log a contact with a template (`log_lead_contact`), Qualified/Booked/Lost (`move_lead`),
  overdue badge from `lead_sla_breaches()`.
- **Admin console → Support agents**: adds (upsert) or removes rows in `support_agents` (admin-only RLS).
- Feature flags `contact_form`, `leads`, `admin.agents` (config/features.ts) are on in development and preprod only; add
  `production` once migration 033 is applied there.

## Templates (MSJ-323)

`data/contact-templates.json`, one set per team and state, EN and FR (AR after native proofreading, MSJ-207).
Log the key you used (`template_key`) when calling `log_lead_contact`. Never add a price, a date or availability
that a partner has not confirmed: bookings are requests until payments exist.

## Retention

Leads and their log are deleted 24 months after their last change (`purge-expired-leads`, 03:30 daily),
like other support records in the privacy policy. The log is append-only otherwise.

## API (all `security definer`, called from the app with the user's session)

| Function | Who | Effect |
| --- | --- | --- |
| `submit_lead(sender, message, email, phone, name, locale, path)` | anyone | new lead, channel `form`; 3 per contact per hour, 60 per 10 min overall |
| `staff_record_lead(sender, channel, message, …)` | agents, admins | new lead from mail, WhatsApp, phone, in person |
| `assign_lead(lead, owner, team?)` | admin; agent claiming a new lead of their team; owner handing over | → Assigned |
| `log_lead_contact(lead, kind, summary, channel?, template?)` | owner, admin | appends to the log; first outbound → Contacted |
| `move_lead(lead, state, lost_reason?, booking?)` | owner, admin | → Qualified, Booked or Lost |
| `lead_sla_breaches()` | staff | open leads with no reply past due |
