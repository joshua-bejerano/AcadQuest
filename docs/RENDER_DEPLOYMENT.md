# Deploy Cogni to Render

## 1. Choose the deployment

The root [Blueprint](../render.yaml) uses one Docker web service for the browser app, API, Socket.IO and background jobs. Leave `COGNI_SERVICE` unset. This runs the same domain handlers as the separate workers. Keep the existing service identifier `acadquest` and the current public API hostname to avoid breaking installed clients.

[Render Free](https://render.com/docs/free) can sleep after 15 minutes without inbound traffic. Cold starts affect login, messages, and email callbacks. Scheduled tasks, notification retries, and deadline reminders pause during sleep. Use an always-on instance for timely reminders and dependable production traffic. Monitor memory during document conversions. No persistent disk is needed. The database holds uploads and metadata, and legacy objects remain in the configured S3 bucket. Files written locally during conversion are temporary.

## 2. Prepare MongoDB

1. Back up the current database and test the release against a copy first. Use an external MongoDB replica set or sharded cluster with transactions and change streams. A standalone MongoDB instance will fail the production startup check.
2. Give the service user read/write, index creation and change stream access to the existing database. In Atlas, allow the Render region's outbound IP ranges. Use the TLS connection URI with the database name and URL-encoded credentials.
3. Set `MONGO_URI` as a secret. Keep the same database name for upgrades. Startup creates the necessary indexes, including unique account, token and review indexes. Resolve duplicate-key failures against the backup before rollout. No collection rename, destructive reset or manual data migration is required for these UI changes.

## 3. Configure the service

1. Connect the repository to Render. For the existing deployment, update that service or sync its existing Blueprint. Check that the preview does not create a second backend. For a fresh deployment choose **New → Blueprint**, select the repository and root `render.yaml`. Review the [Blueprint fields](https://render.com/docs/blueprint-spec). Keep the root directory unset so all workspaces and the lockfile are available.
2. Use Docker with context `.` and `./Dockerfile`. The build stage runs `npm ci --include=dev` and `npm run build`. The runtime installs the production workspaces, fonts, CA certificates and LibreOffice and starts `node apps/server/dist/apps/server/main.js` as an unprivileged user. Keep `NODE_ENV=production` and `WEB_DIST=/app/apps/instructor-web/dist`. Render supplies `PORT`. The server listens on all interfaces. Set the health path to `/healthz` and allow 30 seconds for shutdown.
3. In the service Environment tab, configure the following values. Keep server secrets out of Git, mobile configuration, public build variables and Docker build arguments. Use [.env.example](../.env.example) for the full list.

| Variable | Value or purpose |
|---|---|
| APP_URL | https://cogni-learning.online |
| API_URL | https://acadquest-fq5h.onrender.com |
| WEB_ORIGIN | `https://cogni-learning.online,https://acadquest-fq5h.onrender.com` |
| MONGO_URI | Private URI from step 2 |
| JWT_SECRET | Preserve the current secret for upgrades. New installs can use the generated value. Minimum 32 characters. |
| RESEND_API_KEY, RESEND_FROM_EMAIL | Private sending key and `accounts@cogni-learning.online` |
| RESEND_REPLY_TO | Optional monitored inbox |
| ADMIN_EMAIL, ADMIN_PASSWORD | Use together only to bootstrap the initial administrator. Store privately. Leave both unset for an existing administrator. |
| ACADEMIC_TIME_ZONE | `Asia/Manila` |
| VITE_SUPPORT_EMAIL, VITE_IOS_DOWNLOAD_URL, VITE_ANDROID_DOWNLOAD_URL | Public support and optional download links. Changing them requires rebuilding. |
| ANDROID_SHA256_FINGERPRINTS, IOS_TEAM_ID | Actual signing identities for verified links when available. Leave unset for unsigned iOS sideloads. |
| VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT | Optional Web Push configuration. Keep the private key on the server. |
| FCM_PROJECT_ID, GOOGLE_APPLICATION_CREDENTIALS | Optional Android push. Mount the private service account as a Render secret file and use its path under `/etc/secrets`. |
| S3_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, S3_ENDPOINT | Only for existing S3 objects. Use the existing bucket and credentials. The custom endpoint is optional. |

4. Attach `cogni-learning.online` in Custom Domains. Use Render's actual DNS targets at the DNS provider and wait for the managed certificate. Preserve the email DNS entries. Keep HTTPS redirects enabled. Allow WebSocket upgrades at `/socket.io/` on both public origins. Clients derive the secure connection from their HTTPS origin. If the service receives a different hostname, use the canonical custom domain for the API once mapped and update the public client environment consistently.
5. Check the sender in Resend, disable click and open tracking, and verify every requested DNS record. Run `npm run mail:check` locally with a private server environment and a key with domain read access. During the audit, Resend reported a verified domain but the DNS resolver could not find the CNAMEs for `rsend` and `send`. Google Public DNS also returned NXDOMAIN. In Cloudflare, compare the current Resend domain settings with the zone. The records requested at audit time were `rsend` → `rsend-apne1.forge.rmta.net` and `send` → `send.forge.rmta.net`, both CNAME and DNS only. Recheck the live Resend targets before changing anything. Do not replace existing SPF or MX records blindly.
6. Deploy. Check the service log for database, index or startup errors. Use [notification setup](NOTIFICATIONS_SETUP.md) for optional push. Authenticated foreground notifications use Socket.IO without Firebase or VAPID.

## 4. Separate service option

Use the same Docker image for a public gateway and seven private services when independent scaling is required. Budget for paid private services. Give every service the same strong private `SERVICE_SECRET` of at least 32 characters. Set `COGNI_SERVICE=gateway` on the public service and configure each of the following worker origins on it and on workers that communicate with one another. Copy each private hostname and port from Render's internal networking page. Include the protocol. Keep all workers in the same private network.

| Worker COGNI_SERVICE | Private origin variable |
|---|---|
| identity | IDENTITY_URL |
| people | PEOPLE_URL |
| learning | LEARNING_URL |
| reviews | REVIEWS_URL |
| messaging | MESSAGING_URL |
| rewards | REWARDS_URL |
| media | MEDIA_URL |

Supply the same database, JWT secret and origin settings to the workers. Keep provider credentials limited to services that use them. Set `SERVICE_BIND=0.0.0.0` on private workers. Use the same start command for each service. Keep one messaging replica for the current socket adapter. Check each worker's health before enabling the gateway, which checks all seven. Run `npm run test:services` after building for an isolated gateway and WebSocket test. Local development commands are in [BUILD_AND_DEPLOY.md](../BUILD_AND_DEPLOY.md).

## 5. Verify the release

From the repository root, with Node and npm installed, run

```sh
npm ci
npm run check
npm run lint
npm test
npm run build
node scripts/release.test.mjs
npm run test:services
npm run ui:layout
```

For a container smoke test use a private environment file pointing to a staging replica set.

```sh
docker build -t cogni .
docker run --rm --env-file .env.production -e PORT=10000 -p 127.0.0.1:10000:10000 cogni
```

After deployment run

```sh
curl -fsS https://acadquest-fq5h.onrender.com/healthz
curl -fsS https://cogni-learning.online/healthz
curl -fsS -o /dev/null https://cogni-learning.online/verify-email
curl -fsS -o /dev/null https://cogni-learning.online/classes/example
```

Use a test account to confirm a new sign-in email reaches the inbox, the link stays on the canonical domain and explicit confirmation works only once. Check a refresh, password login, logout, one protected admin action, file upload and download after a restart, a message between two authenticated sessions and unread status after reconnecting. Compare Resend delivery events to the actual inbox. If health, uploads or authentication regress, roll back the service image and restore the previous environment without resetting the database.
