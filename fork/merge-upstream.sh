#!/bin/bash
# Merges an upstream commit into a fork commit without touching any branch or
# the working tree, and prints the resulting commit.
#
# Usage: merge-upstream.sh <fork commit> <upstream commit> <ISO 8601 date>
#
# Identity, date and message are fixed by the arguments, so every job of a run
# builds the same commit id from the same inputs. Nothing has to be pushed
# before the tests pass, and the publish job can prove it publishes what was
# tested. Exits 1 on a conflict, with the files on stderr.
set -euo pipefail

fork=$(git rev-parse --verify --end-of-options "$1^{commit}")
upstream=$(git rev-parse --verify --end-of-options "$2^{commit}")
date=$3

if git merge-base --is-ancestor "$upstream" "$fork"; then
  echo "$fork"
  exit 0
fi

status=0
tree=$(git merge-tree --write-tree --name-only --no-messages "$fork" "$upstream") || status=$?
if [ "$status" -eq 1 ]; then
  {
    echo "Merge conflict between $fork and upstream $upstream in:"
    tail -n +2 <<< "$tree"
  } >&2
  exit 1
elif [ "$status" -ne 0 ]; then
  exit "$status"
fi

export GIT_AUTHOR_NAME='github-actions[bot]'
export GIT_AUTHOR_EMAIL='41898282+github-actions[bot]@users.noreply.github.com'
export GIT_COMMITTER_NAME=$GIT_AUTHOR_NAME
export GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL
export GIT_AUTHOR_DATE=$date
export GIT_COMMITTER_DATE=$date

# The title becomes the sync's line in the changelog. release-please reads
# commits by date, so it can miss upstream's own older ones.
count=$(git rev-list --count "$fork..$upstream")
if [ "$count" -eq 1 ]; then commits=commit; else commits=commits; fi
start=$(git merge-base "$fork" "$upstream")
link="https://github.com/openchamber/openchamber/compare/${start:0:12}...${upstream:0:12}"
git -c commit.gpgSign=false -c i18n.commitEncoding=UTF-8 commit-tree "$tree" -p "$fork" -p "$upstream" \
  -m "feat: merge $count upstream $commits ($link)" \
  -m "Upstream commit: $upstream"
