#!/usr/bin/env bash
# Build, deploy to Firebase Hosting, smoke-test key routes, roll back to the previous release on failure.
# Usage: GOOGLE_APPLICATION_CREDENTIALS=/path/sa.json scripts/deploy.sh   (or be logged in with `firebase login`)
# Releases are kept in ../releases/<timestamp> so a rollback redeploys exactly what was live before.
set -u
APP=$(cd "$(dirname "$0")/.." && pwd)
RELEASES=${RELEASES:-$APP/../releases}
PROJECT=gen-lang-client-0843107815
SITE=${SITE:-https://gen-lang-client-0843107815.web.app}
FB=${FB:-npx --yes firebase-tools@13}
ROUTES="/ /destinations /destinations/merzouga /guides /guides/sahara-desert-trip /sahara /faq"
mkdir -p "$RELEASES"
deploy() { (cd "$1" && $FB deploy --only hosting --project "$PROJECT" --non-interactive >/dev/null 2>&1); }
smoke() { local bad=0; for p in $ROUTES; do c=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$SITE$p"); echo "  $p $c"; [ "$c" = 200 ] || bad=1; done; return $bad; }
(cd "$APP" && npm run build) || { echo "BUILD FAILED"; exit 3; }
PREV=$(ls -1d "$RELEASES"/*/ 2>/dev/null | tail -1)
TS=$(date +%Y%m%d-%H%M%S); mkdir -p "$RELEASES/$TS" && cp -r "$APP/dist" "$APP/firebase.json" "$RELEASES/$TS/"
deploy "$APP" || { echo "DEPLOY FAILED"; exit 2; }
sleep 5
if smoke; then echo "DEPLOY OK $TS"; else
  echo "SMOKE FAILED -> rolling back to ${PREV:-none}"
  [ -n "$PREV" ] && deploy "$PREV" && smoke; exit 1
fi
