#!/usr/bin/env bash
# Rolls back one merged release (a merge commit) on preprod or master by reverting it in a new PR.
# Merging that PR into master triggers "Deploy production", the same reviewed path as any release.
# Code only: no database change ships with MSJ-416..419 (the trip draft lives in the browser's localStorage).
#
# Usage:  scripts/rollback-release.sh <merge-commit-sha> [master|preprod]
# Example (MSJ-416..419):  scripts/rollback-release.sh <sha of "Promote MSJ-416..419"> master
# Needs: git with push rights, and gh (GitHub CLI) signed in to open the PR.
#
# Faster, for the website only (no git change, seconds): Firebase console > Hosting > Release history >
# the release before the bad one > "Rollback". Then follow up with this script so master matches prod again.
set -euo pipefail

SHA="${1:?merge commit sha required}"
BASE="${2:-master}"
case "$BASE" in master|preprod) ;; *) echo "base must be master or preprod" >&2; exit 2 ;; esac

git fetch origin "$BASE"
git cat-file -e "${SHA}^{commit}" || { echo "unknown commit $SHA" >&2; exit 2; }
git merge-base --is-ancestor "$SHA" "origin/$BASE" || { echo "$SHA is not on $BASE" >&2; exit 2; }

PARENTS=$(git rev-list --parents -n 1 "$SHA" | wc -w)
BRANCH="rollback/${BASE}-${SHA:0:7}-$(date +%Y%m%d%H%M)"
git checkout -B "$BRANCH" "origin/$BASE"
if [ "$PARENTS" -gt 2 ]; then
  git revert --no-edit -m 1 "$SHA"   # merge commit: keep the base side
else
  git revert --no-edit "$SHA"        # squash or single commit
fi

npx tsc --noEmit
npm test --silent

git push -u origin "$BRANCH"
gh api "repos/{owner}/{repo}/pulls" -f title="Rollback ${SHA:0:7} on $BASE" -f head="$BRANCH" -f base="$BASE" \
  -f body="Reverts ${SHA} on ${BASE} (scripts/rollback-release.sh). Merge to roll back; on master this redeploys production." \
  --jq .html_url
echo "Open the PR above, check CI, merge it. On master, approve the 'Deploy production' run if asked."
