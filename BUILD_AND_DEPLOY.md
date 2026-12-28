# Build and deploy Cogni

Run commands from the repository root unless a block begins with `cd apps/mobile`. This npm workspace uses a single root lockfile. The web client lives in `apps/instructor-web`, the Express and Socket.IO backend in `apps/server`, the Expo SDK 58 app in `apps/mobile`, and common code in `packages/shared`.

## Install and develop

The local toolchain used Node 26.15.0 and npm 11.21.3. Install Xcode with the device SDK and CocoaPods for local iOS builds. The Dockerfile uses Node 24 and includes LibreOffice Writer for Word previews.

```sh
npm ci
test -f .env || cp .env.example .env
test -f apps/mobile/.env || cp apps/mobile/.env.example apps/mobile/.env
openssl rand -hex 48
```

Use the random output as a new development JWT_SECRET. Keep the existing secret in an established deployment. For a local replica set use the following root .env values alongside private email settings. Use a development database separate from the deployed database.

```dotenv
MONGO_URI=mongodb://127.0.0.1:27019/acadquest?replicaSet=aq
APP_URL=http://localhost:5173
WEB_ORIGIN=http://localhost:5173
API_URL=http://localhost:4000
ACADEMIC_TIME_ZONE=Asia/Manila
```

Start each command in its own terminal, starting with MongoDB. The Expo command discovers the API via Metro on a trusted LAN.

```sh
npm run db
npm run api:dev
npm run web
EXPO_PUBLIC_API_URL=metro npm run mobile
```

Local browser links open on the development computer. For cross-device verification, point the backend, web app and native build at a reachable HTTPS deployment. The local first-instructor screen requires a local database, loopback browser and an empty instructor roster.

## Production environment

The existing custom hostname serves the combined application. These are the existing service origins. Confirm DNS and ownership before rollout.

```dotenv
RESEND_FROM_EMAIL=accounts@cogni-learning.online
APP_URL=https://acadquest.dpdns.org
API_URL=https://acadquest-fq5h.onrender.com
WEB_ORIGIN=https://acadquest.dpdns.org,https://acadquest-fq5h.onrender.com
ACADEMIC_TIME_ZONE=Asia/Manila
```

* Set these values in the server environment along with MONGO_URI, JWT_SECRET of at least 32 characters, RESEND_API_KEY and RESEND_FROM_EMAIL. Leave real secrets out of the repository, client builds and shell history. Use a MongoDB replica set or sharded cluster, a database name and privileges to create indexes and transact. Back up the database before rollout.
* Set RESEND_FROM_EMAIL to a bare address on the [domain verified in Resend](https://resend.com/docs/dashboard/domains/introduction). The existing verified domain is `cogni-learning.online`. Cogni sends from `accounts@cogni-learning.online`. The supplied Gmail mailbox can be RESEND_REPLY_TO. Disable click and open tracking for authentication mail. Use a sending key scoped to the verified domain. Run `npm run mail:check` with domain-read access or check the domain in Resend if the key only sends mail. This command does not send mail.
* Set ADMIN_EMAIL and ADMIN_PASSWORD together only for the server-managed administrator. Preserve existing S3 variables if legacy objects remain. Use PORT from the host. Render sets RENDER for the single trusted proxy. Terminate TLS at the reverse proxy, forward WebSocket upgrades at `/socket.io/` and route `/api/v1/`, `/.well-known/`, `/brand/`, `/assets/` and all document routes to the service. Redact request bodies, cookies, Authorization headers and signed material URLs in access logs.
* Leave VITE_API_URL empty for this combined service to keep browser refresh cookies same-origin. VITE_SUPPORT_EMAIL, VITE_IOS_DOWNLOAD_URL and VITE_ANDROID_DOWNLOAD_URL are optional public build values. No Resend, JWT, database or signing secrets belong in VITE_ or EXPO_PUBLIC_ variables.
* Keep `acadquest` as the existing database name where configured, Expo slug and URL scheme. Both iOS and Android use `com.acadquest.student`. Keep the existing EAS project ID and signing history. Existing sessions, storage keys and password hashes carry forward.

## Email links and data rollout

Resend sends through [POST /emails](https://resend.com/docs/api-reference/emails/send-email). The web origin receives `/verify-email` for registration, login, password reset, password changes and new-address confirmation. Deletion uses `/delete-account`. Preserve URL fragments when passing links to a client. Never add tokens to query parameters. Keep these documents out of analytics and disable URL rewriting in the mail pipeline.

Requests use `POST /api/v1/auth/request`. The client reads the single-use fragment into memory. Inspection has no side effects. Only a confirmation button starts a session or commits a change. Reopen the original email if interrupted. Request a fresh link after expiry or consumption. Links expire after 30 minutes, and each purpose has a 60-second resend window. The server uses a hashed link per user and purpose with conditional writes and transactions. Signup still accepts the original verification fragment format. Older deletion links in `accountDeletionTokens` must be requested again after rollout. The existing TTL index expires them. There is no collection rename or bulk migration. Startup adds unique sparse indexes on link hashes. Check deployment logs for index failures before routing traffic.

Deploy the clients and API together. Older clients may display success while a password change awaits confirmation. A confirmed password or email change ends all sessions. A deletion request keeps the account active until final confirmation. Instructor accounts that own classes are restricted pending transfer. Use `npm run deletions` to review the existing transfer workflow.

## Web and backend

```sh
npm run lint
npm run check
npm test
npm run build
node scripts/release.test.mjs
npm run ui:cogni
```

Chrome is required for the browser test. Tests use temporary MongoDB replica sets and captured email. The web-only build is `npm run build -w apps/instructor-web`. Vite emits `apps/instructor-web/dist` and its entry manifest. The compiled server entry is `apps/server/dist/apps/server/main.js`. Use the document server to resolve nested routes and metadata.

With production variables injected by the host, start the combined service with

```sh
NODE_ENV=production WEB_DIST="$PWD/apps/instructor-web/dist" npm start
```

For a private production environment file on the server, use

```sh
NODE_ENV=production WEB_DIST="$PWD/apps/instructor-web/dist" node --env-file=.env.production apps/server/dist/apps/server/main.js
```

Render uses the existing `render.yaml` service and root Dockerfile. Configure private values in Render before deploying the new revision. For an equivalent container launch with PORT=4000 use

```sh
docker build -t cogni .
docker run --rm --env-file .env.production -e PORT=4000 -p 4000:4000 cogni
```

After deployment, check the combined origin and API. Use only the document paths when probing mail routes.

```sh
curl -fsS https://acadquest.dpdns.org/healthz
curl -fsS https://acadquest-fq5h.onrender.com/healthz
curl -fsSI https://acadquest.dpdns.org/verify-email
curl -fsSI https://acadquest.dpdns.org/student/dashboard
curl -fsS https://acadquest.dpdns.org/.well-known/assetlinks.json
curl -fsS https://acadquest.dpdns.org/.well-known/apple-app-site-association
```

Use controlled test accounts to check actual inbox delivery, replay rejection, account changes, role routing, two-device messaging and deletion on staging. Verify document upload and restart persistence before opening access to students.

## Native environment and HTTPS links

Put the following public origins in `apps/mobile/.env` and EAS preview and production environments. Run the diagnostics from the mobile workspace.

```sh
cd apps/mobile
export EXPO_PUBLIC_API_URL=https://acadquest-fq5h.onrender.com
export EXPO_PUBLIC_APP_URL=https://acadquest.dpdns.org
NODE_ENV=production npx expo config --type public
npx expo install --check
npx --yes expo-doctor
npx tsc --noEmit
NODE_ENV=production npx expo export --platform all --output-dir build/release-export
```

* For [Android App Links](https://docs.expo.dev/linking/android-app-links/), set ANDROID_SHA256_FINGERPRINTS on the server to comma-separated, colon-delimited SHA-256 certificate fingerprints for the actual app signing certificates. Include the Play app signing certificate for Play builds. Configure GOOGLE_SERVICES_JSON as a private EAS file for push.
* For [iOS Universal Links](https://docs.expo.dev/linking/ios-universal-links/), set IOS_TEAM_ID on the server and IOS_UNIVERSAL_LINKS=1 only for signed builds with Associated Domains provisioned. Check the two association documents over HTTPS without redirects. Missing identities produce empty association lists. Links fall back to the browser, including for personal iOS sideloads. Signing credentials and association files must match the installed binary.
* Rebuild after changing native configuration. Check cold and warm launches of both link paths on devices. The native session refresh value is kept in SecureStore. Reopening an email on another platform signs in there.

## Android APK and AAB

Run in an authenticated EAS session with the linked project and existing Android signing key. The preview profile produces an APK. Production uses a remote auto-incremented version code and produces an AAB. The cloud commands print artifact URLs.

```sh
npm run android:apk -w apps/mobile
npm run android:aab -w apps/mobile
```

For explicit local output paths on a machine with the Android SDK, JDK and EAS prerequisites installed, use

```sh
cd apps/mobile
mkdir -p build
npx eas-cli@latest build --local --platform android --profile preview --output "$PWD/build/Cogni.apk"
npx eas-cli@latest build --local --platform android --profile production --output "$PWD/build/Cogni.aab"
```

## Unsigned iOS device build on macOS

Install Xcode, its iOS platform SDK and CocoaPods. Select the full Xcode toolchain and finish first-run setup. Use a clean checkout for native generation if the existing ignored iOS project contains manual changes. From the root run

```sh
npm run ios:unsigned
```

The script uses the generated Cogni workspace, shared scheme and device product. It excludes the signed-build push and associated-domain configuration, clears signing settings, checks the JS bundle, and tests the resulting ZIP. No App Store certificate or paid membership is needed to export. The equivalent commands are

```sh
cd apps/mobile
export COGNI_UNSIGNED_IOS=1 NODE_ENV=production
npx expo prebuild --platform ios --no-install
(cd ios && pod install)
xcodebuild -list -workspace ios/Cogni.xcworkspace
out="$PWD/build/sideload"
mkdir -p "$out"
xcodebuild -workspace ios/Cogni.xcworkspace -scheme Cogni -configuration Release \
  -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath "$out/DerivedData" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" CODE_SIGN_ENTITLEMENTS="" build
app="$out/DerivedData/Build/Products/Release-iphoneos/Cogni.app"
test -s "$app/main.jsbundle"
stage="$(mktemp -d)"
mkdir "$stage/Payload"
ditto --norsrc --noextattr "$app" "$stage/Payload/Cogni.app"
ditto -c -k --norsrc --noextattr --keepParent "$stage/Payload" "$stage/Cogni-unsigned.ipa"
unzip -tq "$stage/Cogni-unsigned.ipa"
mv "$stage/Cogni-unsigned.ipa" "$out/Cogni-unsigned.ipa"
unset COGNI_UNSIGNED_IOS NODE_ENV
```

### Install through Sideloadly

1. Install [Sideloadly](https://sideloadly.io/) on the Mac. Connect the unlocked device, trust the Mac and select the device in Sideloadly.
2. Drag `apps/mobile/build/sideload/Cogni-unsigned.ipa` into the app. Select Apple ID signing, enter the account in Sideloadly, start the installation and complete Apple's prompts. Sideloadly signs the app for the device. A personal installation may receive a different application identifier and separate local storage.
3. Enable Developer Mode and trust the developer profile in iOS Settings if prompted. Launch Cogni and verify password login, offline restart, browser email fallback and messaging. Renew signing before the personal provisioning profile expires. Remote push and Universal Links require an appropriately provisioned build.
