import { randomUUID } from 'node:crypto';
import { col } from '../db.js';
import { revisionCount } from './questions.js';
import { hashPassword } from '../auth.js';

// Preferences and stats were 1:1 tables keyed on user_id, which is exactly
// what a subdocument is. Embedding them means a user is one document: signup
// is a single insert rather than three rows in a transaction, and reading a
// profile is one find instead of three.

const PUBLIC_PROJECTION = {
  fullName: 1, email: 1, mobile: 1, targetExamId: 1, createdAt: 1, role: 1
};

const DEFAULT_PREFERENCES = {
  languageMode: 'EN',
  timerDefault: true,
  defaultQuestionCount: 10,
  revealAfterAnswer: true,
  darkMode: false
};

const DEFAULT_STATS = {
  streakDays: 0,
  quizzesDone: 0,
  totalQuestionsAttempted: 0,
  totalCorrect: 0,
  lastActiveDate: null
};

/** MongoDB has no CURRENT_DATE; the streak compares 'YYYY-MM-DD' in local time. */
function dayKey(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function today() {
  return dayKey(new Date());
}

function yesterday() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

/** The `id` the API hands out is the document's `_id`. */
const publicUser = (doc) =>
  doc && {
    id: doc._id,
    fullName: doc.fullName,
    email: doc.email,
    mobile: doc.mobile,
    targetExamId: doc.targetExamId ?? null,
    createdAt: doc.createdAt,
    // The app routes on this: an ADMIN lands on the admin panel instead of the
    // learner home. Absent on every pre-existing account, hence the default.
    role: doc.role ?? 'LEARNER'
  };

export async function createUser({ fullName, email, mobile, password, targetExamId }) {
  const id = randomUUID();
  const now = new Date();

  await col('users').insertOne({
    _id: id,
    fullName,
    email,
    mobile,
    passwordHash: await hashPassword(password),
    targetExamId: targetExamId ?? null,
    createdAt: now,
    updatedAt: now,
    // Written out rather than left absent, so the rest of the API can read
    // them without a "does it exist yet" branch.
    preferences: { ...DEFAULT_PREFERENCES },
    stats: { ...DEFAULT_STATS }
  });

  return findById(id);
}

export async function findById(id) {
  const doc = await col('users').findOne({ _id: id }, { projection: PUBLIC_PROJECTION });
  return publicUser(doc);
}

/** The login screen takes one field, which may hold either an email or a mobile. */
export async function findForLogin(identifier) {
  const doc = await col('users').findOne(
    { $or: [{ email: identifier }, { mobile: identifier }] },
    // status rides along so the login route can refuse a suspended account.
    // Without it the field is simply undefined and every suspension check
    // silently passes.
    { projection: { ...PUBLIC_PROJECTION, passwordHash: 1, status: 1, role: 1 } }
  );
  if (!doc) return null;
  return {
    ...publicUser(doc),
    passwordHash: doc.passwordHash,
    status: doc.status ?? 'ACTIVE',
    role: doc.role ?? 'LEARNER'
  };
}

/**
 * A mobile as it is stored: ten digits, no spaces, no +91 country code and no
 * leading trunk 0. Registration and login both go through this, so a number
 * typed as "+91 98765 43210", "098765 43210" or "98765 43210" all reach the
 * same account. Anything that is not then ten digits is returned as-is for the
 * caller's validation to reject.
 */
export function normalizeMobile(input) {
  let digits = String(input ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export function emailOrMobileTaken(email, mobile) {
  return col('users').findOne(
    { $or: [{ email }, { mobile }] },
    { projection: { _id: 1 } }
  );
}

export function setTargetExam(userId, examId) {
  return col('users').updateOne(
    { _id: userId },
    { $set: { targetExamId: examId, updatedAt: new Date() } }
  );
}

// --- preferences -----------------------------------------------------------

export async function getPreferences(userId) {
  const doc = await col('users').findOne({ _id: userId }, { projection: { preferences: 1 } });
  return { ...DEFAULT_PREFERENCES, ...(doc?.preferences ?? {}) };
}

const PREF_KEYS = [
  'languageMode',
  'timerDefault',
  'defaultQuestionCount',
  'revealAfterAnswer',
  'darkMode'
];

export async function updatePreferences(userId, patch) {
  const $set = {};
  for (const key of PREF_KEYS) {
    if (patch[key] !== undefined) $set[`preferences.${key}`] = patch[key];
  }
  if (Object.keys($set).length) {
    $set.updatedAt = new Date();
    await col('users').updateOne({ _id: userId }, { $set });
  }
  return getPreferences(userId);
}

// --- stats -----------------------------------------------------------------

export async function getStats(userId) {
  const doc = await col('users').findOne({ _id: userId }, { projection: { stats: 1 } });
  const stats = { ...DEFAULT_STATS, ...(doc?.stats ?? {}) };
  stats.accuracyPct = stats.totalQuestionsAttempted
    ? Math.round((stats.totalCorrect / stats.totalQuestionsAttempted) * 100)
    : 0;
  // What a REVISION paper would draw from, so the home screen can offer it
  // with a real number instead of a guess.
  stats.revisionCount = await revisionCount(userId);
  return stats;
}

/**
 * Folds a finished attempt into the user's stats. The streak advances once per
 * calendar day: same day leaves it alone, the next day adds one, a gap resets
 * it to one.
 *
 * The SQL did this in a CASE inside the UPDATE, which kept it atomic. Here the
 * branch is evaluated in JS from the value just read, so a second submit
 * landing between the read and the write could double-count the streak. The
 * $inc counters stay atomic either way, and `session` puts the whole thing in
 * the caller's transaction where the deployment has one.
 *
 * @param {import('mongodb').ClientSession|null} session
 */
export async function applyQuizResult(session, userId, { attempted, correct }) {
  const doc = await col('users').findOne(
    { _id: userId },
    { projection: { 'stats.streakDays': 1, 'stats.lastActiveDate': 1 }, session }
  );

  const last = doc?.stats?.lastActiveDate ?? null;
  const streak = doc?.stats?.streakDays ?? 0;
  const streakDays = last === today() ? streak : last === yesterday() ? streak + 1 : 1;

  await col('users').updateOne(
    { _id: userId },
    {
      $set: {
        'stats.streakDays': streakDays,
        'stats.lastActiveDate': today(),
        updatedAt: new Date()
      },
      $inc: {
        'stats.quizzesDone': 1,
        'stats.totalQuestionsAttempted': attempted,
        'stats.totalCorrect': correct
      }
    },
    { session }
  );
}

/**
 * Rebuilds the user's stats from the attempts they still have. Used after an
 * attempt is deleted: subtracting it would trust whatever was added at the
 * time, and the streak cannot be subtracted at all, so the totals and the
 * streak are counted again from the closed attempts that remain.
 *
 * @param {import('mongodb').ClientSession|null} session
 */
export async function recomputeStats(session, userId) {
  const closed = await col('quizSessions')
    .find(
      { userId, completedAt: { $ne: null } },
      { projection: { completedAt: 1, 'answers.selectedOptionId': 1, 'answers.isCorrect': 1 }, session }
    )
    .toArray();

  let attempted = 0;
  let correct = 0;
  const days = new Set();
  for (const s of closed) {
    for (const a of s.answers ?? []) {
      // Same rule as submit: a skipped question is not an attempt.
      if (a.selectedOptionId != null) attempted += 1;
      if (a.isCorrect) correct += 1;
    }
    days.add(dayKey(new Date(s.completedAt)));
  }

  // The run of consecutive days ending on the last day with an attempt.
  const sorted = [...days].sort().reverse();
  let streakDays = sorted.length ? 1 : 0;
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = new Date(`${sorted[i - 1]}T00:00:00`);
    prev.setDate(prev.getDate() - 1);
    if (dayKey(prev) !== sorted[i]) break;
    streakDays += 1;
  }

  await col('users').updateOne(
    { _id: userId },
    {
      $set: {
        'stats.quizzesDone': closed.length,
        'stats.totalQuestionsAttempted': attempted,
        'stats.totalCorrect': correct,
        'stats.streakDays': streakDays,
        'stats.lastActiveDate': sorted[0] ?? null,
        updatedAt: new Date()
      }
    },
    { session }
  );
}
