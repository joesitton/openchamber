#!/bin/bash
# Prints the build details of a commit as the NAME=value lines the web build
# reads (packages/web/vite-fork-build.ts), for $GITHUB_ENV.
#
# Usage: build-details.sh <commit> <upstream main> <ISO 8601 UTC date>
set -euo pipefail

commit=$(git rev-parse --verify --end-of-options "$1^{commit}")
upstream=$(git rev-parse --verify --end-of-options "$2^{commit}")
date=$3

# When upstream last came in: the oldest commit on the fork's own line that
# already contains the newest upstream commit this build has.
included=$(git merge-base "$commit" "$upstream")
synced=$commit
while read -r candidate; do
  if git merge-base --is-ancestor "$included" "$candidate"; then
    synced=$candidate
    break
  fi
done < <(git rev-list --first-parent --reverse "$included..$commit")

version=$(git show "$commit:packages/electron/package.json" | jq -er .version)
# Upstream's text, printed below as a line of its own: a line break in it could
# set any other variable of the job.
if ! [[ $version =~ ^[0-9A-Za-z.+-]+$ ]]; then
  echo "Unexpected characters in the version of packages/electron/package.json" >&2
  exit 1
fi

echo "OPENCHAMBER_FORK_COMMIT=$commit"
echo "OPENCHAMBER_FORK_BUILT_AT=$date"
echo "OPENCHAMBER_FORK_UPSTREAM_VERSION=$version"
echo "OPENCHAMBER_FORK_SYNCED_AT=$(TZ=UTC git show -s --date=format-local:%Y-%m-%dT%H:%M:%SZ --format=%cd "$synced")"
