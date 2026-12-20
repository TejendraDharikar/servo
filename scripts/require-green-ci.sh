#!/usr/bin/env bash
# Fails unless every required CI job passed for the given commit, so only tested code reaches
# production. Usage: require-green-ci.sh <commit-sha>    Needs: gh (authenticated), GITHUB_REPOSITORY.
set -euo pipefail

commit="$1"
# Job names from .github/workflows/ci.yml. Keep in step with that file.
required_jobs=(
  "Lint, types, unit and integration tests, build"
  "Browser smoke test (Docker stack)"
)

# filter=latest: a job that was re-run counts by its newest run.
conclusions=$(gh api "repos/${GITHUB_REPOSITORY}/commits/${commit}/check-runs?filter=latest&per_page=100" --paginate \
  --jq '.check_runs[] | "\(.name)\t\(.status)\t\(.conclusion)"')

failed=0
for job in "${required_jobs[@]}"; do
  # The same commit can be checked twice (its push and its pull request); one pass is enough.
  runs=$(printf '%s\n' "$conclusions" | awk -F'\t' -v job="$job" '$1 == job')
  if printf '%s\n' "$runs" | awk -F'\t' '$3 == "success" { found = 1 } END { exit !found }'; then
    echo "CI job \"${job}\": success"
  elif printf '%s\n' "$runs" | awk -F'\t' 'NF && $2 != "completed" { found = 1 } END { exit !found }'; then
    echo "::error::CI job \"${job}\" is still running for ${commit}. Run this again once it has passed."
    failed=1
  else
    state=$(printf '%s\n' "$runs" | awk -F'\t' 'NF { print $3; exit }')
    echo "::error::CI job \"${job}\" is \"${state:-not run}\" for ${commit}. Deploy a commit whose CI passed."
    failed=1
  fi
done
exit "$failed"
