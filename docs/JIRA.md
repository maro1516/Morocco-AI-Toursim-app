# Jira map — project MSJ (moroccosojourn.atlassian.net)

cloudId `858c360b-6333-4741-a67d-cf56d8d9a8e1`. Done status transition id: `51` (Terminé).
Agents: read this file instead of searching Jira. Only call Jira in /handoff (close finished tasks)
or to add a new human blocker to MSJ-95.

## Epics
| Epic | Key |
| --- | --- |
| TRL6 · Sprint 1 | MSJ-91 |
| TRL7 · Sprint 2 | MSJ-92 |
| TRL8 · Sprint 3 | MSJ-93 |
| TRL9 · Sprint 4 | MSJ-94 |
| HUMAN · admin, accounts, payments | MSJ-95 |
| PARKED · after TRL9 | MSJ-96 |
| SUPERSEDED · old Django/GCP plan | MSJ-97 |

## Gate issues
TRL6 MSJ-101 · TRL7 MSJ-107 · TRL8 MSJ-115 · TRL9 MSJ-80

## Backlog ID → Jira key (agent work)
| ID | Key | ID | Key | ID | Key |
| --- | --- | --- | --- | --- | --- |
| S1-01 | MSJ-98 (done) | S2-01 | MSJ-102 | S3-01 | MSJ-108 |
| S1-04/05 | MSJ-23 | S2-02 | MSJ-43 | S3-02 | MSJ-109 |
| S1-06 | MSJ-22 | S2-03 | MSJ-103 | S3-03 | MSJ-64 |
| S1-07 | MSJ-5, 19, 20, 21, 24, 57, 82 | S2-04 | MSJ-55 | S3-04 | MSJ-110 |
| S1-08 | MSJ-30 | S2-05 | MSJ-47 | S3-05 | MSJ-65 |
| S1-09 | MSJ-99 | S2-06 | MSJ-104 | S3-06 | MSJ-28, MSJ-12 |
| S1-10 | MSJ-100 | S2-07 | MSJ-105 | S3-07 | MSJ-66 |
| S1-11 | MSJ-44 | S2-08 | MSJ-45 | S3-08 | MSJ-111 |
| S1-12 | MSJ-29 | S2-09 | MSJ-9 | S3-09 | MSJ-112 |
| S1-14 | MSJ-90 | S2-10 | MSJ-67 | S3-10 | MSJ-113 |
| S1-15 | MSJ-101 | S2-11 | MSJ-40 | S3-11 | MSJ-114 |
| S4-01 | MSJ-116 | S2-13 | MSJ-106 | S3-13 | MSJ-115 |
| S4-02 | MSJ-117 | S2-14 | MSJ-42 | S4-05 | MSJ-119 |
| S4-03 | MSJ-118 | S2-15 | MSJ-107 | S4-06 | MSJ-120 |
| S4-04 | MSJ-61 | S4-07 | MSJ-121 | S4-08 | MSJ-80 |

Other TRL6 issues covered by the schema or wiring: MSJ-1, 3, 7, 8, 13, 14, 15, 16, 17, 18, 25, 58, 59, 83.
Other TRL7: MSJ-31, 32, 51, 78, 86. Other TRL8: MSJ-4 (Google sign-in), MSJ-34 (tax), MSJ-50 (affiliate, depends on H6).

## Human work (epic MSJ-95), due at the gate shown
| H | Key | Item | Due | Cost |
| --- | --- | --- | --- | --- |
| H1 | MSJ-122 | Lovable import, GitHub sync, connect Supabase | TRL6 | free |
| H2 | MSJ-123 | Link GitHub to Claude | TRL6 | free |
| H3 | MSJ-124 | New Gemini key in Supabase secrets | TRL6 | free |
| H4 | MSJ-125 | Gemini paid billing + budget cap | TRL7 | usage, cap $20/mo |
| H5 | MSJ-126 | 5-10 beta users, 7-day beta | TRL7 | free |
| H6 | MSJ-127 | Approve revenue model | TRL8 | free |
| H7 | MSJ-128 | Payment provider onboarding | TRL8 | per-transaction fees |
| H8 | MSJ-129 | Legal entity that sells | TRL8 | free |
| H9 | MSJ-130 | CNDP declaration + transfer authorisation | TRL8 | check CNDP |
| H10 | MSJ-131 | Counsel review of legal docs | TRL8 | quote |
| H11 | MSJ-132 | Domain name | TRL8 | ~$10-20/yr |
| H12 | MSJ-133 | Lovable Pro (custom domain) | TRL8 | $25/mo |
| H13 | MSJ-134 | Supabase Pro | TRL8 | $25/mo |
| H14 | MSJ-135 | Google OAuth consent screen | TRL8 | free |
| H15 | MSJ-136 | Email sending account + DNS | TRL8 | free tier |
| H16 | MSJ-137 | Support channel account | TRL8 | free |
| H17 | MSJ-138 | Live payment + refund test | TRL8 | one small payment |

## Perk benchmark (business travel gaps)
| Item | Key |
| --- | --- |
| Epic: close the business-travel gaps | MSJ-217 |
| Approvals: routing, bulk, swipe (ADR-011) | MSJ-218 |
| Travel policy per group, hotel block list | MSJ-219 |
| Spend dashboard, cost centres | MSJ-222 |
| Card transactions, receipt matching | MSJ-220 |
| Per diems and mileage | MSJ-221 |
| Supplier invoices, duplicates | MSJ-223 |
| AI receipts (behind the AI switch) | MSJ-224 |
| Duty of care | MSJ-225 |
| MFA and passkeys | MSJ-226 |
| MCP server (read-only first) | MSJ-227 |

