import { randomUUID } from 'node:crypto';
import { col, withTransaction } from '../db.js';
import { loadQuestions, pickPool, answerKey, optionBelongsTo } from './questions.js';
import { applyQuizResult, getPreferences, recomputeStats } from './users.js';

export const QUIZ_TYPES = [
  'DAILY_CHALLENGE', 'PRACTICE', 'MOCK_TEST', 'TOPIC_TEST', 'REVISION', 'PYQ'
];

/** A mock test holds its answers back until the paper is submitted. */
const holdsAnswers = (quizType) => quizType === 'MOCK_TEST';

/** Longest time a paper can record, so a bad clock cannot store nonsense. */
const MAX_TIME_SECS = 24 * 60 * 60;

const fail = (status, message) => Object.assign(new Error(message), { status });

/**
 * Whether answers are revealed in this attempt. Stored on the session at start
 * so the answer endpoint follows the same rule the paper was opened with;
 * attempts from before it was stored fall back to the quiz type.
 */
const revealsAnswers = (session) => session.reveal ?? !holdsAnswers(session.quizType);

/**
 * Refuses ids that do not exist. Without this an unknown subject or topic fell
 * through pickPool's narrowing to the whole bank and quietly returned random
 * questions from other subjects, and an unknown exam was stored as-is.
 */
async function checkSelection({ examId, subjectId, topicId }) {
  if (!(await col('exams').findOne({ _id: String(examId) }, { projection: { _id: 1 } }))) {
    throw fail(400, 'Choose a valid exam.');
  }
  if (subjectId != null && !(await col('subjects').findOne({ _id: String(subjectId) }, { projection: { _id: 1 } }))) {
    throw fail(404, 'No such subject.');
  }
  if (topicId != null) {
    const topic = await col('topics').findOne({ _id: Number(topicId) }, { projection: { subjectId: 1 } });
    if (!topic) throw fail(404, 'No such topic.');
    if (subjectId != null && topic.subjectId !== String(subjectId)) {
      throw fail(400, 'That topic is not in this subject.');
    }
  }
}

/**
 * Opens an attempt.
 *
 * The whole pool is written up front, one answers[] entry per question with
 * selectedOptionId null. That keeps the pool durable across a reload, makes
 * "skipped" a real state rather than an absence, and leaves answering as a
 * positional $set into the array.
 *
 * The relational version needed a transaction here: the session row and every
 * quiz_answers row had to land together. Embedded, they are one document, so
 * a single insertOne is atomic on any deployment.
 */
export async function startSession({
  userId, examId, subjectId = null, topicId = null,
  quizType = 'PRACTICE', questionCount
}) {
  if (!QUIZ_TYPES.includes(quizType)) {
    throw fail(400, `Unknown quiz type: ${quizType}`);
  }
  await checkSelection({ examId, subjectId, topicId });

  const prefs = await getPreferences(userId);
  const limit = questionCount || prefs.defaultQuestionCount || 10;
  const pool = await pickPool({ topicId, subjectId, quizType, limit, userId });
  if (!pool.length) {
    // Revision failing is a different thing from an empty bank: it means the
    // learner has nothing wrong to revisit, which is good news, not an error
    // about missing content.
    const message =
      quizType === 'REVISION'
        ? 'Nothing to revise yet — finish a quiz first, and any question you miss will appear here.'
        : 'No questions available for that selection.';
    throw fail(404, message);
  }

  const daily = quizType === 'DAILY_CHALLENGE';
  const reveal = !holdsAnswers(quizType) && prefs.revealAfterAnswer;
  const sessionId = randomUUID();
  await col('quizSessions').insertOne({
    _id: sessionId,
    userId,
    examId: String(examId),
    subjectId: daily ? null : (subjectId ?? null),
    topicId: daily || topicId == null ? null : Number(topicId),
    quizType,
    reveal,
    questionCount: pool.length,
    timeTakenSecs: 0,
    completedAt: null,
    createdAt: new Date(),
    answers: pool.map((questionId, index) => ({
      questionId,
      selectedOptionId: null,
      isCorrect: false,
      orderIndex: index,
      answeredAt: null
    }))
  });

  return {
    sessionId,
    quizType,
    reveal,
    timerOn: quizType === 'MOCK_TEST' ? true : prefs.timerDefault,
    questions: await loadQuestions(pool, { withAnswers: reveal })
  };
}

/** The attempt document, only if it belongs to this user. Answers included. */
function ownedSession(sessionId, userId) {
  return col('quizSessions').findOne({ _id: sessionId, userId });
}

/**
 * Records one answer and hands back the feedback the reveal panel shows.
 *
 * Three rules keep the answer key where it belongs:
 *  - the question must be part of this attempt. Without that check a practice
 *    session answered for ANY question id, and so read out the correct option
 *    of every question -- including those in a mock test running alongside;
 *  - the key comes back only when this attempt reveals answers (not in a mock
 *    test, and not when the learner turned "reveal answer" off);
 *  - once an answer has been revealed it is final. Changing it afterwards
 *    would let the score be corrected after seeing the key. Sending the same
 *    option again is accepted, so a retried request is harmless.
 *
 * The correct option is stored beside the answer, so the result keeps saying
 * what was right at the time even if an admin later edits the question.
 */
export async function recordAnswer({ sessionId, userId, questionId, selectedOptionId }) {
  const session = await ownedSession(sessionId, userId);
  if (!session) throw fail(404, 'Quiz not found.');
  if (session.completedAt) throw fail(409, 'This quiz has already been submitted.');

  const qid = Number(questionId);
  const entry = (session.answers ?? []).find((a) => a.questionId === qid);
  if (!entry) throw fail(400, 'That question is not part of this quiz.');

  const key = await answerKey(qid);
  if (!key) throw fail(404, 'Question not found.');

  if (selectedOptionId != null && !(await optionBelongsTo(qid, selectedOptionId))) {
    throw fail(400, 'That option is not on this question.');
  }

  const reveal = revealsAnswers(session);
  const picked = selectedOptionId == null ? null : Number(selectedOptionId);
  if (reveal && entry.selectedOptionId != null && entry.selectedOptionId !== picked) {
    throw fail(409, 'This question has already been answered.');
  }

  const isCorrect = picked != null && picked === key.correctOptionId;

  // The (session_id, question_id) unique key is now array position: the
  // filtered positional operator updates the one entry for this question and
  // touches nothing else, so answering stays idempotent. completedAt: null in
  // the filter means an answer that arrives after submit changes nothing.
  const result = await col('quizSessions').updateOne(
    { _id: sessionId, userId, completedAt: null },
    {
      $set: {
        'answers.$[entry].selectedOptionId': picked,
        'answers.$[entry].isCorrect': isCorrect,
        'answers.$[entry].correctOptionId': key.correctOptionId,
        'answers.$[entry].answeredAt': new Date()
      }
    },
    { arrayFilters: [{ 'entry.questionId': qid }] }
  );
  if (result.matchedCount === 0) throw fail(409, 'This quiz has already been submitted.');

  if (!reveal) return { recorded: true };
  return { recorded: true, isCorrect, ...key };
}

/**
 * The attempt's answers in paper order, each carrying the topic of its
 * question — what the old three-way JOIN produced.
 */
async function answerRows(session) {
  const answers = [...(session.answers ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
  if (!answers.length) return [];

  const questions = await col('questions')
    .find({ _id: { $in: answers.map((a) => a.questionId) } }, { projection: { topicId: 1 } })
    .toArray();
  const topicOfQuestion = new Map(questions.map((q) => [q._id, q.topicId]));

  const topics = await col('topics')
    .find({ _id: { $in: [...new Set(topicOfQuestion.values())] } })
    .toArray();
  const topicById = new Map(topics.map((t) => [t._id, t]));

  return answers.map((a) => {
    const topic = topicById.get(topicOfQuestion.get(a.questionId));
    return {
      questionId: a.questionId,
      selectedOptionId: a.selectedOptionId ?? null,
      isCorrect: Boolean(a.isCorrect),
      correctOptionId: a.correctOptionId,
      topicEn: topic?.nameEn ?? null,
      topicTa: topic?.nameTa ?? null
    };
  });
}

function summarise(rows, timeTakenSecs) {
  const correct = rows.filter((r) => r.isCorrect).length;
  const answered = rows.filter((r) => r.selectedOptionId != null).length;
  const total = rows.length;

  const byTopic = new Map();
  for (const r of rows) {
    const key = r.topicEn;
    if (!byTopic.has(key)) byTopic.set(key, { en: r.topicEn, ta: r.topicTa, n: 0, ok: 0, answered: 0 });
    const bucket = byTopic.get(key);
    bucket.n += 1;
    if (r.selectedOptionId != null) bucket.answered += 1;
    if (r.isCorrect) bucket.ok += 1;
  }
  const buckets = [...byTopic.values()];
  const shape = (b) => ({
    en: b.en, ta: b.ta, asked: b.n, correct: b.ok, raw: b.ok / b.n,
    pct: `${Math.round((b.ok / b.n) * 100)}%`
  });
  // Strong / weak is judged on what was answered: a skipped question says
  // nothing about a topic, so a topic with no answers is neither.
  const judged = buckets.filter((b) => b.answered > 0);
  const strong = judged.filter((b) => b.ok / b.answered >= 0.5).map(shape);
  const weak = judged.filter((b) => b.ok / b.answered < 0.5).map(shape);
  const topics = buckets.map(shape);

  return {
    total,
    correct,
    answered,
    wrong: answered - correct,
    skipped: total - answered,
    accuracyPct: total ? Math.round((correct / total) * 100) : 0,
    timeTakenSecs,
    topics,
    strong,
    weak
  };
}

/**
 * Closes the attempt, folds it into the user's stats, returns the result payload.
 *
 * Closing is claimed with one conditional update (completedAt: null), and only
 * the request that wins it touches the stats. Before, two submits arriving
 * together -- a double tap, or a retry after a slow response -- both passed the
 * "already submitted?" read and each added the quiz to the learner's totals.
 * The summary is computed from the document as it stands after the claim, so
 * an answer recorded a moment before submit is counted.
 */
export async function submitSession({ sessionId, userId, timeTakenSecs = 0 }) {
  const session = await ownedSession(sessionId, userId);
  if (!session) throw fail(404, 'Quiz not found.');
  if (session.completedAt) return getResult({ sessionId, userId });

  const secs = Math.min(Math.max(Math.round(Number(timeTakenSecs) || 0), 0), MAX_TIME_SECS);

  // Freeze the key for questions never answered, so the review of this
  // attempt does not change if the question is edited later.
  const keyAt = {};
  for (const [index, a] of (session.answers ?? []).entries()) {
    if (a.correctOptionId === undefined) {
      keyAt[`answers.${index}.correctOptionId`] = (await answerKey(a.questionId))?.correctOptionId ?? null;
    }
  }

  // The one place in the app that writes two documents in two collections and
  // needs them to land together. See withTransaction in db.js for what happens
  // on a standalone mongod, which has no transactions to offer.
  await withTransaction(async (txn) => {
    const claimed = await col('quizSessions').updateOne(
      { _id: sessionId, userId, completedAt: null },
      { $set: { completedAt: new Date(), timeTakenSecs: secs, ...keyAt } },
      { session: txn }
    );
    if (claimed.modifiedCount !== 1) return; // another submit got there first
    const closed = await col('quizSessions').findOne({ _id: sessionId }, { session: txn });
    const summary = summarise(await answerRows(closed), secs);
    // "Attempted" means answered: a skipped question is not an attempt, and
    // counting it pulled the learner's accuracy down for questions never tried.
    await applyQuizResult(txn, userId, {
      attempted: summary.answered,
      correct: summary.correct
    });
  });

  return getResult({ sessionId, userId });
}

/**
 * The result of a submitted attempt. An attempt still in progress has no
 * result: answering one before submit returned every correct option and
 * explanation, which handed out a running mock test's answer key.
 */
export async function getResult({ sessionId, userId }) {
  const session = await ownedSession(sessionId, userId);
  if (!session) throw fail(404, 'Quiz not found.');
  if (!session.completedAt) throw fail(409, 'Submit the quiz to see the result.');
  const rows = await answerRows(session);
  return buildResult(session, rows, summarise(rows, session.timeTakenSecs));
}

/**
 * Result + the full review list, answers included — the paper is closed now.
 * Where the attempt recorded which option was correct at the time, that is
 * what the review marks, so a later edit to the question cannot make a past
 * answer look wrong while it still counts as right.
 */
async function buildResult(session, rows, summary) {
  const questions = await loadQuestions(rows.map((r) => r.questionId), { withAnswers: true });
  const selectionByQuestion = new Map(rows.map((r) => [r.questionId, r]));
  return {
    sessionId: session._id,
    examId: session.examId,
    subjectId: session.subjectId,
    topicId: session.topicId,
    quizType: session.quizType,
    ...summary,
    review: questions.map((q) => {
      const row = selectionByQuestion.get(q.id);
      const snapshot = row?.correctOptionId;
      const opts =
        snapshot === undefined || snapshot === null
          ? q.opts
          : q.opts.map(({ ok: _ok, ...o }) => (o.id === snapshot ? { ...o, ok: true } : o));
      return { ...q, opts, selectedOptionId: row?.selectedOptionId ?? null, isCorrect: !!row?.isCorrect };
    })
  };
}

/**
 * Deletes one of the learner's own attempts and takes it out of their stats.
 * Revision and subject accuracy are read from the remaining sessions, so they
 * follow without further work. The second write that needs a transaction,
 * after submit: the attempt and the totals it fed must go together.
 */
export async function deleteSession({ sessionId, userId }) {
  const session = await ownedSession(sessionId, userId);
  if (!session) throw fail(404, 'Quiz not found.');

  await withTransaction(async (txn) => {
    const removed = await col('quizSessions').deleteOne({ _id: sessionId, userId }, { session: txn });
    if (removed.deletedCount !== 1) return; // another delete got there first
    await recomputeStats(txn, userId);
  });
  return { deleted: true };
}

/** Feeds the "Recent attempts" list on the home screen. */
export async function recentAttempts(userId, limit = 5) {
  const take = Math.min(Math.max(Number(limit) || 5, 1), 50);

  const rows = await col('quizSessions')
    .aggregate([
      { $match: { userId, completedAt: { $ne: null } } },
      { $sort: { createdAt: -1 } },
      { $limit: take },
      { $lookup: { from: 'exams', localField: 'examId', foreignField: '_id', as: 'exam' } },
      { $lookup: { from: 'subjects', localField: 'subjectId', foreignField: '_id', as: 'subject' } },
      { $lookup: { from: 'topics', localField: 'topicId', foreignField: '_id', as: 'topic' } },
      {
        $project: {
          _id: 0,
          sessionId: '$_id',
          quizType: 1,
          total: '$questionCount',
          timeTakenSecs: 1,
          createdAt: 1,
          examEn: { $first: '$exam.nameEn' },
          examTa: { $first: '$exam.nameTa' },
          subjectEn: { $first: '$subject.nameEn' },
          subjectTa: { $first: '$subject.nameTa' },
          topicEn: { $first: '$topic.nameEn' },
          topicTa: { $first: '$topic.nameTa' },
          correct: {
            $size: {
              $filter: {
                input: { $ifNull: ['$answers', []] },
                cond: { $eq: ['$$this.isCorrect', true] }
              }
            }
          }
        }
      }
    ])
    .toArray();

  return rows.map((r) => ({
    ...r,
    examEn: r.examEn ?? null,
    examTa: r.examTa ?? null,
    subjectEn: r.subjectEn ?? null,
    subjectTa: r.subjectTa ?? null,
    topicEn: r.topicEn ?? null,
    topicTa: r.topicTa ?? null,
    correct: Number(r.correct || 0),
    pct: r.total ? Math.round((Number(r.correct || 0) / r.total) * 100) : 0
  }));
}
