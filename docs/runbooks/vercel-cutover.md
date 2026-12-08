# Runbook: Firebase Hosting -> Vercel cut-over (MSJ-451)

Nothing here changes DNS or deletes Firebase without the owner's explicit go.

## State before cut-over
- Vercel project `moroccoaitour` (team moroccoaitour), Git-linked to maro1516/Morocco-AI-Toursim-app.
- Production branch `master` -> https://moroccoaitour.vercel.app ; `preprod` -> https://moroccoaitour-git-preprod-moroccoaitour.vercel.app
- Firebase Hosting still serves moroccoaitour.com (site gen-lang-client-0843107815) and moroccoaitour-pp.web.app.

## Checks on the Vercel URLs (both must pass)
1. `/`, `/guides/<any>`, `/privacy`, `/terms`, `/planner`, `/my-bookings`, `/nope` (404 page, status 404).
2. `/privacy.html` -> 308 to `/privacy`; `/assets/*` immutable; HTML `no-cache`.
3. Headers: CSP, HSTS, X-Frame-Options, COOP present; preprod URL sends `X-Robots-Tag: noindex` and robots `Disallow: /`.
4. `npm run audit:seo` and `npm run crawl` against the URL (`SITE_URL=<url>`).

## Cut-over (owner's go required)
1. Vercel -> Project -> Domains: add `moroccoaitour.com` and `www.moroccoaitour.com` (and `pp.moroccoaitour.com`
   assigned to branch `preprod`). Vercel shows the exact records to set.
2. At Spaceship DNS, replace the Firebase records with the ones Vercel shows (usually apex `A 76.76.21.21`,
   `www`/`pp` `CNAME cname.vercel-dns.com`, plus a `TXT _vercel` record if asked). Lower TTL to 300 a day before.
3. Wait for Vercel to issue certificates, then re-run the checks above on moroccoaitour.com.
4. Supabase Auth -> URL configuration: keep moroccoaitour.com; add the Vercel preview pattern if OAuth previews are needed.
5. Rollback: put the Firebase records back at Spaceship (Firebase site is untouched), or Vercel "Instant Rollback".

## After a week on Vercel (owner's go)
- Remove the Firebase deploy steps from deploy-prod.yml / deploy-preprod.yml (keep tests as optional CI).
- Disable (not delete) the Firebase Hosting sites.
