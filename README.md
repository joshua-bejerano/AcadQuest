# AcadQuest

Partial development build. Use fictional student data only. Tested locally with Node 26.15 and npm 11.21.3. Use the root lockfile for all workspaces.

## Application structure

The website uses React and TypeScript. Students and instructors sign in on the same page. Verified students open `/student/dashboard` and instructors open `/dashboard`. Sign-in preserves authorized return paths. Each page link requests a new document from the server. React generates the HTML for that URL, and the browser loads the shared React interface. Use the web server for development and deployment. See [web hosting](docs/web-architecture.md#hosting).

The React Native app uses five Expo Router tabs per role and role-protected detail routes with instant transitions in `apps/mobile/src/app`. Both clients save records through the same MongoDB API. The browser remembers the last classroom per instructor in local storage. The phone stores the classroom preference and rotating session credential in SecureStore. Saved records require an API connection to load.

## Deploy to Render

1. Create a [Render Blueprint](https://render.com/docs/blueprint-spec) from the repository root. The Dockerfile builds the web app and API with `npm run build`, includes LibreOffice Writer for DOCX previews and starts the compiled server on Render’s `PORT`. One service serves the portal, all deep links and `/api/v1` on the same HTTPS origin. No catch-all rewrite is needed.
2. Supply `MONGO_URI` privately for a persistent MongoDB replica set or sharded cluster. Include a database name, grant the application read and write access to that database, allow the service’s outbound addresses and enable backups. MongoDB holds accounts, sessions, classes and new uploads. A Render disk is unnecessary. Keep the generated `JWT_SECRET` stable. For an existing installation preserve its secret and any legacy S3 settings.
3. The default origin is `RENDER_EXTERNAL_URL`. For a custom domain set `WEB_ORIGIN` to its canonical HTTPS origin. During a domain migration, `WEB_ORIGIN` can contain comma-separated exact origins, such as `https://acadquest.dpdns.org,https://acadquest-fq5h.onrender.com`; remove the old origin after migration. Leave `VITE_API_URL` unset for same-origin web/API requests. Confirm `/healthz` returns 200.
4. Set server secrets `ADMIN_EMAIL` and `ADMIN_PASSWORD` together. Choose an unused email and a strong password of 10 or more characters, up to 72 bytes. Startup creates one protected administrator with full instructor capabilities and the same classroom ownership rules. It never converts another account or resets an existing password. Leave both unset for local first-instructor setup.
5. Optionally set `VITE_IOS_DOWNLOAD_URL` to an HTTPS App Store, TestFlight or authorized distribution page and `VITE_ANDROID_DOWNLOAD_URL` to an HTTPS APK download or the published Google Play listing. Set the same public values in the Expo build environment and rebuild both clients. Each missing or invalid link shows Coming Soon under **AcadQuest on Mobile**. Direct IPA links are rejected.
6. Set `EXPO_PUBLIC_API_URL` in the mobile production build environment to the public HTTPS origin without `/api/v1`. Rebuild both apps. Only public values belong in the client environment. See [Expo environment variables](https://docs.expo.dev/guides/environment-variables/).
7. Before use, sign in, reload a protected route, upload a test lesson and confirm its document opens after a restart. Check both roles on mobile.

## Email verification

AcadQuest sends mail through Gmail SMTP. Create a dedicated Gmail account, enable Google 2-Step Verification, then create an App Password in Google Account security settings. Set `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `EMAIL_FROM_NAME=AcadQuest`, and `EMAIL_FROM_ADDRESS` in the Render server service (or root `.env` locally). Use the Gmail address for both address variables and paste the 16-character App Password; never use the account password. Optionally set `CLIENT_URL` to the public web origin; otherwise verification links use `WEB_ORIGIN` or Render’s URL. Keep SMTP credentials out of Vite and Expo variables. If Gmail SMTP rejects delivery, registration remains retryable and the server logs only a safe error code.

The public Render blueprint declares the Gmail variables as private service settings. Test SMTP authentication locally after configuring `.env` with `npm run mail:check`; it reports only success or a safe error code. Gmail may require an App Password and can block sending if account security settings are incomplete. Account deletion sends a single-use confirmation link; opening it does not delete the account, and a separate button confirms the action. Successful password changes send a notice without including the password. No password-reset flow currently exists.

Set `WEB_ORIGIN` to the public HTTPS web origin or use Render’s default. It accepts comma-separated exact origins for a temporary migration allowlist. The optional `EMAIL_VERIFICATION_URL` must point to `/verify-email` on the primary origin. A localhost link only works on the machine hosting the web app. Disable provider click tracking so the token fragment reaches the browser intact.

Each link works once and expires after 30 minutes. Students can request a replacement after one minute. Signing in with the original password reopens verification for pending registrations and older student accounts without a verification flag. Trusted operator-provisioned accounts are ready to use.

## Android distribution

See [Android builds and Google Play](docs/google-play/README.md) for APK and signed bundle commands, account review, listing assets, and release steps.

## Run locally

Run each service from the acadquest directory in a separate terminal. On a fresh checkout run `npm ci`, copy `.env.example` to `.env` and set MONGO_URI=mongodb://127.0.0.1:27019/acadquest?replicaSet=aq and JWT_SECRET set to the output of openssl rand -hex 48.

1. Run `npm run db` for a development replica set on loopback, with data in .mongo. Keep port 27019 free. For a managed replica set, replace MONGO_URI and skip this process.
2. First-instructor setup requires a loopback browser, local API and local MongoDB. For a new local database, start the API and website in steps 3 and 4, then select **Create instructor account**. Setup closes after the first instructor. Additional instructors can be provisioned from zsh by the operator. Choose a password of at least ten characters and at most 72 bytes.

```sh
read -rs 'PASSWORD?Instructor password '
NAME='Instructor' EMAIL='teacher@example.org' PASSWORD="$PASSWORD" npm run teacher
unset PASSWORD
```

3. Run `npm run api:dev` on port 4000 for local development. It restarts the API when server code changes. If you use `npm run api`, restart it manually after changes. Run only one API process on port 4000.
4. Run `npm run web` and open http://localhost:5173. Sign in and create a class. Include subject, term, year and section in the name.
5. Run `npm run mobile` and open the project in Expo Go on the same trusted Wi-Fi as your computer. The browser and the mobile WebView use the same PDF.js renderer. The API verifies the signed ticket against the current session, visibility and access period before sending the file. If a release URL is set in `apps/mobile/.env`, set `EXPO_PUBLIC_API_URL=metro` in `apps/mobile/.env.development.local` and restart Metro to use the local API on port 4000. Allow local network access for Expo Go. Use test credentials over local HTTP. For tunnels, remote servers or release builds, set `EXPO_PUBLIC_API_URL` to the HTTPS API origin before starting or building. Sign in with an existing instructor account to manage classes. To enroll, register a student, open the email link, sign in, enter the invite under Classes, refresh Students on web and approve, then refresh on mobile.

Set WEB_ORIGIN and VITE_API_URL for alternate origins. Serve web and API on the same site over HTTPS with NODE_ENV=production for secure cookies. Never expose the development database.

Create and manage question banks at `/question-banks` or in the mobile Assessments tab. Download Aiken, Moodle XML and Excel templates from Import. Each preview accepts up to 100 single-answer questions and 5 MiB. Choose questions individually, by random count for each type, or both.

Set `ACADEMIC_TIME_ZONE` on the API to an IANA time zone. The default is `Asia/Manila`. Clients convert access dates to UTC milliseconds. Activity deadlines mark late work. Closing access stops submissions, and quiz timers cannot extend past closing.

Lessons accept PDF and DOCX files up to 8 MiB. Other attachments accept PDF, PNG or JPEG. For paginated DOCX previews, install LibreOffice on the API host with the document fonts. Set `LIBREOFFICE_BIN` to the absolute path of `soffice` if it is outside PATH, /Applications or the AcadQuest macOS user cache. Use a dedicated low-privilege server account and restrict outbound access for document conversion. Each conversion uses its own temporary profile. The PDF preview preserves page sizes and orientation, while downloads retain the original Word file. Font substitution can affect pagination.

Run `npm run ui` with Chrome and LibreOffice installed to test mixed-size lesson documents, browser navigation and database persistence. The test generates five-page PDF and DOCX files with A4, landscape Letter, Legal, custom and portrait Letter pages. At 100%, the viewer maps 72 PDF points to 96 CSS pixels. Fit modes recalculate for each page, including when the window changes size.

Compare the [desktop reader](docs/screens/web-lesson-viewer.png), [narrow DOCX reader](docs/screens/docx-narrow.png) and [expanded PDF](docs/screens/pdf-fullscreen.png). The iPhone captures show the [instructor dashboard](docs/screens/ios/dashboard.png), [search results](docs/screens/ios/results.png), [hidden lesson](docs/screens/ios/hidden.png), [hidden attachment](docs/screens/ios/attachment.png), and the same PDF in [portrait](docs/screens/ios/pdf.png), [landscape](docs/screens/ios/landscape.png) and [full screen](docs/screens/ios/expanded.png). All examples use test accounts.

 New files use a private MongoDB collection with transactional replacements. Existing S3 documents still require S3_BUCKET, AWS_REGION, AWS credentials and the original S3_ENDPOINT when applicable. Download links expire after 60 seconds. The API validates file signatures and sizes. Production malware scanning remains a separate deployment concern.

See the [web architecture and verification report](docs/web-architecture.md) for the route map and hosting configuration.

## Interface previews

The sign-in demonstration uses local sample data in `packages/shared/Showcase.tsx`. Web and native render the same 24-second timeline using CSS keyframes and React Native Animated. The phone and laptop use projected vector hardware. Both clients share subject abbreviations, instructor navigation, dashboard metrics and quick actions. The browser renders the instructor dashboard components directly, and the mobile preview uses native text and vector icons. The preview never requests account data.

Instructors can open View material in the mobile app to add or remove supplementary PDF and DOCX documents. All files inherit the lesson’s access window and visibility. The original document remains editable in the lesson editor.

The [desktop preview](docs/screens/auth-dark-1440.png), [tablet preview](docs/screens/auth-light-768.png), [phone sign-in](docs/screens/ios/login.png) and [keyboard layout](docs/screens/ios/keyboard.png) show how the composition changes with screen size. The [student activity](docs/screens/ios/dark-activity.png) and [instructor review](docs/screens/dark-submissions.png) use separate areas for instructions, submitted work and feedback.

## Verification

See [question banks, access and attachment checks](docs/enhancements/README.md) for the latest changes. See the [interface review and captured screens](docs/refinement/README.md) for the web and mobile changes, test coverage and platform limitations.

Run npm run check, npm test, npm run build -w apps/instructor-web and npm ls --all. In apps/mobile run npx expo install --check, npx expo-doctor@latest and npx expo export --platform android. Native preview requires an Android toolchain or authenticated EAS account.

## Implementation boundaries

Express exposes /api/v1/register, login, refresh, logout, rooms, rooms/{id}/{action} and files/{room}/{target}. See apps/server/domain.ts for actions and scripts/test.ts for example requests. Join uses the invite code in place of the room ID. A single classroom document holds student work and the ledger. MongoDB transactions serialize changes and version checks protect autosaves. Split these arrays into indexed collections before scaling beyond small groups. There is no general request idempotency key. Do not retry reward purchases blindly.

Assessments use equal-weight single-answer questions and a percentage threshold. A third-place tie blocks finalization. Quizzes and exams share the same engine and can open on a schedule. Manual adjudication and disqualifications are missing. Vouchers record an instructor-entered privilege and expire after 30 days. Eligibility and application to specific course requirements still need enforcement.

The clients use fetch, React state, CSS and React Native styles. Push notifications register signed-in mobile devices and notify active students when an instructor adds a lesson, activity or assessment. Native push requires an EAS development or release build and valid APNs and FCM credentials configured for the EAS project; Expo Go does not support remote push on Android. Offline changes, comprehensive audit coverage and security review remain unfinished. Quiz authoring uses a four-step editor. See the [Excel question template](docs/AcadQuest_Question_Import_Template.xlsx) and [interface verification](docs/redesign.md). Run npm run ui with Chrome installed for instructor browser tests. Run `npm run ui:student` for the student browser flow with captured mail and a temporary database. No production readiness claim.
