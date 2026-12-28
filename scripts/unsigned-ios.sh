#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../apps/mobile"
export COGNI_UNSIGNED_IOS=1 NODE_ENV=production
out="$PWD/build/sideload"
mkdir -p "$out"
npx expo prebuild --platform ios --no-install
(cd ios && pod install)
xcodebuild -workspace ios/Cogni.xcworkspace -scheme Cogni -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath "$out/DerivedData" CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" CODE_SIGN_ENTITLEMENTS="" build
app="$out/DerivedData/Build/Products/Release-iphoneos/Cogni.app"
test -s "$app/main.jsbundle"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
mkdir "$stage/Payload"
ditto --norsrc --noextattr "$app" "$stage/Payload/Cogni.app"
ditto -c -k --norsrc --noextattr --keepParent "$stage/Payload" "$stage/Cogni-unsigned.ipa"
unzip -tq "$stage/Cogni-unsigned.ipa"
mv "$stage/Cogni-unsigned.ipa" "$out/Cogni-unsigned.ipa"
echo "$out/Cogni-unsigned.ipa"
