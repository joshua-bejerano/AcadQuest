# Android builds and Google Play

Run commands from the repository root with the root lockfile. The Expo project is linked in `apps/mobile/app.json`. Keep the Android package `com.acadquest.student` and existing signing credentials for updates.

1. Run `npm ci`, then `npx eas-cli@latest login` with an Expo account that has access to this project.
2. In the Expo dashboard, add the public variable `EXPO_PUBLIC_API_URL` in **preview** and **production**. Use the deployed HTTPS origin without a path. Verify its `/healthz`, `/privacy` and `/delete-account` pages. A local `apps/mobile/.env` alone does not configure a cloud build.
3. Run `npm run android:apk -w apps/mobile`. Allow EAS to generate a keystore only for a new app. Save a secure backup outside the repository. Download the APK from the returned build link and test on Android. Test both roles, camera permission denial and QR enrollment, documents, quiz submission, sign-out, and deletion with disposable accounts.
4. Run `npm run android:aab -w apps/mobile` for the Play bundle. The [production profile](https://docs.expo.dev/build-reference/app-versions/) increments the remote version code. For an existing app, first check the last uploaded code and use `npx eas-cli@latest build:version:set -p android` from `apps/mobile` if the remote counter is behind.
5. [Create the app](https://support.google.com/googleplay/android-developer/answer/9859152) in the verified Play Console account. Choose the appropriate audience, education category, regions and pricing. Enable Play App Signing and manually upload the first AAB under **Testing → Internal testing**. For later builds, configure restricted service account access in EAS and run `npm run android:submit -w apps/mobile`. Select the correct AAB and review the resulting internal draft in Play Console. [Expo submission guide](https://docs.expo.dev/submit/android/).
6. Complete the store listing and App content forms, then invite testers. Personal accounts created after November 13, 2023 generally need [12 closed testers opted in for 14 continuous days](https://support.google.com/googleplay/android-developer/answer/14151465) before applying for production. Follow your console requirements, address pre-launch reports, then submit a production release for review.
7. Once public, configure `VITE_ANDROID_DOWNLOAD_URL=https://play.google.com/store/apps/details?id=com.acadquest.student` on Render and Expo. Set `VITE_IOS_DOWNLOAD_URL` to an authorized HTTPS distribution page when available. Rebuild clients for changed links.

## Listing copy

**AcadQuest**

Manage classes, complete activities and track learning progress.

AcadQuest brings students and instructors together in one classroom workspace. Join a class by invitation, read lessons, submit activities and take quizzes or exams. Review feedback, track grades and redeem classroom rewards.

Instructors organize classes, manage enrollment, publish lessons and assessments, record attendance and review submissions. An internet connection and an AcadQuest account are required. Instructors approve student enrollment.

**Support** · bejerano.joshua.aldana@gmail.com (web setting `VITE_SUPPORT_EMAIL`)

Upload [icon.png](icon.png) and [feature.png](feature.png). Run `npm run play:assets` with Chrome installed to regenerate them. Capture at least two actual Android phone screenshots with fictional records, for example Dashboard, Lessons, Activities and Assessments. See [Play asset specifications](https://support.google.com/googleplay/android-developer/answer/9866151).

## App access, privacy and account deletion

On a trusted server with an existing instructor, set the four private `REVIEW_*` values from the root example using two unused emails and distinct strong passwords. Run `npm run reviewers` once against the database used by the submitted app. In the production container use `node apps/server/dist/apps/server/main.js --review`. Remove the setup variables afterward. These are normal accounts. Keep real data out of their class and verify access before each submission.

In Play Console’s private **App access** section, provide both sets of credentials and instructions to sign in, open Learning → Classes → Introduction to Computing, then Assessments → Quizzes → Computer basics. The student is already enrolled. Keep credentials out of public release notes and client variables.

Use the public HTTPS origin plus `/privacy` and `/delete-account` for [Play policy](https://support.google.com/googleplay/android-developer/answer/9859455) and [deletion](https://support.google.com/googleplay/android-developer/answer/13327111) URLs. Verify actual hosting, retention, backups, SDKs and data sharing before declaring Data safety. Review names, emails, IDs, coursework, student activity, uploaded documents and images, academic records and session data. QR scanning is optional. Confirm ads, age audience, permissions, rating and any school-specific requirements.

Monitor instructor deletion requests with `npm run deletions -- list`. Verify the school-approved active successor and their user UUID, then run `npm run deletions -- transfer PENDING_UUID SUCCESSOR_UUID`. This transfers shared classrooms and permanently deletes the pending account and private drafts. In the production container substitute `node apps/server/dist/apps/server/deletions.js` for `npm run deletions --`. Verify legacy file cleanup and respond to the requester.
