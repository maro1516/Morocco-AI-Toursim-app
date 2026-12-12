# Runbook: role subdomains (ADR-019 step 2)

admin., partner., driver. and business.moroccoaitour.com (and admin.pp., … for preprod) are served by Vercel.
The apex (moroccoaitour.com) can stay on Firebase meanwhile: each subdomain is a new DNS record, nothing existing changes.

## 1. Vercel (project moroccoaitour, team moroccoaitour)
Domains -> add, production (branch master): admin.moroccoaitour.com, partner.moroccoaitour.com,
driver.moroccoaitour.com, business.moroccoaitour.com.
Preprod (git branch `preprod`): admin.pp.moroccoaitour.com, partner.pp…, driver.pp…, business.pp….
Vercel lists, for each one, the record to set and, if asked, a TXT `_vercel` record proving the domain is ours.

## 2. DNS at Spaceship (owner)
For each of the 8 names: `CNAME <name> cname.vercel-dns.com` (or the value Vercel shows), plus the `_vercel` TXT if asked.
Do not touch the apex, www or pp records here: that is the Firebase -> Vercel cut-over (vercel-cutover.md).

## 3. Supabase Auth -> URL configuration (owner)
- Production project: add `https://*.moroccoaitour.com/**` to Redirect URLs (keep the site URL moroccoaitour.com).
- Preprod project: add `https://*.pp.moroccoaitour.com/**`.
Without it, Google sign-in and e-mail links started on a subdomain come back to the apex instead.
Google Cloud needs no change: Google returns to Supabase, which then returns to the app.

## 4. Checks once Vercel shows the certificates
- https://admin.pp.moroccoaitour.com opens the admin console (signed in as admin) or the sign-in prompt.
- Sign in on pp.moroccoaitour.com, open admin.pp.moroccoaitour.com: already signed in. Sign out there: signed out on pp.
- `curl -sI https://admin.pp.moroccoaitour.com/` shows `X-Robots-Tag: noindex, nofollow`.
- On a subdomain, the logo goes to the site; the console of another role goes to that role's subdomain.

## If the site stays on Firebase instead of Vercel
The code works on either host: the app maps the host onto the space. On Firebase, add the four names as custom domains
of the same Hosting site (Firebase shows the records to set at Spaceship). Firebase cannot send headers per host, so
the subdomains are kept out of search engines by the page's own robots meta and their canonical points to the site.

## Rollback
Remove the CNAME records (or the domains in Vercel). The step-1 paths (/admin, /partner, /driver, /business) keep working.
The session cookies are harmless on the apex alone.
