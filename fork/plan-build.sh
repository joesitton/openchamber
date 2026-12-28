#!/bin/bash
# Decides which commit a run builds and prints it with its build details as
# key=value lines for $GITHUB_OUTPUT.
#
# Usage: plan-build.sh <sync|current> <fork commit> <upstream commit> <ISO 8601 UTC date>
#
# "sync" merges upstream first; "current" builds the fork commit as it is.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

mode=$1
fork=$(git rev-parse --verify --end-of-options "$2^{commit}")
upstream=$(git rev-parse --verify --end-of-options "$3^{commit}")
date=$4

case "$mode" in
  sync) commit=$("$here/merge-upstream.sh" "$fork" "$upstream" "$date") ;;
  current) commit=$fork ;;
  *) echo "Unknown mode: $mode" >&2; exit 2 ;;
esac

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
# Upstream's text, printed below as an output line: a line break in it could
# add a line of its own, such as another commit for the publish job to run.
if ! [[ $version =~ ^[0-9A-Za-z.+-]+$ ]]; then
  echo "Unexpected characters in the version of packages/electron/package.json" >&2
  exit 1
fi
stamp=$(tr -d ':-' <<< "${date%:*}")

echo "base=$fork"
echo "upstream=$upstream"
echo "commit=$commit"
echo "date=$date"
echo "synced_at=$(TZ=UTC git show -s --date=format-local:%Y-%m-%dT%H:%M:%SZ --format=%cd "$synced")"
echo "upstream_version=$version"
echo "tag=fork-${stamp/T/-}-${commit:0:12}"
