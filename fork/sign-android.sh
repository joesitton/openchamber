#!/bin/bash
# Checks that an unsigned APK belongs to the planned commit and signs it.
#
# Usage: sign-android.sh <unsigned apk> <signed apk>
# Reads COMMIT, ANDROID_HOME, and the key from ANDROID_KEYSTORE_BASE64 and
# ANDROID_KEYSTORE_PASSWORD.
set -euo pipefail

unsigned=$1
signed=$2
: "${ANDROID_KEYSTORE_BASE64:?The Android signing key is not set}"
: "${ANDROID_KEYSTORE_PASSWORD:?The password of the Android signing key is not set}"
export ANDROID_KEYSTORE_PASSWORD
tools="$ANDROID_HOME/build-tools/36.0.0"

test "$(unzip -p "$unsigned" assets/public/fork-build.json | jq -r .commit)" = "$COMMIT"
test "$("$tools/aapt2" dump packagename "$unsigned")" = com.openchamber.app

key=$(mktemp)
trap 'rm -f "$key"' EXIT
base64 --decode <<< "$ANDROID_KEYSTORE_BASE64" > "$key"
"$tools/apksigner" sign --ks "$key" --ks-pass env:ANDROID_KEYSTORE_PASSWORD \
  --v4-signing-enabled false --out "$signed" "$unsigned"
"$tools/apksigner" verify --print-certs "$signed"
"$tools/zipalign" -c -P 16 4 "$signed"
