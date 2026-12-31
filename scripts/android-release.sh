#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"
sdk="${ANDROID_HOME:?Set ANDROID_HOME to your installed Android SDK}"
tools="$sdk/build-tools/37.0.0"
for binary in apksigner aapt zipalign; do
  test -x "$tools/$binary" || { echo "Missing Android build tool $binary" >&2; exit 1; }
done
: "${EXPO_PUBLIC_APP_URL:?Export the Cogni web origin}"
: "${EXPO_PUBLIC_API_URL:?Export the Cogni API origin}"
read -r -p "Absolute path to release keystore: " store
read -r -p "Signing alias: " aliasName
[[ "$store" = /* && -f "$store" && -n "$aliasName" ]] || exit 1
umask 077
mkdir -p "$root/exports"
stage="$(mktemp -d)"
trap 'find "$stage" -depth -delete' EXIT
keytool -exportcert -keystore "$store" -alias "$aliasName" -file "$stage/public.der"
expected="$(shasum -a 256 "$stage/public.der" | awk '{print $1}')"
cd apps/mobile
export NODE_ENV=production
if [[ ! -d android ]]; then
  npx expo prebuild --platform android --no-install
fi
test -x android/gradlew
(cd android && ./gradlew :app:assembleRelease)
apk="$PWD/android/app/build/outputs/apk/release/app-release.apk"
if [[ ! -s "$apk" ]]; then apk="${apk%.apk}-unsigned.apk"; fi
test -s "$apk"
"$tools/zipalign" -P 16 -f 4 "$apk" "$stage/aligned.apk"
"$tools/apksigner" sign --ks "$store" --ks-key-alias "$aliasName" --out "$stage/Cogni.apk" "$stage/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$stage/Cogni.apk" > "$stage/certs"
grep -Fi "Signer #1 certificate SHA-256 digest: $expected" "$stage/certs"
"$tools/aapt" dump badging "$stage/Cogni.apk" > "$stage/badging"
grep -F "package: name='com.acadquest.student'" "$stage/badging"
grep -F "application-label:'Cogni'" "$stage/badging"
unzip -tq "$stage/Cogni.apk"
unzip -Z1 "$stage/Cogni.apk" > "$stage/contents"
grep -Fx 'assets/index.android.bundle' "$stage/contents"
mv "$stage/Cogni.apk" "$root/exports/Cogni.apk"
shasum -a 256 "$root/exports/Cogni.apk"
