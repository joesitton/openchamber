#!/bin/bash
# Rebuilds the planned merge in a fresh checkout of the fork commit and checks
# it out. Fails when the result is not the commit that was planned.
#
# Usage: checkout-build.sh <fork commit> <upstream commit> <date> <planned commit>
#
# The braces make bash read the whole file first: the checkout may replace it.
{
  set -euo pipefail
  here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

  if [ "$1" != "$4" ]; then
    git fetch --quiet --no-tags https://github.com/openchamber/openchamber.git "$2"
    merged=$("$here/merge-upstream.sh" "$1" "$2" "$3")
    if [ "$merged" != "$4" ]; then
      echo "Rebuilt merge $merged is not the planned commit $4" >&2
      exit 1
    fi
  fi
  git checkout --quiet --detach "$4"
  echo "Checked out $4"
  exit 0
}
