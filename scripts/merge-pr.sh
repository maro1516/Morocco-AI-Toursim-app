#!/usr/bin/env bash
# MSJ-295: merge a PR only when every check on its head commit is green (free stand-in for required checks).
# Usage: scripts/merge-pr.sh <pr-number> [title]
# A failing preprod deploy (preprod-database / preprod-deploy) blocks promotion to master. While the preprod
# site itself is not set up (MSJ-273/295), ALLOW_PREPROD_RED=1 lets the release through with a warning.
set -euo pipefail
REPO=maro1516/Morocco-AI-Toursim-app
PR=${1:?pr number}
read -r SHA STATE BASE HEAD < <(gh api "repos/$REPO/pulls/$PR" --jq '"\(.head.sha) \(.mergeable_state) \(.base.ref) \(.head.ref)"')
if [[ "$BASE" == master && "$HEAD" != preprod && "$HEAD" != hotfix/* ]]; then echo "refused: only preprod or hotfix/* go into master"; exit 1; fi
RUNS=$(gh api "repos/$REPO/commits/$SHA/check-runs?per_page=100" --jq '[.check_runs[] | select(env.ALLOW_PREPROD_RED != "1" or (.name | startswith("preprod-") | not))] | map("\(.name)=\(.status)/\(.conclusion)") | join(" ")')
[[ "${ALLOW_PREPROD_RED:-}" == 1 ]] && echo "warning: preprod deploy results ignored (ALLOW_PREPROD_RED=1)"
echo "checks on ${SHA:0:7}: ${RUNS:-none}"
[[ -n "$RUNS" ]] || { echo "refused: no checks have run yet"; exit 1; }
if grep -qE "=(queued|in_progress)" <<<"$RUNS"; then echo "refused: checks still running"; exit 1; fi
if grep -qE "/(failure|cancelled|timed_out|action_required)" <<<"$RUNS"; then echo "refused: a check failed"; exit 1; fi
[[ "$STATE" == clean || "$STATE" == has_hooks ]] || { echo "refused: PR is $STATE"; exit 1; }
gh api -X PUT "repos/$REPO/pulls/$PR/merge" -f merge_method=merge ${2:+-f commit_title="$2"} --jq '"merged: \(.sha)"'
