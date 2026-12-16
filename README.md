# AcadQuest

Partial development build. Use fictional student data only. Tested locally with Node 26.15 and npm 11.21.3. Use the root lockfile for all workspaces.

## Run locally

Run each service from the acadquest directory in a separate terminal. Dependencies and an ignored .env have been prepared here. On a fresh checkout run npm ci and create .env with MONGO_URI=mongodb://127.0.0.1:27019/acadquest?replicaSet=aq and JWT_SECRET set to the output of openssl rand -hex 48.

1. Run `npm run db` for a development replica set on loopback, with data in .mongo. Keep port 27019 free. For a managed replica set, replace MONGO_URI and skip this process.
2. Provision a teacher once from zsh. Choose a password of at least ten characters and at most 72 bytes.

```sh
read -rs 'PASSWORD?Instructor password '
NAME='Instructor' EMAIL='teacher@example.org' PASSWORD="$PASSWORD" npm run teacher
unset PASSWORD
```

3. Run `npm run api` on port 4000.
4. Run `npm run web` and open http://localhost:5173. Sign in and create a class. Include subject, term, year and section in the name.
5. Run `npm run mobile` with an Android emulator and compatible Expo client. The default API URL uses 10.0.2.2. For a device use `EXPO_PUBLIC_API_URL=https://your-api-host npm run mobile`. Register a student, enter the invite under Classes, refresh People on web and approve, then refresh on mobile.

Set WEB_ORIGIN and VITE_API_URL for alternate origins. Serve web and API on the same site over HTTPS with NODE_ENV=production for secure cookies. Never expose the development database.

PDF attachments require S3_BUCKET, AWS_REGION, AWS credentials in the server environment and optionally S3_ENDPOINT. Block public bucket access. Attach after posting a lesson or turning in a text answer. Maximum 8 MiB. Download links expire after 60 seconds. Signature checks are basic. Add malware scanning, orphan cleanup and live storage tests before use.

## Verification

Run npm run check, npm test, npm run build -w apps/instructor-web and npm ls --all. In apps/mobile run npx expo install --check, npx expo-doctor@latest and npx expo export --platform android. Native preview requires an Android toolchain or authenticated EAS account.

## Implementation boundaries

Express exposes /api/v1/register, login, refresh, logout, rooms, rooms/{id}/{action} and files/{room}/{target}. See apps/server/domain.ts for actions and scripts/test.ts for example requests. Join uses the invite code in place of the room ID. A single classroom document holds student work and the ledger. MongoDB transactions serialize changes and version checks protect autosaves. Split these arrays into indexed collections before scaling beyond small groups. There is no general request idempotency key. Do not retry reward purchases blindly.

Assessments use equal-weight single-answer questions and a percentage threshold. A third-place tie blocks finalization. Manual adjudication, disqualifications, additional question types, separate examination workflows and scheduled opening are missing. Vouchers record an instructor-entered privilege and expire after 30 days. Eligibility and application to specific course requirements still need enforcement.

The clients use fetch, React state, CSS and React Native styles. The full requested UI, library stack, offline queue, profile management, notification center, reporting, audit coverage, deployment setup and full security review remain unfinished. Quiz authoring currently requires JSON. The test script exercises the API directly, without browser or device automation. No production readiness claim.
