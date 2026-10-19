# Code Review: TNPSC Master — UI only (run 3, 2026-10-18)

## Verdict
The screens are in good working order. Nothing found loses a learner's answers or shows a wrong score. The new features hold up:
- deleting a result
- the sheet animations
- the logout reset
- the editor load-failure fix
- answer saves that queue per question

The real weaknesses are four patterns that repeat across screens:
1. Keyboard focus is invisible on every custom button.
2. Pop-up sheets cannot be closed with the keyboard.
3. Failed loads show a false "empty" message.
4. The hover effects added on 17 Oct stick after a tap on Android.

None of these blocks USB testing. Fix the hover issue and the admin list bugs before release.

## Top priorities
1. **Hover effects stick after a tap on Android.** Added in the last change, and visible on every main and outlined button (`index.css:109-125`).
2. **Admin can mark a blank option as correct, then cannot save.** Confusing error on a form admins use daily (`AdminApp.tsx:1537-1551`).
3. **Failed loads look like empty data.** The learner Home shows "no results yet" and the admin search shows old rows under a new heading (`ConnectedScreen.tsx:58-61`, `AdminApp.tsx:573-586`).
4. **The admin user list strands you on an empty page after a suspend.** There is no Prev button to get back (`AdminApp.tsx:1090-1106`).
5. **No visible keyboard focus, and sheets have no Escape key or focus handling.** These are accessibility gaps on every screen (`ui.tsx:217-219`, `ui.tsx:655-691`).

## Patterns across screens (systemic)
- **`all: 'unset'` inline style removes the focus ring.** It affects PrimaryButton, OutlineButton, Avatar, Switch, LangToggle, LearnerTabs, rows and the delete buttons. The global `button:focus-visible` rule loses to the inline style. *Fix:* add `!important` to that one outline rule, or set `outline` back inside the shared styles.
- **Double-tap guards read React state, not a ref.** Seen in LoginScreen:39, RegisterScreen:52, ForgotPasswordScreen:68 and QuizFlow:111. The server refuses or repeats safely, so the worst case is an extra request. *Fix:* add a `useRef` busy flag.
- **Swallowed load errors become false empty states.** Seen on Home (stats and recent results), in admin search, subject counts and the editor topics list, and in the Profile `Promise.all`.
- **English-only labels and missing Tamil fallbacks.** Accessible names "Back", "Toggle theme" and "Subjects" are English only, and the result and review text has no English fallback when the Tamil field is empty (`QuizResultScreen.tsx:122,152,180,227,235`, `QuizScreen.tsx:248`).
- **Hard-coded `'g4'` exam fallback.** Seen in App, ConnectedScreen, RegisterScreen and AdminApp.

## Findings

### High
None remain after verification. The three serious-sounding claims in the quiz flow were rejected, and the zero-question auto-submit was downgraded to low (see below).

### Medium
- **Sticky hover on touch.** `index.css:109-125`. `.tm-cta:hover` (lift and brightness) and `.tm-ghost:hover` (a background set with `!important`) stay on after a tap on Android. *Fix:* wrap both hover rules in `@media (hover: hover)`.
- **A blank option can be marked correct.** `AdminApp.tsx:1537-1551`. The save step filters out blank options, so it then says "Mark one option as correct." *Fix:* block marking a blank option, or clear the mark when its text is cleared.
- **Admin search shows the previous results under the new term.** `AdminApp.tsx:573-586, 780-788`. *Fix:* clear `data` (or show a loading state) when the term changes.
- **Subject counts go stale after an add or retire.** `AdminApp.tsx:550-565, 597-600, 657-660`. Only the import step refreshes them. *Fix:* refresh the counts after a save or retire.
- **The user list is stranded on an empty page.** `AdminApp.tsx:1090-1106`. After a suspend or restore empties the last page of a filter, the pager hides because the total is 20 or less. *Fix:* step `page` back when the result is empty and `page > 0`. (Downgraded from high: it needs more than 20 matching users.)
- **The editor stays usable when topics fail to load.** `AdminApp.tsx:1484-1500, 1627-1640`. The topic list is empty while Save keeps the stored topic. *Fix:* show the error and disable Save until topics load.
- **The upload "Create missing topics" switch stays live during a commit.** `QuestionUpload.tsx:67-125, 220`. *Fix:* disable the switch, the file picker and Back while `busy`.
- **Sheets have no Escape key or focus handling.** `ui.tsx:655-691`. Focus doesn't move into the sheet, stay inside it, or return when it closes. This affects the start, logout and delete sheets.
- **Form labels aren't linked to their inputs.** `ui.tsx:88-108`. Screen readers announce the login, register and reset fields with no name.
- **Home hides load failures.** `ConnectedScreen.tsx:58-61`. A failed load shows "Quizzes you finish will show here.", and the stats card disappears.
- **Missing Tamil-to-English fallback.** On the result screen and in the topic kicker (see the patterns above).
- **Profile toggle race.** `ProfileScreen.tsx:68-79`. Two quick toggles can roll back the newer value.
- **Late preferences can apply to the next user.** `App.tsx:86-100`. A preferences response that lands after sign-out can set language or theme for the next user. *Fix:* use a cancelled flag keyed on the user.

### Low
- A zero-question mock test auto-submits, because a duration of 0 counts as out of time (`QuizScreen.tsx:105-112`). It can't happen today: the server never returns an empty pool.
- In Practice mode, a question with no correct option shows a red pick with no explanation (`QuizScreen.tsx:136-143`). No question in the bank is like that today.
- `logout` has no try/catch (`App.tsx:120-123`).
- `signOut()` keeps `prefCount` and `quizType` (`App.tsx:60-67`).
- Preference saves fail silently (`App.tsx:105-115`).
- Reduced motion still spins the loader, slowly (`index.css:178-181`).
- The retire confirm sheet is dead code (`AdminApp.tsx:522, 867-886`).
- Back stays enabled during an upload commit (`QuestionUpload.tsx:134-137`).
- PYQ year has no range check (`AdminApp.tsx:1558, 1728`).
- The subjects effect has no cancellation (`AdminApp.tsx:550-565`).
- Register is stuck on `'g4'` if the exam list fails (`RegisterScreen.tsx:38, 201`).
- The unit is found by array position, not `u.index` (`BrowseScreen.tsx:74, 241`).
- `text()` falls back only on null, not on an empty string (`QuizScreen.tsx:166-167`).
- The language pills and count input have no `aria-pressed` or accessible name (`ProfileScreen.tsx:201-222`).

### Rejected on verification
- *"Retry leaves in-flight sends writing into the new attempt"* (QuizFlow). Retry is reachable only from the result screen, after submit has waited for every send and resent the failed ones. Nothing can be in flight.
- *"The answer-failed banner survives a retry"* (QuizFlow). Submit only succeeds when there are no failed answers, so the flag is already false.
- *"A lost submit response leaves the learner stuck"* (QuizFlow). `submitSession` returns the saved result for a session that is already submitted, so retrying works.
- *"A double submit surfaces an error"* (QuizFlow:111). For the same reason, the second call gets the same result. Kept only as part of the double-tap pattern above.

## How the review ran
- **Team:** 1 manager on Opus 5.5 and 4 Haiku reviewers, run in parallel.
  - Phase 1 (planning) was done by an Opus agent while the session ran on Sonnet.
  - Phase 3 (checking the findings) was done in this session after it switched to Opus.
- **Scope:** the user asked for UI only partway through. The server packages A and B were stopped before they finished. Package C covered both server and screens, and only its findings on the screens were kept.
- **Packages used:**
  - C: auth screens (Security)
  - D: admin panel UI (Correctness)
  - E: shell, Home, shared UI and the CSS animations (Correctness and accessibility)
  - F: quiz flow and browse screens (Correctness)
- **Findings:**
  - 34 UI findings were raised: D 11, E 12, F 9, and C's 2 screen findings.
  - 6 were rated high: 3 were downgraded to medium (the stranded user list, the focus ring, the sheet keyboard handling), 1 was downgraded to low (the zero-question mock test), and 2 were rejected. 2 more claims, rated medium, were also rejected.
  - Not every medium or low claim was checked line by line.
  - C also raised 10 server and data-layer findings. These are out of scope here, and they match items already known from the 17 Oct review.
- **The manager opened 3 excerpts:** `QuizFlow.tsx` 44-83, `AdminApp.tsx` 1080-1129, and a grep of `setAttemptKey` / `answerFailed`.
- **Coverage:** the reviewers read all 30 UI files they were assigned.
- **Not covered:** `app/src/i18n.ts` (a string table), the server code, and the client data layer (`http.ts`, `apiClient.ts`), which is not UI.
