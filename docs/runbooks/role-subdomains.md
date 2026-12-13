# Runbook: role subdomains (ADR-019 step 2)

admin., partner., driver. and business.moroccoaitour.com (and admin.pp., … for preprod) are served by Firebase Hosting,
like the rest of the site (owner's choice, 2026-12-12: stay on Firebase). Each subdomain is a new DNS record; the apex,
www and pp records do not change.

## 1. Firebase console (owner), project gen-lang-client-0843107815 -> Hosting
- Production site (the one serving moroccoaitour.com): Add custom domain, four times: admin.moroccoaitour.com,
  partner.moroccoaitour.com, driver.moroccoaitour.com, business.moroccoaitour.com.
- Preprod site `moroccoaitour-pp`: admin.pp.moroccoaitour.com, partner.pp…, driver.pp…, business.pp….
Firebase shows, for each name, the record to set (a CNAME to gen-lang-client-0843107815.web.app, like www and pp today)
and sometimes a TXT record to prove the domain. Use exactly what it shows.

## 2. DNS at Spaceship (owner's yes on the exact list first)
For each of the 8 names: `CNAME <name> gen-lang-client-0843107815.web.app` (TTL 1800), plus any TXT Firebase asks for.
Do not touch the apex, www or pp records.

## 3. Supabase Auth -> URL configuration (owner)
- Production project: add `https://*.moroccoaitour.com/**` to Redirect URLs (keep the site URL moroccoaitour.com).
- Preprod project: add `https://*.pp.moroccoaitour.com/**`.
Without it, Google sign-in and e-mail links started on a subdomain come back to the apex instead.
Google Cloud needs no change: Google returns to Supabase, which then returns to the app.

## 4. Checks once Firebase shows the certificates as active
- https://admin.pp.moroccoaitour.com opens the admin console (signed in as admin) or the sign-in prompt.
- https://business.pp.moroccoaitour.com/vat opens the VAT screen (served by the /vat rewrite, not a 404).
- Sign in on pp.moroccoaitour.com, open admin.pp.moroccoaitour.com: already signed in. Sign out there: signed out on pp.
- On a subdomain, the logo goes to the site; the console of another role goes to that role's subdomain.

## How Firebase serves them
Firebase cannot rewrite or send headers per host. So:
- Every screen address a subdomain uses (/leads, /audit, /plan, /profiles, /eco, /carbon, /manage, /spend, /events,
  /vat, /cards, /team, /policy, /wallet, /flight) has a rewrite to the noindex app shell in firebase.json.
- "/" on a subdomain serves the pre-rendered home for an instant, then the app shows the space.
- The subdomains stay out of search engines through the page's robots meta (set by the app on a space host) and the
  canonical, which points to the site.
vercel.json keeps a host rewrite for the same names, unused while the site is on Firebase.

## Rollback
Remove the CNAME records (or the custom domains in Firebase). The step-1 paths (/admin, /partner, /driver, /business)
keep working. The session cookies are harmless on the apex alone.
