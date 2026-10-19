# Wiring the TNPSC Master app to MongoDB

The ER diagram in `er-diagram.html` is now a running MongoDB database, an Express
API over it, and a browser data layer that hands the app the same shapes its
hardcoded literals used to hold.

```
server/
  db/schema.js         collections, JSON-schema validators and indexes
  db/seed.js           the prototype's exams, subjects, topics and questions
  db/legacy-mysql/     the superseded MySQL DDL, kept for reference only
  scripts/reset-db.js  drops everything, applies schema.js then seed.js
  src/db.js            the Mongoose connection; getDb()/col()/nextId()/withTransaction()
  src/models/          Mongoose schemas — Question and Topic today
  src/auth.js          bcrypt hashing, JWT issue/verify, route guards
  src/repositories/    one module per area of the diagram
  src/routes/          HTTP surface
  test/                three end-to-end suites over an in-memory MongoDB
web/
  tnpsc-api.js         browser client — returns EXAMS / SUBJECTS / TOPICS / QUESTIONS
mobile/
  src/api/             drop-in TypeScript client for the React Native / Capacitor app
```

The API's response shapes are unchanged from the MySQL version, so nothing in
`app/`, `mobile/` or `web/` needed touching when the database was swapped.

The Android app is the real client — see [mobile/README.md](mobile/README.md) for
that layer, including the two Android gotchas (`localhost` is the phone, and
cleartext HTTP is blocked on Android 9+). The `web/` client stays useful for
running the `.dc.html` prototypes against the live API in a desktop browser;
section 2 below is written for that case.

## 1. Bring the database up

```bash
cd server && npm install
```

Copy `.env.example` to `.env` and set a JWT secret. Then point `MONGODB_URI`
at a database — either a local one for development, or Atlas.

### A local dev database, with nothing to install

MongoDB does not have to be installed on the machine. `mongodb-memory-server`
(a devDependency the test suites already use) caches a real mongod binary, and
`npm run db:dev` runs it as a **durable single-node replica set** on
`127.0.0.1:27017`:

```bash
npm run db:dev      # leave this running in its own terminal; Ctrl+C stops it
```

It differs from the throwaway instances the tests spin up in two ways that
matter. Its dbPath is `server/.mongodb-data` (gitignored), so seeded content,
accounts and attempts survive a restart; and being a replica set it takes the
real transaction path rather than the standalone fallback — the same path Atlas
takes, so `submitSession()` is exercised properly. It has no authentication and
binds to localhost: development only, never a deployment. `.env` ships pointing
at it (`mongodb://127.0.0.1:27017/?replicaSet=rs0`).

### Or Atlas

Paste the connection string into `.env` yourself, or let the prompt do it:

```bash
npm run db:uri
```

It reads the string from the terminal (so the password stays out of shell
history), refuses the ones that will not work — the `<password>` placeholder
still in place, a password with an unencoded `@` or `/`, the example string
from `.env.example` — and rewrites just that one line. Then:

```bash
npm run db:setup
```

That creates the collections with their validators and indexes and, if the
question bank is empty, loads the seed content — the five exams, three
subjects, twenty-two topics and six bilingual questions the prototype shipped
with. It is idempotent and never drops anything, so it is the one to run against
MongoDB Atlas. `npm run db:reset` is the destructive version for a local
database: it drops every collection first, user accounts and attempts included.

### MongoDB Atlas

The server connects through [Mongoose](https://mongoosejs.com) and is set up
for an Atlas cluster as the normal deployment. `.env.example` walks through
the three Atlas steps (a `readWrite` database user scoped to `tnpsc_master`,
the IP allowlist, the `mongodb+srv://` URI). What `src/db.js` does with it:

- **TLS, retryable writes and the replica set** come from the `mongodb+srv://`
  URI itself; nothing is configured twice.
- **Credentials stay in the URI and the URI stays in `.env`.** Every log line
  and boot error passes through `redact()`, so `user:password@` never reaches
  a log. In production (`NODE_ENV=production`) `MONGODB_URI` is mandatory —
  there is no localhost fallback.
- **Fail fast, not hang.** `serverSelectionTimeoutMS` is 10s, so a wrong host
  or a missing IP-allowlist entry fails the boot with a pointer to the Atlas
  setting to check. Mongoose command buffering is off: a query issued before
  the connection is up throws rather than queueing.
- **One pool, sized for one process.** `maxPoolSize: 10`, one socket kept warm,
  zlib wire compression (the compressor Node ships with).
- **Indexes are owned by `db/schema.js`**, applied by `db:setup`. The Mongoose
  schemas declare the same indexes under the same names, so development
  `autoIndex` finds them present and creates nothing; in production it is off.

Questions and topics are read and written through the Mongoose models in
`src/models/`. Reads are `.lean()` (plain objects — the API only serialises
them) and use projections, so a mock test's correct flags never leave the
database. Writes go through `Question.create()`, whose schema refuses a
question with fewer than two options or more than one correct one *before* the
round trip; the collection validator in `db/schema.js` is the second guard for
anything that bypasses the model. Users, sessions, exams and subjects still use
the driver's collection API via `col()` — same connection, same pool.

```bash
npm start
```

`GET http://localhost:4000/health` returns `{"ok":true}` once the driver can
reach MongoDB. The server connects before it listens, so a bad URI fails at boot
with a clear message instead of turning every request into a 500.

Requires **MongoDB 5.0+** — the validators use `$expr` inside a collection
validator and the aggregations use `$first` as an accumulator expression.

### Transactions need a replica set

MongoDB only offers multi-document transactions on a replica set or a sharded
cluster. A standalone `mongod` rejects them outright.

The document model was chosen so this matters in exactly one place: submitting
an attempt, which closes the session document and folds the result into the
user's stats document. Everything else — signing up, opening an attempt,
recording an answer — is a single-document write and atomic anywhere.

`withTransaction()` in `src/db.js` detects the deployment on first use. On a
standalone it logs a warning once and runs the write without a transaction,
which is fine for development. For production, run a replica set — a single-node
one is enough:

```bash
mongod --replSet rs0 --dbpath /path/to/data
mongosh --eval "rs.initiate()"
```

Then use `mongodb://127.0.0.1:27017/?replicaSet=rs0`. MongoDB Atlas is a replica
set already, so there the transaction path is the one that always runs.

## 2. Point the app at the API

Serve the prototype over HTTP (not `file://`, which `fetch` will refuse) and add
that origin to `CORS_ORIGIN` in `.env`. Then load the client:

```html
<script src="./web/tnpsc-api.js"></script>
```

`window.TNPSC` is ready to use. In `TNPSC Quiz v2.dc.html`, the four literals
near the top of the `<script type="text/x-dc">` block become empty holders:

```js
let EXAMS = [], SUBJECTS = [], TOPICS = {}, QUESTIONS = [];
```

and `componentDidMount` fills them:

```js
async componentDidMount() {
  this.t = setInterval(() => { if (this.state.screen === 'quiz') this.setState(s => ({ secs: s.secs + 1 })); }, 1000);

  const content = await TNPSC.loadContent(this.state.exam);
  EXAMS = content.EXAMS; SUBJECTS = content.SUBJECTS; TOPICS = content.TOPICS;

  if (TNPSC.isSignedIn()) {
    const prefs = await TNPSC.preferences();
    this.setState({ lang: prefs.languageMode.toLowerCase(), dark: prefs.darkMode, screen: 'home' });
  } else {
    this.forceUpdate();
  }
}
```

Starting a quiz becomes one call. The response's `questions` array *is* the
prototype's `QUESTIONS`, so the pool is just its indices:

```js
async startSelected(type) {
  const list = TOPICS[this.state.subject] || [];
  const topic = list[Math.min(this.state.topic, list.length - 1)];
  const attempt = await TNPSC.startQuiz({
    examId: this.state.exam,
    subjectId: this.state.subject,
    topicId: topic && topic.id,
    quizType: { daily: 'DAILY_CHALLENGE', practice: 'PRACTICE', mock: 'MOCK_TEST', pyq: 'PYQ' }[type]
  });

  QUESTIONS = attempt.questions;
  this.setState({
    screen: 'quiz', sessionId: attempt.sessionId, reveal: attempt.reveal,
    pool: QUESTIONS.map((_, i) => i), type, qi: 0, answers: {}, marks: {}, secs: 0
  });
}
```

`pick()` keeps its optimistic local update and posts the answer alongside:

```js
pick(qIdx, oIdx) {
  if (this.state.answers[qIdx] !== undefined && this.revealMode()) return;
  this.setState(s => ({ answers: Object.assign({}, s.answers, { [qIdx]: oIdx }) }));

  const q = QUESTIONS[qIdx];
  TNPSC.answer(this.state.sessionId, q.id, q.opts[oIdx].id).then(feedback => {
    // A mock test replies { recorded: true } and nothing else. Every other type
    // returns isCorrect plus the explanation and memory tip for the panel.
    if (feedback.expEn) {
      q.expEn = feedback.expEn; q.expTa = feedback.expTa;
      q.tipEn = feedback.tipEn; q.tipTa = feedback.tipTa;
      q.opts.forEach(o => { if (o.id === feedback.correctOptionId) o.ok = true; });
      this.forceUpdate();
    }
  });
}
```

Finishing the quiz replaces `scored()` on the result screen. The server already
knows every answer, so it returns the whole screen:

```js
async finish() {
  const result = await TNPSC.submitQuiz(this.state.sessionId, this.state.secs);
  QUESTIONS = result.review;               // now carries answers, even for a mock test
  this.setState({ screen: 'result', result });
}
```

`result` holds `correct`, `wrong`, `skipped`, `accuracyPct`, `timeTakenSecs`,
`topics`, `strong` and `weak` — the same fields the result screen was computing
in the browser, and `review` for the review screen.

The register and login screens map straight across:

```js
TNPSC.register({ fullName: s.regName, email: s.regEmail, mobile: s.regMobile,
                 password: s.regPw, targetExamId: s.regExam })
TNPSC.login({ identifier: s.loginId, password: s.loginPw })
```

Both store the token in `localStorage`, so a returning learner lands signed in.

## 3. What the API exposes

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | create account, returns token + user |
| `POST` | `/api/auth/login` | email **or** mobile in one `identifier` field |
| `GET` | `/api/auth/me` | current user |
| `GET` | `/api/exams` | exam cards, with the signed-in learner's attempts and accuracy |
| `GET` | `/api/exams/:examId/subjects` | subject cards, with bank size and accuracy |
| `GET` | `/api/subjects/:subjectId/topics` | topics with live question counts |
| `GET` | `/api/subjects/:subjectId/units` | the same topics grouped three to a unit |
| `POST` | `/api/quiz/sessions` | open an attempt, get the questions |
| `POST` | `/api/quiz/sessions/:id/answers` | record one answer, get the reveal payload |
| `POST` | `/api/quiz/sessions/:id/submit` | close the attempt, get the result + review |
| `GET` | `/api/quiz/sessions/:id/result` | re-read a finished result |
| `GET` | `/api/quiz/sessions` | recent attempts for the home screen |
| `GET` | `/api/me/stats` | streak, quizzes done, accuracy |
| `GET`/`PUT` | `/api/me/preferences` | language, timer, question count, reveal, dark mode |
| `PUT` | `/api/me/target-exam` | change the learner's target exam |

Content reads work without a token; the progress numbers on each card come back
as zero for a guest. Everything under `/api/quiz` and `/api/me` requires one.

## Decisions worth knowing about

**A mock test never ships its answer key.** The prototype had every `ok` flag and
explanation in the page, which is fine for a design canvas and not fine once
scores are recorded. `POST /sessions` omits `ok`, `expEn/expTa` and `tipEn/tipTa`
for `MOCK_TEST`; they arrive with the submit response. For practice and the
other reveal modes they come back per answer, as the panel needs them.

**The pool is written up front.** Opening an attempt writes one `answers[]` entry
per question with `selectedOptionId` null. Answering is then a positional `$set`
into that array, a skip is a real stored state rather than a missing entry, and a
reload can resume the attempt. The diagram's `(session_id, question_id)` unique
key survives as a validator rule: no two entries in one attempt may name the same
question.

**One correct option, enforced in the database.** Options are embedded in the
question, so this is a property of a single document and the collection validator
counts them: `$size` of the options filtered on `isCorrect` must be `≤ 1`. Any
number of wrong options is still fine. (The MySQL version needed a stored
generated column and a unique index to say the same thing, because it had no
partial unique index.)

**What the database no longer enforces.** MongoDB has no foreign keys, so the
diagram's `ON DELETE CASCADE` chains are gone: the repositories are the only
writers and are responsible for referential integrity. Nothing deletes content at
runtime today, so nothing depends on them — but an admin delete path would have
to unwind its own references. Unique keys, the `CHECK` on question count and
every `ENUM` all survived, as unique indexes and validator rules.

**Passwords** are bcrypt at 12 rounds. Login answers with the same message
whether the account is missing or the password is wrong.

## How the tables became documents

| Was | Is now |
| --- | --- |
| `exams` | `exams`, with `subjectIds[]` in place of the `exam_subjects` junction table |
| `subjects`, `topics` | unchanged, one document per row |
| `questions` + `options` | `questions`, options embedded as `options[]` |
| `users` + `user_preferences` + `user_stats` | `users`, the two 1:1 tables embedded as `preferences` and `stats` |
| `quiz_sessions` + `quiz_answers` | `quizSessions`, answers embedded as `answers[]` |
| `AUTO_INCREMENT` | a `counters` collection — `nextId()` in `src/db.js` (outside any transaction, so a rollback cannot reissue an id) |

Topic, question and option ids stay **numeric** rather than becoming ObjectIds,
because `mobile/src/api/types.ts` declares them as `number` and the app sends an
option id back when the learner picks one.

Embedding removed two transactions the relational version needed: signup wrote
three rows and now writes one document, and opening an attempt wrote a session
row plus one row per question and now writes one document.

## Deviations from the diagram

Four, all marked in `db/schema.js`. The first three are in `quizSessions`:

1. **`subjectId` and `topicId` added.** The diagram records only `examId`, but
   the app's flow is exam → subject → unit → topic and the result screen breaks
   accuracy down per topic. Without these, a finished attempt can't say what it
   was about.
2. **`questionCount` and `completedAt` added.** `questionCount` makes "skipped"
   computable and `completedAt` separates an abandoned attempt from a finished
   one — the user's stats would otherwise double-count on a resubmit.
3. **`quizType` carries six values, not four.** The diagram suggests PRACTICE,
   MOCK_TEST, TOPIC_TEST and REVISION; the app's own type picker also offers
   Daily Challenge and Previous Year Questions, so the enum includes
   `DAILY_CHALLENGE` and `PYQ`. `questions.pyqYear` came along with it.
4. **`answers[].orderIndex` added.** Since the pool is written up front and
   answering rewrites entries in place, the question's place in the paper has to
   be stored rather than implied by array position.

Smaller additions: `orderIndex` on `exams`, `subjects` and `topics` (the app
renders them in a fixed order), `isActive` on `questions` (retire a question
without deleting attempt history), `darkMode` on `preferences` (the app has
the toggle), `answers[].answeredAt` (null until the learner picks), and
`updatedAt` on the mutable documents, which the diagram's notes asked for.

Say the word and I'll fold these back into `er-diagram.html` so the picture and
the database agree.

## Verified

```bash
cd server && npm test
```

Three suites, 139 checks, all green. They start their own MongoDB
(`mongodb-memory-server`, a dev dependency) and drive the real Express app over
HTTP, so nothing needs to be installed or running first.

| Suite | Covers |
| --- | --- |
| `test/api.mjs` | 101 checks over the whole HTTP surface and the Question model, against a replica set |
| `test/scripts.mjs` | 31 checks over `reset-db.js`, `setup-db.js` and the CSV importer |
| `test/standalone.mjs` | 7 checks that the same flows work on a standalone `mongod` |

`api.mjs` covers registration and login (by email and by mobile), duplicate
rejection, content reads with live per-user counts, a practice quiz revealing its
answers, a mock test withholding them until submit, scoring (2 correct / 1 wrong /
1 skipped = 50%), review contents, idempotent resubmit, streak and stats roll-up,
preference validation, recent attempts, and the topic → subject → whole-bank pool
fallback.

Constraint behaviour is confirmed by deliberately breaking it:

| Attempt | Result |
| --- | --- |
| Second correct option on one question | rejected — validator, error 121 |
| Extra *incorrect* option on the same question | accepted, as intended |
| Question with fewer than two options | rejected — `minItems` |
| Duplicate topic name within a subject | rejected — `uq_topic_name`, error 11000 |
| Duplicate email or mobile | rejected — unique index, surfaced as HTTP 409 |
| `defaultQuestionCount` of 500 | rejected — the diagram's `CHECK`, now a validator |
| Same question twice in one attempt | rejected — the old `uq_session_question` |
| Answering with an option from another question | rejected — HTTP 400 |
| Answering an already-submitted attempt | rejected — HTTP 409 |

Tamil round-trips intact at every layer, including through the CSV importer.

The one thing no longer enforced by the database is referential integrity —
see "What the database no longer enforces" above.
