#!/bin/bash
# Checks the packaged app and writes the two files the updater downloads:
# the app archive and the manifest that names its commit and checksum.
#
# Usage: package-build.sh <output folder>
# Reads FORK_TAG and the OPENCHAMBER_FORK_* build details from the environment.
set -euo pipefail

out=$1
dist=packages/electron/dist
archive=OpenChamber-mac-arm64.zip
mkdir -p "$out"

zips=("$dist"/*.zip)
if [ "${#zips[@]}" -ne 1 ] || [ ! -f "${zips[0]}" ]; then
  echo "Expected one zip in $dist, found: ${zips[*]}" >&2
  exit 1
fi
cp "${zips[0]}" "$out/$archive"

# The archive, not the build folder: this is what gets installed.
check=$(mktemp -d)
ditto -x -k "$out/$archive" "$check"
app="$check/OpenChamber.app"
codesign --verify --deep --strict "$app"
test "$(plutil -extract CFBundleIdentifier raw "$app/Contents/Info.plist")" = dev.openchamber.desktop
test "$(lipo -archs "$app/Contents/MacOS/OpenChamber")" = arm64

details="$app/Contents/Resources/web-dist/fork-build.json"
test "$(jq -r .commit "$details")" = "$OPENCHAMBER_FORK_COMMIT"
test "$(jq -r .builtAt "$details")" = "$OPENCHAMBER_FORK_BUILT_AT"
rm -rf "$check"

jq -n \
  --arg tag "$FORK_TAG" \
  --arg commit "$OPENCHAMBER_FORK_COMMIT" \
  --arg builtAt "$OPENCHAMBER_FORK_BUILT_AT" \
  --arg upstreamVersion "$OPENCHAMBER_FORK_UPSTREAM_VERSION" \
  --arg file "$archive" \
  --arg sha256 "$(shasum -a 256 "$out/$archive" | cut -d ' ' -f 1)" \
  '{schemaVersion: 1, tag: $tag, commit: $commit, builtAt: $builtAt, upstreamVersion: $upstreamVersion, file: $file, sha256: $sha256}' \
  > "$out/manifest.json"
cat "$out/manifest.json"
