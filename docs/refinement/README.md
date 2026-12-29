# Cogni interface review

All captures use fictional accounts and isolated local databases. The charts show records created and scored through the API. The browser and phone runs use different courses and dates.

## Changes

- The web header had two account controls and inconsistent page actions. Navigation now has one account menu. PageHeader aligns titles, supporting text, invitations and primary actions. Shared styles cover responsive grids, table spacing, hover, press, disabled and busy states. Keyboard users get a visible focus ring and can cycle inside a dialog, close it with Escape and return to the trigger.
- Short forms were competing with records and charts. ActionForm and RecordSheet separate classroom, activity, reward and grading workflows. Editors prefill saved values. The lesson editor, assessment builder and Excel preview retain space for longer work.
- Shared validation covers credentials, names, dates, durations, percentages, grades and costs. A draft can have an unanswered correct-choice field. Publishing requires a valid key. Instructor-only activity and reward edits preserve submissions and the costs of existing claims. Failed writes retain input. A failed follow-up read prompts a reload after a confirmed save.
- Instructors can filter by classroom and term, compare normalized scores, inspect attempts, distinguish on-time, pending, late and missing work, and review participation and merit balances. The mobile trend shows the latest 12 assessment averages. Web shortcuts use the classroom selected in analytics. The charts load with the dashboard, reducing the minified web entry from 742 kB to 291 kB.
- Both mobile roles share a safe-area-aware bar with matching outline and filled Ionicons, an animated capsule and blue selection. The native iOS glass surface is gated by platform support. Other devices use the Expo Blur fallback where available and a neutral surface otherwise. Reduced transparency uses an opaque surface. The website keeps its illustrated navigation and active underline.

## Verification

- TypeScript, ESLint and the instructor web and server production builds passed. Vite reported two non-blocking module directive warnings from Lucide.
- The regression suite passed with a temporary MongoDB replica set. Tests covered enrollment and access, concurrent edits, scoring, 50-question Excel import, activity and reward updates, reservations, session rotation, database restarts and filtered analytics.
- Chrome and Playwright exercised 19 web routes with reload, history and new-tab navigation. The nine top-level pages were checked for horizontal overflow at 375, 768, 1024, 1280, 1440 and 1920 px.
- XCUITest drove Expo Go on an iPhone 17e simulator running iOS 27.2. Both accounts signed in and out. Tests covered ten tabs, input and discard behavior, a timed assessment, charts, validation and instructor sheets. The temporary native UI harness was used for local verification.
- The dependency tree resolved. Expo package checks passed and Expo Doctor passed 20 of 20 checks. Expo exported production Hermes bundles for iOS and Android.

## Coverage limits

Only the iPhone 17e completed the simulator walkthrough. Physical haptics, other screen sizes, Android gesture and three-button navigation, older iOS fallbacks and system accessibility toggles still need device checks. The production exports do not verify a signed native build. Live object storage and external sharing were outside the local test setup.
