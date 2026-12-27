# AcadQuest design playbook

The Expo app and public website share the AcadQuest identity. Mobile theme tokens are independent of the authenticated web palette.

## Identity

Use `BrandMark` or `Wordmark` from [Brand.tsx](src/Brand.tsx). Three offset trapezoids create a modular ascending path with deliberate open space. Keep the mark monochromatic: black in light mode and white in dark mode.

- The mark uses a square 100-unit view box. Allow clear space of at least 20% of its width on all sides. Use a 32-point mark in headers.
- Use the brandmark throughout the mobile app, including welcome, authentication, loading, About, compact headers and splash screens.
- [Brand artwork](assets/brand) contains transparent SVG and PNG marks in light, dark and single-color forms. Preserve the view box and aspect ratio. App icons use a black mark on white or a white mark on black.
- Keep the opaque 1024-pixel application icons, Android background, transparent adaptive foreground, monochrome mask and transparent splash images in sync with the vectors. Expo reads these from [app.json](app.json) and [app.config.ts](app.config.ts). Regenerate native resources after changing them.

## Color and interaction

[design.ts](src/design.ts) defines both mobile themes, illustration backgrounds, glass, typography, geometry and motion. [palette.ts](palette.ts) resolves System, Light and Dark. Read live colors in render or through the styles rebuilt by `applyTheme`. Subscribe to `ThemeMode` in long-lived controls that can outlive the screen render, including confirmation dialogs.

| Role                         | Light   | Dark    |
| ---------------------------- | ------- | ------- |
| Canvas                       | #FFFFFF | #101010 |
| Card and secondary action    | #FFFFFF | #1C1C1C |
| Input and raised sheet       | #FFFFFF | #252525 |
| Border                       | #C1CDDE | #333333 |
| Primary text                 | #222222 | #F5F5F5 |
| Secondary text               | #45556B | #A1A1A1 |
| Primary action               | #2457C5 | #2457C5 |
| Pressed primary              | #1A439D | #1A439D |
| Link, focus and active label | #2457C5 | #A4C8FF |
| Selection                    | #E6EFFF | #333333 |
| Disabled fill                | #E3EAF5 | #252525 |

- Use `Button` for actions. Pair enabled blue and destructive fills with white text. Keep loading actions legible and block repeat taps. Use the disabled text and fill pair for unavailable actions. Outline secondary actions and use a selected surface for press feedback.
- Use `Segments` for filters. Indicate selection with fill, border and accessibility state. Preserve horizontal scrolling for long labels. Give inputs a visible focus ring and a text explanation for validation errors.
- Aim for at least 4.5 to 1 for text and 3 to 1 for essential control boundaries and focus indicators. Check disabled and pressed states on the surface that hosts them.
- The root status bar derives its foreground from canvas luminance during startup and navigation. Focused detail covers derive it from their subject tint. Reserve the top inset above artwork. Keep raised headers opaque, and ensure each cover and its raised header use compatible status content. Readers and search keep the top inset on a themed surface.

## Illustration and layout

Use [Category.tsx](src/Category.tsx) for the 27 transparent clay PNGs. Match soft matte volume, rounded forms, pastel pigments and light from the upper left. Keep silhouettes readable at 32 points. Avoid fabric, seams, emoji, plates and square white backgrounds. Use outline symbols for back, close, search, visibility and other utility controls. Keep uploaded content intact.

Use [IllustrationCover](src/Illustrations.tsx) for subject and content artwork. Match the subject first for classes and lessons. Use a notebook for activities, a checklist for quizzes, a gift for rewards and a star coin for merit. Empty states use relevant category art. Use the trophy for a passing result and a target for another attempt.

Use Figtree with the shared text wrapper. Base body type is 16/24, headings 21/26 and titles 28/34. Use 20-point screen gutters, 12-point control gaps and touch targets at least 44 points wide and tall. Keep list rows on the canvas, group related fields in sheets and use rounded surfaces for standalone cards.

## Navigation and session state

The 60-point dock has five equal slots with 32-point transparent clay icons. The 4-point padding and 1-point edge leave 50 points for the touch height. Show the active route or open group with a sliding translucent highlight. Snap into place with reduced motion. Keep full accessibility labels, selected and expanded states, and group menu text. Hide all captions within the dock.

Keep the floating dock inset by at least 12 points at the bottom and 14 at the sides. Reserve its height at the end of scrollable content via `useDockInset`. Use the system glass or blur material where supported and respect reduced transparency.

Wait for fonts and session restoration before mounting the navigator. Use [root route guards](src/app/_layout.tsx) as the single authority for sign-in and sign-out. The student Home dashboard and instructor Dashboard each use their index tab. Sign-out clears the stack and restores Welcome. Search is a signed-in detail opened by submitting a query. Cold starts from stale search URLs resolve through the dashboard guards.

## Welcome and motion

[WelcomeSlides.tsx](src/WelcomeSlides.tsx) introduces classes, lessons and quizzes, grades, then merit rewards. Use a separate layered composition for each scene. Place objects in percentage coordinates, vary float phase and depth, and keep the subject clear of caption text.

Advance every 4.6 seconds while focused and active. Use the shared spring and parallax presets. Swiping and tapping a pagination target select a scene. Pause stops autoplay and floating until resumed. Reduced motion disables autoplay, transitions and floating while retaining manual controls. Get Started stays in the safe-area footer outside the scrolling showcase.

## Public web landing page

[Landing.tsx](../instructor-web/src/layouts/Landing.tsx) loads on the public root. Scope presentation styles to the landing page. Keep the current sign-in and registration forms at `/login` and `/login#register`. Keep download availability tied to configured store links.

- Start with an illuminated phone on charcoal. Pull back to reveal the dashboard, split keywords and floating lesson card. Fan out classes, lessons and assessments on the light stage. Pair the student screen with instructor analytics, then use a dark feature grid and blue closing scene.
- Use transparent clay objects and WebP captures from the mobile interface with fictional classroom data. Refresh the [showcase files](../instructor-web/src/assets/showcase) when those screens change. Render the inert desktop preview from the existing dashboard components. Source the animated metrics from `exampleDashboard` and label them as examples.
- Drive transformations from scroll position. Keep manual scrolling, keyboard navigation and native dialog dismissal. Let visitors pause floating artwork. Reduced motion removes the extended scroll track and motion while preserving all six previews and actions.
- Check navigation and actions at narrow widths, both system themes, keyboard focus return, motion settings, short viewports and intermediate scroll positions.

## Review

Inspect all route screens in both modes, including student and instructor flows. Check small screens, large text, modal controls, password visibility, selected filters, empty states, quizzes, long titles and the final row below the dock. Verify the app icons, native glass and system status content on a device. Browser renders with sample data can show layout and theme changes but cannot establish native rendering or live API behavior.
