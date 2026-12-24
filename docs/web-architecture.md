# Instructor website implementation report

## Document routes

React generates a fresh document for each route in document.ts. Vite builds the shared client and a manifest of hashed scripts and styles. The route map in `apps/instructor-web/src/routes/routes.ts` drives development, preview and production document selection. Each entry loads the shared React portal, horizontal navigation, toolbar and page components. Sign-in and landing share the campus layout. Navigation links and resource navigation request new documents. Search, filters, pagination and class selection use URL parameters where applicable. A fresh load resolves resource IDs against the signed-in account’s authorized records.

| Area | Routes |
| --- | --- |
| Landing, login and verification | `/`, `/login`, `/verify-email` |
| Student home and alerts | `/student/dashboard`, `/student/dashboard?view=alerts` |
| Overview and classroom | `/dashboard`, `/classes`, `/classes/:id` |
| Lessons and editor | `/lessons`, `/lessons/new`, `/lessons/:id/edit` |
| Assessments, builder and results | `/assessments`, `/assessments/new`, `/assessments/:id/edit`, `/assessments/:id/results` |
| Question banks | `/question-banks` |
| Activities and submissions | `/activities`, `/activities/:id/submissions` |
| Roster and gradebook | `/students`, `/grades` |
| Rewards and requests | `/rewards`, `/rewards/redemptions` |
| Account and workspace preferences | `/settings` |

The portal validates the HttpOnly cookie through `POST /api/v1/refresh/session` on document load. A valid session issues a short-lived in-memory access token without consuming another tab's refresh credential. The API checks the origin, session and verification status. The portal uses the returned role to select the student or instructor workspace and validates return paths before redirecting. Instructor endpoints enforce the instructor role independently. Mobile continues using its rotating refresh flow. Protected pages return guests to login. Instructor registration is limited to local first setup or operator provisioning.

MongoDB stores classes, work, grades, merit records, rewards and vouchers. The instructor workspace endpoint reads saved drafts and settings. Draft saves and settings updates check versions. Publishing validates ownership and writes the classroom and draft removal transactionally. Editors warn on unsaved navigation. A saved draft survives sign-out. Published assessments with attempts cannot be rewritten.

## Hosting

The [Render deployment](../README.md#deploy-to-render) runs the document server and API in one process. The following commands support running them separately.

From the repository root run `npm run build -w apps/instructor-web`, then `npm run serve -w apps/instructor-web`. The document server uses `PORT` or `WEB_PORT` and defaults to 0.0.0.0 port 5173. It serves immutable hashed assets and renders each requested page with its own title and page identifier. Unknown paths return 404.

Run the API separately using `npm run api` with a persistent MongoDB replica set, a stable private JWT_SECRET, NODE_ENV=production and WEB_ORIGIN equal to the exact HTTPS website origin. At the HTTPS reverse proxy forward /api/v1/ to the API on port 4000 and other requests to the document server. Preserve Origin and cookies. For a separate same-site API origin, set VITE_API_URL at build time. Keep MongoDB private and backed up.

## Local verification

- TypeScript, lint, dependency tree, Expo dependency compatibility, mobile API URL tests and the Vite build passed.
- The API suite completed two cycles and restarted MongoDB. It covers student and instructor authentication, enrollment, grading, scoring, merit accounting, reward approval and rejection of voucher reuse.
- The Chrome suite uses isolated fictional records. It exercises creation, navigation persistence, draft reload with an attachment, three bank import formats, combined manual and random selection, date validation, assessment publication, results, submission grading, rewards, settings and logout. Ten navigation sections were checked for page overflow at 375, 768, 1024, 1280, 1440 and 1920 pixels.
- The document suite stops the initial API and opens the same database with a new API process. It compares all room and workspace data before and after restart and navigation. It checks direct loads, reloads, new tabs and history on all 20 routes, including a saved quiz draft. It also checks guest redirection.
- Compare [browser captures](screens/) with the [visual checklist](visual-checklist.md). The portal uses a campus image, separate sign-in panel, shared outline icons, compact tables and blue selection states. Actual counts, available actions and columns follow the application's data model.

The checks run locally in Chrome. They do not cover an external HTTPS deployment, a physical Expo Go device, or live S3 uploads. The app has no email password reset service. The server provisions the protected administrator at startup. The gradebook shows recorded scores without inventing term weights.
