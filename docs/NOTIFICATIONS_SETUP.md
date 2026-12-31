# Cogni notifications

Start with the in-app bell. Foreground notifications work without Firebase, VAPID keys, a store account or a paid push provider. Add Android and browser delivery independently. Hosting, networking and database costs depend on your provider.

## 1. Run the foreground service

1. Install Node.js and npm using the project build guide. Run `npm ci` at the repository root. If the root `.env` is missing, copy `.env.example` to `.env`. Keep existing secrets.
2. Use a MongoDB replica set. For a local database run `npm run db` in a separate terminal and use the printed URI as `MONGO_URI`. Use the same database for all services. Set a random server-only `JWT_SECRET` (generate one with `openssl rand -hex 32`). Configure the existing account and mail variables as described in [the deployment guide](../BUILD_AND_DEPLOY.md).
3. For local browser testing set `APP_URL` and `WEB_ORIGIN` to `http://localhost:5173` and `API_URL` to `http://localhost:4000`. Run `npm run api` and `npm run web` from the root in separate terminals. Use the same hostname in the browser. Use HTTPS for a real phone on another network.
4. For a phone set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` to your reachable API origin, without a path. Set `EXPO_PUBLIC_APP_URL` to the web origin. Check `.env.development.local` for overrides. Run `npm run mobile` or `npm run dev:tunnel`. The Expo tunnel exposes Metro. Your phone must also be able to reach the configured API.
5. Sign in on two clients. Send a message from one account while the other is on its dashboard. Open the bell to see history. The existing Dashboard alerts action opens the role-specific overview. Class owners can choose a class and post an announcement. Only an administrator can select everyone.

The combined API starts the queue worker and authenticated Socket.IO server automatically. The notification feed uses the same authenticated connection as messages. The server sends a change signal to the account room after a database commit. Each client then reads its own feed over the authenticated API. Reconnects, returning to the foreground and a one-minute fallback refresh recover missed events. Setting an item as read updates the user's other sessions. Opening a conversation clears the corresponding message notices. Dismissing a banner leaves the notice unread.

MongoDB creates the notification collection, user indexes and 30-day expiry index on API startup. Existing data needs no migration. Rows reference classroom objects and messages, so removed items and inaccessible classes disappear. The feed starts with 50 recent records and can expand to 500. Scheduled checks run every minute. The queue checks pending deliveries every two seconds.

## 2. Enable native Android delivery with Firebase

1. At the [Firebase console](https://console.firebase.google.com/), choose **Create a project**, enter a project name and finish the wizard. Analytics is optional. Copy the **Project ID** from the general settings, distinct from the display name and project number.
2. Open the project overview and add an Android app. Enter the exact package **com.acadquest.student** from `apps/mobile/app.json`. This identifier preserves compatibility with installed Cogni apps. Register it without changing the package in the source.
3. Download the Android client configuration to `apps/mobile/google-services.json`. The Expo config discovers it there. For CI, set `GOOGLE_SERVICES_JSON` to the build machine's client file path. Keep it out of Git. Never put a Firebase Admin service account in the mobile project.
4. In Google Cloud select the same project, open **APIs & Services**, and enable **Firebase Cloud Messaging API** (HTTP v1). Under IAM give the backend identity the Firebase Cloud Messaging API Admin role or an equivalent role allowing message sends.
5. Use an attached service identity with Application Default Credentials where possible. Otherwise use Firebase **Project settings → Service accounts → Generate new private key**. Store the downloaded JSON outside the checkout with restricted access. Mount it as a secret file on the API host. Set the server's `GOOGLE_APPLICATION_CREDENTIALS` to its absolute path and `FCM_PROJECT_ID` to the project ID. Do not paste JSON into a public environment variable. Restart the server. The [Firebase Admin SDK](https://firebase.google.com/docs/admin/setup) obtains and refreshes [HTTP v1 credentials](https://firebase.google.com/docs/cloud-messaging/auth-server) automatically.
6. Install Android Studio with an SDK and connect a device with Google Play services and USB debugging, or launch a Google Play emulator. Run `npm run android -w apps/mobile` from the root. Rebuild after adding or replacing the client file. For the existing optional EAS APK profile run `npm run android:apk -w apps/mobile` with the Firebase client file available to that build. A local build needs no Play publishing account.
7. Sign in and grant notifications when prompted. Android 13 and later can also be enabled under **Settings → Apps → Cogni → Notifications**. Check the **Cogni updates** channel, sound and importance. When FCM is configured the native build registers its device token directly. Without FCM the existing Expo relay can still be used by a provisioned build with a project ID. Expo Go is for testing foreground socket banners. Use a native build for [remote device tokens](https://docs.expo.dev/push-notifications/sending-notifications-custom/).

## 3. Enable Web Push

1. Generate one VAPID key pair on a trusted machine in the repository root. The command writes a restricted file outside the checkout and refuses to overwrite an existing pair.

   ```sh
   node --input-type=module -e 'import {generateVAPIDKeys} from "web-push"; import {writeFileSync} from "node:fs"; writeFileSync(process.env.HOME+"/vapid-keys.json",JSON.stringify(generateVAPIDKeys()),{mode:0o600,flag:"wx"})'
   ```

2. In the API's private environment set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` from the corresponding JSON values. Set `VAPID_SUBJECT` to a monitored contact URI beginning with `mailto:`. Store the pair securely across deployments. Only the public key reaches the browser. Restart the backend.
3. Run `npm run build`. Serve the web build from the root of a trusted HTTPS origin or localhost. Check that `/notifications-sw.js` returns JavaScript with status 200, without login, a redirect or HTML fallback. Keep the manifest and `/brand/icon.png` accessible.
4. In a supported browser sign in, open the bell and press **Enable browser push**. Allow the permission request. This [creates a Push API subscription](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe) tied to the authenticated session. On iOS or iPadOS 16.4 or later add the website to the Home Screen and open that installed web app before granting permission. This is independent of native Apple push.
5. Use **Disable browser push** to unsubscribe. If keys change, unsubscribe and re-enable on each browser. Clearing site data also removes the local subscription. After logout the old server session is no longer eligible for delivery.

## 4. Configure production

Use the server host's secret settings for the root variables. Leave unused provider variables unset. Do not prefix secrets with `VITE_` or `EXPO_PUBLIC_`. Set `APP_URL=https://cogni-learning.online`, `API_URL=https://acadquest-fq5h.onrender.com` and allow the exact web origin in `WEB_ORIGIN`. Set `VITE_API_URL` when the web build uses a separate API origin. Use the matching public HTTPS values in the mobile build. From the root with production settings injected run `npm run build`, then `WEB_DIST="$PWD/apps/instructor-web/dist" npm start` to serve both from one process. The existing separate web hosting option uses `npm run serve -w apps/instructor-web`.

For split services use `npm run services` with the existing shared `SERVICE_SECRET` and service URLs. The gateway routes `/socket.io/`, `/api/v1/notifications` and `/api/v1/push` to messaging. Put provider credentials on the messaging worker. Keep database and internal service ports private. Forward WebSocket upgrade headers on the public API, use WSS, preserve the browser Origin and allow idle times longer than the Socket.IO heartbeat. Confirm status **101** in browser developer tools. The session token is sent in the Socket.IO authentication handshake. Keep tokens, subscription endpoints and private keys out of logs.

## 5. Sound, permissions and testing

In Settings choose class updates, message alerts and message previews. In the bell toggle sound and, on native, haptics. The foreground chime uses Web Audio after a browser interaction, or [Expo Audio](https://docs.expo.dev/versions/v58.0.0/sdk/audio/) with the bundled notice.wav. Remote sounds also depend on system settings. Banners stack up to three, dismiss automatically or by swiping, and open the relevant content on tap. Reduced motion follows the device preference.

| Client | Foreground | Background and terminated |
| --- | --- | --- |
| Android native build | Socket banner | FCM where configured. Force-stop, battery limits or denied permission can prevent delivery until reopening. |
| Native iOS without APNs | Socket banner, sound and optional haptics | No remote background or terminated delivery. Reopen to sync. No paid membership needed for foreground use. |
| Supported browser or installed PWA | Socket banner | Service worker when permission and VAPID are configured. Browser shutdown, storage restrictions and OS policies can prevent wakeup. |
| Expo Go | Socket banner where supported | Test remote delivery in a native build. |

- Run `npm test` for local database, authorization, WebSocket and queue tests. The test suite simulates provider responses. It does not contact real recipient devices.
- In both local and production environments use dedicated test accounts. Publish a lesson, schedule an assessment, grade a submission and redeem a reward. Confirm the intended recipient sees a single event, taps to the correct screen and sees the same read state on a second device. Turn off connectivity, trigger another notice, reconnect and check the bell.
- Background a configured Android device and an opted-in browser. Send a new message from a different account. Confirm actual display and tap behavior on each recipient, then repeat after closing normally. A provider acknowledgement alone cannot verify delivery.
- If the bell is empty, verify the authenticated feed request, active enrollment, block lists, preferences, socket handshake and replica set change-stream privileges. If only push fails, check server provider errors, package ID, project ID, active session and OS permission. FCM sender mismatch usually means the downloaded client file and service account belong to different projects. A web 404 or 410 response retires an expired subscription. Re-enable push. A 401 or 403 suggests incorrect credentials or VAPID configuration. After rotating any leaked private key, revoke it at the provider.
