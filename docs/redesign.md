# AcadQuest implementation and verification

The [interface review](refinement/README.md) covers the subsequent navigation, dashboard, form and accessibility changes. The older screenshots below provide a baseline.

## Interface

The [reference checklist](visual-checklist.md) links the Airbnb homepage, two official releases and iPhone App Store images. I used their search placement, illustrated categories, horizontal discovery shelves, image proportions, short captions and host work queues. AcadQuest retains its own branding, academic illustrations and [locally bundled photos](../packages/shared/assets/photos/SOURCES.md). Subject keywords select covers with a deterministic fallback. These are illustrative photos. No classroom photo uploads or custom reward descriptions were added.

| View | Earlier build | Updated build |
| --- | --- | --- |
| Student discovery | [Home](screens/before/mobile-student-home.png) | [Home](screens/mobile-student-home.png), [Classes](screens/mobile-student-classes.png), [Classroom](screens/mobile-classroom.png) |
| Instructor mobile | [Classes](screens/before/mobile-classes.png) | [Dashboard](screens/mobile-instructor.png), [Classes](screens/mobile-classes.png), [Assessments](screens/mobile-assessments.png), [Activities](screens/mobile-activities.png), [Profile](screens/mobile-teacher-profile.png) |
| Instructor web | [Dashboard](screens/before/dashboard-1440.png) | [Desktop](screens/dashboard-1440.png), [Tablet](screens/dashboard-768.png), [Phone](screens/dashboard-375.png), [Analytics](screens/analytics.png) |
| Authentication | [Website](screens/before/login.png) | [Web](screens/web-login.png), [Mobile](screens/mobile-login.png) |
| Assessment import | [Web](screens/before/import.png) | [Web preview](screens/import.png) |

The [capture folder](screens/) includes all 19 web documents under the web- prefix, plus [student tasks](screens/mobile-tasks.png), [lesson reader](screens/mobile-lesson.png), [rewards](screens/mobile-rewards.png) and [profile](screens/mobile-profile.png). Earlier native import, confirmation and share images represent functional testing before the restyle. The floating blue gear in simulator captures is an Expo Go developer overlay.

## Source changes

- `packages/shared/design.ts` defines white, charcoal #222222, neutral #F7F7F7, Prussian Blue #003153 and lighter blue accents for dark mode. Figtree weights 400–700, a 4px spacing scale, 44px controls, rounded photos and light separators unify the clients. `illustrations.ts` provides original SVG objects. `index.ts`, `teaching.ts` and `client.ts` share models, import contracts and rotating session logic.
- `apps/instructor-web/src` separates components, features, hooks, layouts, pages, routes, services and styles. Portal coordinates Navigation, Toolbar, Cover, Art, dialogs, assessment steps, search, filters and charts. Landing, authentication, dashboard, classroom list and detail, lessons, assessments, results, activities, grading, roster, gradebook, rewards, redemptions and settings use these controls. See the [19 routes and hosting instructions](web-architecture.md). The browser receives HTML because React generates a document for each URL. The server and Vite load the React client for that page. There is no hand-authored HTML page collection.
- `apps/mobile/src/app` has role-protected Expo Router groups. Student tabs are Home, Classes, Tasks, Rewards and Profile. Instructor tabs are Dashboard, Classes, Assessments, Activities and Profile. Detail routes remain available with transitions disabled. `navigation.tsx` provides the floating mobile tab bar. `Type.tsx`, `Discovery.tsx`, `welcome.tsx` and `ui.tsx` provide typography, search and class filters, listings, progress, answer rows and rewards. `src/student.tsx` covers registration, enrollment, lessons, assessments, activities, grades, alerts, rewards and account screens. `src/instructor` separates dashboard, management, editor, workbook sheet and controls. Instructor profile uses the same settings record as web.
- `apps/server/api.ts`, `domain.ts`, `portal.ts`, `analytics.ts`, `imports.ts` and `workbook.ts` handle access, room actions, versioned settings and drafts, analytics and Excel. Browser preferences use local storage. Native credentials and class selection use SecureStore. Shared records persist in MongoDB. A connection and explicit refresh or navigation may be needed to see another device's changes.

## API and calculations

All paths use /api/v1. GET /rooms includes instructor name, pre-start question counts and an anonymized leaderboard of positive merit awards for enrolled students. A pending student gets the limited enrollment projection. Student responses omit peers' work and answer keys. POST /rooms and POST /rooms/:room/:op handle unique codes, enrollment decisions, renaming, terms, schedules, deadlines, work, scoring and reward retirement. GET /workspace, POST /settings and POST /editor support instructor settings and drafts with version checks.

GET /analytics/dashboard scopes MongoDB queries to the instructor. Filters include class, year, semester, term, assessment type and UTC date range. The default score and award window covers 366 days. Each completed attempt contributes its fraction correct equally to the percentage average. Empty groups have no score. Trend points represent assessment averages at the latest submission time. Score bins are below 60, 60–69, 70–79, 80–89 and 90–100 percent. Enrollment counts distinct active learners. Engagement denominators use active enrollments times applicable items. Missing work is overdue after its deadline and otherwise pending. Submitted work is late when its recorded submission exceeds the deadline. Earned merits count positive entries in range. Redeemed merits sum absolute negative entries and available balances sum amounts less reservations. Balances and review queues reflect current state.

## Excel workflow

Download the [workbook](AcadQuest_Question_Import_Template.xlsx) from GET /assessments/import/template. Only Questions is imported. Instructions and Examples explain the format. Columns are Question Type, Question, Option A through D, Correct Answer, Points, Explanation, Difficulty, Topic and Tie Breaker. MCQ and TRUE_FALSE use a single answer. Points must be 1 to match equal-weight grading. Explanation, Difficulty and Topic are informational. Tie Breaker accepts YES or NO.

POST /assessments/:id/import/preview checks the XLSX archive, rows, headers, formulas and choices. Defaults are 5 MiB and 100 questions, reducible with IMPORT_BYTES and IMPORT_ROWS. POST /assessments/:id/import/confirm consumes a 15-minute preview against the same owner and draft version. Append is the default. Replacement requires explicit confirmation. A transaction updates the draft and records a SHA-256 audit entry. Publishing remains separate.

## Dependencies and verification

The root lockfile resolves React 19.3.0, React Native 0.88.2, Expo 58.1.4, Expo Router 58.1.1, expo-font 58.0.12, @expo-google-fonts/figtree 0.4.1, @fontsource/figtree 5.3.1, expo-clipboard 58.0.4, expo-crypto 58.0.9, expo-file-system 58.0.18, expo-sharing 58.0.24, Recharts 3.11.3, ExcelJS 4.4.0 and yauzl 3.4.0. Removed the direct glass-effect dependency. The scoped ExcelJS unzipper override uses 0.12.5.

| Verification | Result |
| --- | --- |
| Fresh temporary workspace | npm ci, npm ls --all, npm run check, npm run lint and npm test passed. npm ci reported 13 moderate vulnerabilities and deprecation warnings. No forced dependency changes. |
| API and shared client | scripts/test.ts and teaching.test.ts passed two database cycles, restart, authentication, roles, enrollment, Excel validation and concurrent edits, 50-question publication, completion, grading, analytics filters, merits, reward approval and voucher reuse rejection. Session refresh concurrency and mobile API URL tests passed. |
| Chrome | npm run ui passed classroom creation, clipboard success and fallback, lesson and assessment drafts, template download and upload, results, submission grading, rewards, settings and logout. scripts/documents.ts checked direct visits, reloads, new tabs, history, guest redirects and saved state after an API restart. Nine main sections passed overflow checks at 375, 768, 1024, 1280, 1440 and 1920px. |
| Production | Server TypeScript compilation and Vite production build passed. Vite emitted module directive warnings. Expo exported both iOS and Android Hermes bundles. Expo install --check passed after two patch updates and Expo Doctor passed 20/20. |
| Native review | Expo Go on an iPhone 17 simulator rendered both roles against an isolated MongoDB fixture. A temporary copy automated credentials and route selection. Earlier native tests exercised clipboard, sharing and a fixture workbook preview and confirmation. The simulator copy used the preceding SDK 58 patch. Final patches were checked by clean install and export. |

## Corrections and limits

Visual review caught oversized native images, duplicate sign-in field borders and missing illustrated web navigation. The photo wrapper now constrains aspect ratio, and new captures show captions and progress. Concurrent token refreshes now share a request. Mobile file uploads use Expo File. An early simulator automation run bypassed room loading and a live reload interrupted authentication. Repeating with populated API state and fresh sign-in produced the linked captures.

Review was visual and scripted. There was no exhaustive manual tap-through, pixel-diff baseline, second native screen size, physical device, Android emulator, signed app build, live S3 upload or external deployment test. The final native import sheet was bundled but its full picker interaction was not repeated after restyling. Notifications are in-app. Password recovery requires administrator help. Existing limits include equal-weight scoring, unresolved third-place ties, online access and classroom document size. Resolve npm advisories and validate storage and deployment before using real student data.
