# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A bilingual (English/Tamil) TNPSC exam-prep quiz app for Android. Three code
layers plus a set of design artifacts:

| Path | Role |
| --- | --- |
| `server/` | Node.js + Express + MongoDB (Atlas) API via Mongoose. The only thing that talks to the database. |
| `mobile/src/api/` | Canonical TypeScript data layer. Framework-free, dependency-free. |
| `app/` | The Android app: Capacitor + React + Vite + TS. |
| `web/tnpsc-api.js` | Browser data layer for running the old prototypes against the live API. |
| `*.dc.html`, `uploads/stitch_*/` | Design artifacts, **not build inputs**. See below. |

`WIRING.md` covers the database and API. `app/README.md` covers the Android
build. `mobile/README.md` covers the data layer as a drop-in.

## Commands

```bash
# Local dev database — no MongoDB install needed. Leave it running in its own
# terminal; data persists in server/.mongodb-data. See scripts/dev-db.js
$env:DEV_DB_PORT = '27018'; npm run db:dev --prefix server   # see "Local environment state"

# API — needs server/.env (copy from .env.example)
cd server && npm start          # or: npm run dev   (node --watch)
cd server && npm run db:uri     # prompts for the Atlas connection string, writes MONGODB_URI into .env
cd server && npm run db:setup   # idempotent: validators + indexes, seeds only an empty bank — use on Atlas
cd server && npm run db:reset   # DESTRUCTIVE: drops every collection, reapplies schema + seed
cd server && npm test           # 219 checks over an in-memory MongoDB it starts itself

# Bulk-load questions — dry run by default, --commit writes. See db/QUESTIONS-CSV.md
cd server && node scripts/import-questions.js questions.csv [--commit] [--create-topics]

# App
cd app && npm run dev           # Vite on :5173 — develop the Android app in a browser
cd app && npm run build         # tsc -b && vite build
cd app && npm run lint          # oxlint
```

Building the APK needs **JDK 21** (Capacitor 8 compiles against Java 21; Android
Studio's bundled JBR is 17 and fails with `invalid source release: 21`):

```bash
export JAVA_HOME="C:/Program Files/Microsoft/jdk-21.0.12.101-hotspot"
export ANDROID_HOME="C:/Users/sarav/AppData/Local/Android/Sdk"
cd app && npm run build && npx cap sync android && cd android && ./gradlew.bat assembleDebug
```

`npm test` in `server/` runs three end-to-end suites (`test/api.mjs`,
`test/scripts.mjs`, `test/standalone.mjs`) that start their own MongoDB via
`mongodb-memory-server` and drive the real Express app over HTTP — nothing needs
to be installed or running first. The app itself has no test suite; verification
there is still done by driving the running app.

## Architecture

### Mongoose for questions and topics, the driver for the rest

`src/db.js` opens one Mongoose connection (Atlas-tuned: 10s server selection,
buffering off, pool of 10, zlib, `autoIndex` off in production, URI redacted in
logs). `src/models/` holds the `Question` and `Topic` schemas; the questions
repository and the CSV importer go through them (`.lean()` reads with
projections, `Question.create()` writes with schema validation). Users, quiz
sessions, exams and subjects still use the driver's collection API through
`col()` on the same connection. Index names in the Mongoose schemas must stay
identical to `db/schema.js`, or dev-mode `autoIndex` will hit an
IndexOptionsConflict. `nextId()` deliberately runs outside transactions.

### The data layer exists twice — keep both in sync

`mobile/src/api/` is canonical; `app/src/api/` is a **copy** of it. A change to
one must be copied to the other, or the app and the documented drop-in layer
drift apart. Only `app/src/apiClient.ts` is app-specific (base URL, Capacitor
storage adapter, 401 handler).

### API response shapes deliberately mirror the old prototype

Endpoints return `{ id, en, ta, ... }` and questions carry `opts[].ok`,
`expEn/expTa`, `tipEn/tipTa` — the exact shape of the `EXAMS` / `SUBJECTS` /
`TOPICS` / `QUESTIONS` literals in `TNPSC Quiz v2.dc.html`. This is intentional:
screens ported from the prototype keep their data reads unchanged. Do not
"clean up" these shapes without also porting the screens.

### A mock test never ships its answer key

`repositories/questions.js` shapes questions with a `withAnswers` flag.
`POST /api/quiz/sessions` omits `ok`, explanations and memory tips when
`quizType = 'MOCK_TEST'`, and `POST .../answers` replies with only
`{ recorded: true }`. Everything arrives with the submit response, in
`result.review`. The client decides what to reveal from `attempt.reveal`.
Any change to question serialization has to preserve this.

### Documents embed what the relational model joined

`options[]` lives inside a question; `preferences` and `stats` inside a user;
`answers[]` inside a quiz session. `exams.subjectIds[]` replaces the
`exam_subjects` junction table. Topic, question and option ids stay **numeric**
(a `counters` collection plus `nextId()` in `src/db.js`) because
`mobile/src/api/types.ts` declares them as `number`.

### The quiz pool is written up front

Opening a session writes one `answers[]` entry per question with
`selectedOptionId` null. Answering is a positional `$set` into that array,
"skipped" is a stored state rather than a missing entry, and an attempt survives
a reload. `orderIndex` on each entry carries question order, since answering
rewrites entries in place.

### Transactions need a replica set

MongoDB has no multi-document transactions on a standalone `mongod`. The
embedding above means only two writes need one: `submitSession()`, which closes
the session document and folds the result into the user document, and
`deleteSession()`, which removes a learner's attempt and rebuilds their stats
from the attempts left (`recomputeStats()` in `users.js`). On a standalone the
delete lands first; a failed rebuild is corrected by the next one.
`withTransaction()` in `src/db.js` detects the deployment on first use, warns
once, and falls back to plain writes on a standalone. Don't add a third
multi-collection write without checking that path.

### One correct option, enforced by the collection validator

Options are embedded, so this is a property of one document: the `questions`
validator requires `$size` of the options filtered on `isCorrect` to be `≤ 1`.
Any number of wrong options is fine. Validator failures come back as error 121,
which `app.js` maps to HTTP 400.

### MongoDB has no foreign keys

The diagram's `ON DELETE CASCADE` chains are gone. The repositories are the only
writers and carry referential integrity themselves. The one runtime delete
is a learner removing their own quiz attempt; revision and subject accuracy are
read from sessions, so only the embedded user stats need rebuilding. Any other
delete path has to unwind its own references.

### The schema deviates from the diagram in four places

`er-diagram.html` is the original data model; `server/db/schema.js` adds
`quizSessions.subjectId`/`topicId`, `questionCount`/`completedAt`, two extra
`quizType` values (`DAILY_CHALLENGE`, `PYQ`), and `answers[].orderIndex`.
All four are commented in `schema.js` and explained in `WIRING.md`. The diagram
has not been updated to match.

`server/db/legacy-mysql/` holds the superseded MySQL DDL. It is reference only —
nothing reads it.

## Android specifics that are easy to break

- **`androidScheme: 'http'`** in `capacitor.config.ts`. Capacitor defaults to
  `https`, which would make the app's origin `https://localhost` and cause every
  call to the plain-http dev API to be blocked as mixed content.
- **`android/app/src/main/res/xml/network_security_config.xml`** permits cleartext
  for `localhost`, `10.0.2.2` and `10.0.3.2` only. Without it Android 9+ blocks
  both the app's own origin and the API.
- **The web view is edge to edge, under the status bar.** `env(safe-area-inset-top)`
  is the status bar's height (about 41px on the test phone, 0 in a browser). Pinned
  headers therefore stick at `top: env(safe-area-inset-top)`, never `top: 0`, which
  slid them behind the clock; `body::before` in `index.css` paints the strip above
  them, and `App.tsx` sets the status-bar icon style from the theme. A desktop
  browser has no inset, so this only shows on a device or emulator.
- **`localhost` inside the app is the phone**, not the dev machine.
  `apiClient.ts` picks `10.0.2.2:4000` on Android. A physical phone needs a LAN
  IP via `VITE_API_BASE_URL`, added to both the network security config and
  `CORS_ORIGIN` in `server/.env`.
- CORS matters for the Capacitor WebView (origin `http://localhost`) but not for
  React Native.

## Design artifacts are not build inputs

`TNPSC Quiz v2.dc.html` (the fullest prototype), `TNPSC Quiz.dc.html`,
`TNPSC Master.dc.html`, `TNPSC Master Quiz.html`, `android-frame.jsx`,
`ios-frame.jsx`, `support.js` and `uploads/stitch_*/` are Claude Design canvas
files and Stitch exports. They are the visual and copy reference for screens
still to be built — read them when implementing a screen, never import them.
`app/src/theme.ts` and `app/src/i18n.ts` hold values lifted from them.

## Local environment state

**A MongoDB 9.0 Windows service now owns port 27017** (installed later for
other projects; it holds none of this project's data). This project's
development database runs on **27018** instead, via `npm run db:dev` with
`DEV_DB_PORT=27018` (`scripts/dev-db.js`): it launches the real mongod binary
that `mongodb-memory-server` already caches for the test suites, as a
**durable, single-node replica set** with its dbPath in `server/.mongodb-data`
(gitignored). The replica-set member address stored in that folder is
`127.0.0.1:27018`, so starting it on any other port fails with NodeNotFound.
Two consequences worth knowing:

- data survives a restart, unlike the ephemeral instances the tests spin up;
- being a replica set, it takes the *same* transaction path Atlas does, so
  `submitSession()` is exercised for real rather than through the standalone
  fallback.

`server/.env` points at `mongodb://127.0.0.1:27018/?replicaSet=rs0` for this.
The API listens on `127.0.0.1` only (`HOST` in .env overrides); the phone
reaches it through `adb reverse tcp:4000 tcp:4000`.
It is a development convenience only — no authentication, bound to localhost.
Production still means Atlas: run `npm run db:uri`, paste the srv URI, then
`npm run db:setup`. `.env.example` lists the Atlas user / network-access steps.
`npm test` needs none of this — it starts its own `mongod`.

MySQL 8.4.9 is still installed (data directory `C:\ProgramData\MySQL\MySQL
Server 8.4\Data`, config `my.ini` there, root with no password) but nothing in
this project uses it any more.

## Known gaps

- API error messages are English only; the app displays them verbatim even in
  Tamil. Needs message codes or `Accept-Language`.
- Fonts load from Google at runtime rather than being bundled into the APK.
- No offline support and no password reset. Login is rate limited in memory
  (`src/rateLimit.js`), which resets on restart and is per process. Tokens are
  not revoked individually, but every request re-reads the account, so
  suspending or deleting a user takes effect at once.
- A quiz cannot be resumed after the app is reloaded or killed, and Android's
  hardware Back button is not handled (it needs `@capacitor/app`).
- Questions are authored in the admin panel (Add question, search + edit) or
  bulk-loaded from CSV / Excel, by upload or `scripts/import-questions.js`.
  Both bulk routes run `src/importer.js`.
