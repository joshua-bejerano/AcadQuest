# AcadQuest interface review

All captures use fictional accounts and isolated local databases. The charts show records created and scored through the API. The browser and phone runs use different courses and dates.

## Before and after

| View | Earlier | Updated |
| --- | --- | --- |
| Instructor sign-in | [Before](before/web-login.png) | [After](../screens/web-login.png) |
| Dashboard | [Before](before/web-dashboard.png) | [After](../screens/web-dashboard.png) · [Charts](../screens/analytics.png) |
| Classroom | [Before](before/web-classroom.png) | [After](../screens/web-classroom.png) · [Create](../screens/create-class.png) |
| Activities | [Before](before/web-activities.png) | [After](../screens/web-activities.png) · [Grading](../screens/grading.png) |
| Rewards | [Before](before/web-rewards.png) | [After](../screens/web-rewards.png) · [Requests](../screens/web-redemption-requests.png) |
| Student Home | [Earlier app](../screens/mobile-student-home.png) | [After](mobile/student.png) |
| Instructor dashboard | [Earlier app](../screens/mobile-instructor.png) | [After](mobile/teacher.png) · [Performance](mobile/analytics.png) · [Distribution](mobile/distribution.png) |

## Changes

- The web header had two account controls and inconsistent page actions. Navigation now has one account menu. PageHeader aligns titles, supporting text, invitations and primary actions. Shared styles cover responsive grids, table spacing, hover, press, disabled and busy states. Keyboard users get a visible focus ring and can cycle inside a dialog, close it with Escape and return to the trigger.
- Short forms were competing with records and charts. ActionForm and RecordSheet separate classroom, activity, reward and grading workflows. Editors prefill saved values. The [lesson editor](../screens/web-lesson-editor.png), [assessment builder](../screens/web-create-assessment.png) and [Excel preview](../screens/import.png) retain space for longer work.
- Shared validation covers credentials, names, dates, durations, percentages, grades and costs. A draft can have an unanswered correct-choice field. Publishing requires a valid key. Instructor-only activity and reward edits preserve submissions and the costs of existing claims. Failed writes retain input. A failed follow-up read prompts a reload after a confirmed save.
- Instructors can filter by classroom and term, compare normalized scores, inspect attempts, distinguish on-time, pending, late and missing work, and review participation and merit balances. The mobile trend shows the latest 12 assessment averages. Web shortcuts use the classroom selected in analytics. The charts load with the dashboard, reducing the minified web entry from 742 kB to 291 kB.
- Both mobile roles share a safe-area-aware bar with matching outline and filled Ionicons, an animated capsule and coral selection. The native iOS glass surface is gated by platform support. Other devices use the Expo Blur fallback where available and a neutral surface otherwise. Reduced transparency uses an opaque surface. The website keeps its illustrated navigation and active underline.

## Web routes

| Area | Screens |
| --- | --- |
| Access and overview | [Landing](../screens/web-landing.png) · [Sign in](../screens/web-login.png) · [Dashboard](../screens/web-dashboard.png) |
| Classes | [Classes](../screens/web-classes.png) · [Classroom](../screens/web-classroom.png) · [Students](../screens/web-students.png) · [Grades](../screens/web-grades.png) |
| Lessons | [List](../screens/web-lessons.png) · [New lesson](../screens/web-new-lesson.png) · [Edit lesson](../screens/web-lesson-editor.png) |
| Assessments | [List](../screens/web-assessments.png) · [Builder](../screens/web-create-assessment.png) · [Editor](../screens/web-assessment-editor.png) · [Results](../screens/web-assessment-results.png) |
| Activities | [List](../screens/web-activities.png) · [Submissions](../screens/web-submissions.png) |
| Rewards and preferences | [Rewards](../screens/web-rewards.png) · [Requests](../screens/web-redemption-requests.png) · [Settings](../screens/web-settings.png) |

## Captures from the iPhone simulator

| Area | Screens |
| --- | --- |
| Student | [Sign in](mobile/login.png) · [Home](mobile/student.png) · [Classes](mobile/classes.png) · [Tasks](mobile/tasks.png) · [Rewards](mobile/rewards.png) · [Profile](mobile/profile.png) |
| Focused work | [Activity](mobile/submission.png) · [Keyboard](mobile/submission-keyboard.png) · [Before starting](mobile/quiz-intro.png) · [Timed quiz](mobile/quiz.png) |
| Instructor | [Dashboard](mobile/teacher.png) · [Classes](mobile/instructor-classes.png) · [Assessments](mobile/instructor-assessments.png) · [Activities](mobile/instructor-activities.png) · [Profile](mobile/instructor-profile.png) |
| Forms | [Classroom validation](mobile/class-validation.png) · [Assessment editor](mobile/assessment-editor.png) · [Activity sheet](mobile/activity-sheet.png) |
| Enrollment and classroom | [Registration](mobile/registration.png) · [Join a class](mobile/join.png) · [Classroom](mobile/classroom.png) · [Leaderboard](mobile/leaderboard.png) |
| Learning | [All lessons](mobile/all-lessons.png) · [Lessons](mobile/lessons.png) · [Reader](mobile/lesson.png) · [Assessments](mobile/assessments.png) · [Result](mobile/result.png) · [Activities](mobile/activities.png) |
| Student records | [Class grades](mobile/my-grades.png) · [Grades](mobile/grades.png) · [Alerts](mobile/alerts.png) · [Reward](mobile/reward-details.png) · [History](mobile/reward-history.png) · [Personal information](mobile/personal.png) · [About](mobile/about.png) |
| Instructor records | [Students](mobile/instructor-students.png) · [Lessons](mobile/instructor-lessons.png) · [Grades](mobile/instructor-grades.png) · [Rewards](mobile/instructor-rewards.png) |
| Instructor forms | [Lesson editor](mobile/lesson-editor.png) · [Excel import](mobile/instructor-import.png) · [Question](mobile/question-editor.png) · [Reward](mobile/reward-sheet.png) · [Grading](mobile/grading.png) · [Profile](mobile/edit-profile.png) |

## Verification

- TypeScript, ESLint and the instructor web and server production builds passed. Vite reported two non-blocking module directive warnings from Lucide.
- The regression suite passed with a temporary MongoDB replica set. Tests covered enrollment and access, concurrent edits, scoring, 50-question Excel import, activity and reward updates, reservations, session rotation, database restarts and filtered analytics.
- Chrome and Playwright exercised 19 web routes with reload, history and new-tab navigation. The nine top-level pages were checked for horizontal overflow at 375, 768, 1024, 1280, 1440 and 1920 px. [Phone](../screens/dashboard-375.png) · [Tablet](../screens/dashboard-768.png) · [Desktop](../screens/dashboard-1440.png) · [Full web gallery](../screens/)
- XCUITest drove Expo Go on an iPhone 17e simulator running iOS 27.2. Both accounts signed in and out. Tests covered ten tabs, input and discard behavior, a timed assessment, charts, validation and instructor sheets. The temporary native UI harness was used for local verification.
- The dependency tree resolved. Expo package checks passed and Expo Doctor passed 20 of 20 checks. Expo exported production Hermes bundles for iOS and Android.

## Coverage limits

Only the iPhone 17e completed the simulator walkthrough. Physical haptics, other screen sizes, Android gesture and three-button navigation, older iOS fallbacks and system accessibility toggles still need device checks. The production exports do not verify a signed native build. Live object storage and external sharing were outside the local test setup.
