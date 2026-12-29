#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../apps/mobile"
export COGNI_UNSIGNED_IOS=1 NODE_ENV=production
out="$PWD/build/sideload"
exports="$PWD/../../exports"
mkdir -p "$out" "$exports"
# Keep local native customizations. Generate only on a new checkout.
if [[ ! -f ios/Cogni.xcodeproj/project.pbxproj ]]; then
  npx expo prebuild --platform ios --no-install
fi
if [[ ! -f ios/Podfile.lock ]]; then
  (cd ios && pod install)
elif ! cmp -s ios/Podfile.lock ios/Pods/Manifest.lock || [[ ! -d ios/Cogni.xcworkspace ]]; then
  (cd ios && pod install --deployment)
fi
xcodebuild -workspace ios/Cogni.xcworkspace -scheme Cogni -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath "$out/DerivedData" CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" CODE_SIGN_ENTITLEMENTS="" build
app="$out/DerivedData/Build/Products/Release-iphoneos/Cogni.app"
test -s "$app/main.jsbundle"
test -s "$app/Assets.car"
test -d "$app/Frameworks"
test -x "$app/Cogni"
test "$(plutil -extract CFBundleSupportedPlatforms.0 raw "$app/Info.plist")" = iPhoneOS
test "$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")" = com.acadquest.student
xcrun lipo "$app/Cogni" -verify_arch arm64
if codesign -d "$app" 2>/dev/null; then
  echo "Unexpected app signature" >&2
  exit 1
fi
stage="$(mktemp -d)"
trap 'find "$stage" -depth -delete' EXIT
mkdir "$stage/Payload"
ditto --norsrc --noextattr "$app" "$stage/Payload/Cogni.app"
ditto -c -k --norsrc --noextattr --keepParent "$stage/Payload" "$stage/Cogni-unsigned.ipa"
unzip -tq "$stage/Cogni-unsigned.ipa"
mv "$stage/Cogni-unsigned.ipa" "$exports/Cogni.ipa"
stat -f "%N (%z bytes)" "$exports/Cogni.ipa"
