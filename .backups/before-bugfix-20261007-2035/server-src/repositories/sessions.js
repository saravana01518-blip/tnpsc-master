import { randomUUID } from 'node:crypto';
import { col, withTransaction } from '../db.js';
import { loadQuestions, pickPool, answerKey, optionBelongsTo } from './questions.js';
import { applyQuizResult, getPreferences } from './users.js';

export const QUIZ_TYPES = [
  'DAILY_CHALLENGE', 'PRACTICE', 'MOCK_TEST', 'TOPIC_TEST', 'REVISION', 'PYQ'
];

/** A mock test holds its answers back until the paper is submitted. */
const holdsAnswers = (quizType) => quizType === 'MOCK_TEST';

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
    throw Object.assign(new Error(`Unknown quiz type: ${quizType}`), { status: 400 });
  }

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
    throw Object.assign(new Error(message), { status: 404 });
  }

  const daily = quizType === 'DAILY_CHALLENGE';
  const sessionId = randomUUID();
  await col('quizSessions').insertOne({
    _id: sessionId,
    userId,
    examId,
    subjectId: daily ? null : (subjectId ?? null),
    topicId: daily || topicId == null ? null : Number(topicId),
    quizType,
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

  const reveal = !holdsAnswers(quizType) && prefs.revealAfterAnswer;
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

/** Records one answer and hands back the feedback the reveal panel shows. */
export async function recordAnswer({ sessionId, userId, questionId, selectedOptionId }) {
  const session = await ownedSession(sessionId, userId);
  if (!session) throw Object.assign(new Error('Quiz not found.'), { status: 404 });
  if (session.completedAt) {
    throw Object.assign(new Error('This quiz has already been submitted.'), { status: 409 });
  }

  const key = await answerKey(questionId);
  if (!key) throw Object.assign(new Error('Question not found.'), { status: 404 });

  if (selectedOptionId != null && !(await optionBelongsTo(questionId, selectedOptionId))) {
    throw Object.assign(new Error('That option is not on this question.'), { status: 400 });
  }

  const isCorrect = selectedOptionId != null && Number(selectedOptionId) === key.correctOptionId;

  // The (session_id, question_id) unique key is now array position: the
  // filtered positional operator updates the one entry for this question and
  // touches nothing else, so answering stays idempotent.
  await col('quizSessions').updateOne(
    { _id: sessionId, userId, completedAt: null },
    {
      $set: {
        'answers.$[entry].selectedOptionId': selectedOptionId == null ? null : Number(selectedOptionId),
        'answers.$[entry].isCorrect': isCorrect,
        'answers.$[entry].answeredAt': new Date()
      }
    },
    { arrayFilters: [{ 'entry.questionId': Number(questionId) }] }
  );

  // A mock test acknowledges the answer without giving anything away.
  if (holdsAnswers(session.quizType)) return { recorded: true };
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
    if (!byTopic.has(key)) byTopic.set(key, { en: r.topicEn, ta: r.topicTa, n: 0, ok: 0 });
    const bucket = byTopic.get(key);
    bucket.n += 1;
    if (r.isCorrect) bucket.ok += 1;
  }
  const topics = [...byTopic.values()].map((b) => ({
    en: b.en, ta: b.ta, asked: b.n, correct: b.ok, raw: b.ok / b.n,
    pct: `${Math.round((b.ok / b.n) * 100)}%`
  }));

  return {
    total,
    correct,
    wrong: answered - correct,
    skipped: total - answered,
    accuracyPct: total ? Math.round((correct / total) * 100) : 0,
    timeTakenSecs,
    topics,
    strong: topics.filter((t) => t.raw >= 0.5),
    weak: topics.filter((t) => t.raw < 0.5)
  };
}

/** Closes the attempt, folds it into the user's stats, returns the result payload. */
export async function submitSession({ sessionId, userId, timeTakenSecs = 0 }) {
  const session = await ownedSession(sessionId, userId);
  if (!session) throw Object.assign(new Error('Quiz not found.'), { status: 404 });
  if (session.completedAt) return getResult({ sessionId, userId });

  const rows = await answerRows(session);
  const summary = summarise(rows, timeTakenSecs);

  // The one place in the app that writes two documents in two collections and
  // needs them to land together. See withTransaction in db.js for what happens
  // on a standalone mongod, which has no transactions to offer.
  await withTransaction(async (txn) => {
    await col('quizSessions').updateOne(
      { _id: sessionId, completedAt: null },
      { $set: { completedAt: new Date(), timeTakenSecs } },
      { session: txn }
    );
    await applyQuizResult(txn, userId, {
      attempted: summary.total,
      correct: summary.correct
    });
  });

  return buildResult(session, rows, summary);
}

export async function getResult({ sessionId, userId }) {
  const session = await ownedSession(sessionId, userId);
  if (!session) throw Object.assign(new Error('Quiz not found.'), { status: 404 });
  const rows = await answerRows(session);
  return buildResult(session, rows, summarise(rows, session.timeTakenSecs));
}

/** Result + the full review list, answers included — the paper is closed now. */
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
      return { ...q, selectedOptionId: row?.selectedOptionId ?? null, isCorrect: !!row?.isCorrect };
    })
  };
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
