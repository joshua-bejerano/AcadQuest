# AcadQuest feature verification

## Where to find the changes

| Area | Implementation |
| --- | --- |
| Navigation | `apps/instructor-web/src/Portal.tsx`, `layouts/Navigation.tsx`, `layouts/Toolbar.tsx`, `pages/settings/SettingsPage.tsx` and `apps/server/portal.ts` |
| Bank management and assessment selection | `apps/server/banks.ts`, `questionFormats.ts`, `workbook.ts`, `packages/shared/banks.ts`, `useBanks.ts`, web `pages/banks/Banks.tsx` and mobile `instructor/Banks.tsx` |
| Academic records | `apps/server/api.ts`, `domain.ts`, `analytics.ts`, `portal.ts` and `packages/shared/access.ts`, `recordFields.ts`, `teaching.ts`, `index.ts` |
| Attachments | `apps/server/material.ts`, `files.ts`, `packages/shared/client.ts`, `uploads.ts`, web `components/UploadField.tsx` and mobile `MaterialPicker.tsx`, `upload.ts` |
| Web layout and forms | `components/DataTable.tsx`, `components/AccessFields.tsx`, `components/ActionForm.tsx`, `styles/records.css`, `styles/style.css`, classroom, lesson and assessment features, grades, roster, rewards, activity and analytics pages |
| Mobile screens | `apps/mobile/src/student.tsx`, `instructor/TeachingScreen.tsx`, `Editor.tsx`, `Import.tsx`, `Management.tsx`, `RecordSheet.tsx`, `controls.tsx`, `Dashboard.tsx` and `ProgressCharts.tsx` |
| Verification | `scripts/enhancements.test.ts`, `scripts/ui.ts`, `scripts/documents.ts`, workspace package manifests and lockfile, Expo app and TypeScript configuration |

## Behavior

- The instructor profile holds the navigation preference. A pending toggle survives a reload in browser storage until the API acknowledges it. The authenticated layout waits for profile restoration.
- Question banks are private to an instructor. A preview expires after 15 minutes. Confirmation checks the owner, bank version and duplicate prompts. Each assessment stores copies of the selected questions and choices. The student API omits answer keys.
- Supported types are single-answer multiple choice and true or false. The editor accepts up to 100 questions. Manual choices and existing prompts are excluded from randomized picks. Downloads include UTF-8 Aiken and Moodle XML examples and an Excel workbook with separate Instructions, Questions and Examples sheets.
- Access starts at the specified instant and ends immediately at the closing instant. An activity deadline marks later work as late. Existing attempt timers can be shortened by an earlier close. Extending access leaves individual timers unchanged. Finalized rankings stay locked.
- File changes commit with the parent record. Cancelling leaves the stored file intact. New attachments use MongoDB and private expiring links. Legacy S3 objects retain their signed download path.
- Bank queries paginate on the API. Classroom tables paginate the current classroom records locally. Narrow layouts use labeled rows and native mobile screens use lists.

## Captures

| Workflow | Website | iPhone |
| --- | --- | --- |
| Bank browser | [Desktop](../screens/banks-1440.png) · [Narrow](../screens/banks-375.png) | [Banks](mobile/banks.png) · [New question](mobile/add-question.png) |
| Assessment | [Bank selection](../screens/bank-selection.png) | [Templates](mobile/templates.png) · [Selection](mobile/selection.png) · [Selected question](mobile/question-copy.png) |
| Access and files | [Lesson](../screens/web-lesson-editor.png) · [Activity](../screens/access-schedule.png) · [Selected PDF](../screens/activity-attachment.png) | [Schedule](mobile/schedule.png) · [Activity](mobile/activity.png) · [Attachment controls](mobile/attachment.png) · [Edit activity](mobile/edit-activity.png) |
| Tables | [Students](../screens/web-students.png) · [Grades](../screens/web-grades.png) · [Results](../screens/web-assessment-results.png) | [Assessments](mobile/assessments.png) |

## Check results

| Check | Observed result |
| --- | --- |
| TypeScript and lint | `npm run check` and `npm run lint` passed. |
| API and shared code | `npm test` passed all five scripts. Coverage includes database restart, role isolation, import validation, stale versions, access boundaries, bulk approvals, secure downloads, attachment replacement and assessment snapshots. |
| Browser | `npm run ui` passed with Chrome. It covered the ten navigation sections at widths of 375, 768, 1024, 1280, 1440 and 1920 pixels. It also verified all 20 document routes after an API restart. |
| Production builds | The API TypeScript build and Vite web build passed. Vite reported two non-blocking module directive warnings from Lucide. |
| Expo | Dependency alignment passed. Expo Doctor passed 20 of 20 checks. Expo exported one Hermes bundle per platform for iOS and Android. |

## iPhone workflow

[Student tasks](mobile/student-tasks.png) · [Activity detail](mobile/student-activity.png)

Expo Go opened the instructor bank manager and templates, added a stored question to the assessment editor and displayed academic dates. The native photo picker supplied a JPEG for a new activity. The instructor reopened the activity, saved it and moved to Profile. A separate enrolled student session retrieved the 4,589,750-byte image through its signed link. The download returned HTTP 200 with the JPEG content type and matching file signatures. The [student submission](mobile/student-submission.png) shows the saved answer and its academic timestamp. [Editing the submission](mobile/student-edit.png) restored the saved text and showed the file controls. Cancelling returned to the submission. The material link brought up the [Safari download prompt](mobile/download.png). The simulator test passed after waits for animation acknowledgments.

## Verification environment

The Chrome and API suites use disposable MongoDB replica sets and fictional records. The mobile walkthrough uses Expo Go in an iPhone simulator. Android verification covers dependency compatibility and production bundling. Physical devices and live S3 storage were outside the local test setup.

