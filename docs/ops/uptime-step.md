# Uptime step for the daily site audit (MSJ-111)

Add this paragraph at the top of the "Morocco AI Tour daily site audit" scheduled task prompt (claude.ai → scheduled
tasks → edit), and replace its rule "mock finance features … must stay hidden" with the demo-profile rule below.

> Step 0 — uptime check (SLO 99.5%): fetch https://moroccoaitour.com/ , /destinations , /destinations/merzouga ,
> /guides , /guides/sahara-desert-trip , /sahara , /faq and record each HTTP status (fall back to
> https://gen-lang-client-0843107815.web.app with the same paths if the domain cannot be fetched). If ANY route is not
> 200, the FIRST line of the final summary must be "ALERT: site check failed — <routes and codes>", and create a Jira Bug
> under MSJ-93 titled "[Uptime] <route> returned <code> on <date>" unless one exists for today. If all are 200, start the
> summary with "Uptime: 7/7 routes 200".

> Rule: company finance tools (wallet, virtual cards, VAT, team, events, flight status, eco, carbon) may appear only
> inside a clearly labelled demo profile ("View as a profile", MSJ-180) with the "Sample data only" banner; outside a demo
> profile they must stay hidden. No payment UI anywhere. Public text must not claim live AI answers while
> data/site.json aiEnabled is false (MSJ-181).
