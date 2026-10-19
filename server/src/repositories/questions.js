import { Question, Topic } from '../models/index.js';
import { col } from '../db.js';

// Every read here is `.lean()`: the API only ever serialises questions, so the
// hydration, change tracking and getters of a full Mongoose document would be
// paid for and never used. Writes go through the model so its validation runs.

/**
 * Shapes a question the way the prototype's QUESTIONS entries looked, so the
 * quiz and review screens need no change beyond where the data comes from.
 *
 * With `withAnswers = false` the correct flag, explanation and memory tip are
 * left out entirely — a mock test must not ship its own answer key to the
 * browser. They come back from POST /answers and from the submit payload.
 */
function shapeQuestion(q, topic, withAnswers) {
  const options = [...(q.options ?? [])].sort(
    (a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0) || a.id - b.id
  );

  const shaped = {
    id: q._id,
    topicId: q.topicId,
    topicEn: topic?.nameEn ?? null,
    topicTa: topic?.nameTa ?? null,
    difficulty: q.difficultyLevel,
    en: q.textEn,
    ta: q.textTa,
    ref: q.samacheerRef,
    opts: options.map((o) => {
      const opt = { id: o.id, en: o.textEn, ta: o.textTa };
      if (withAnswers && o.isCorrect) opt.ok = true;
      return opt;
    })
  };
  if (withAnswers) {
    shaped.expEn = q.explanationEn;
    shaped.expTa = q.explanationTa;
    shaped.tipEn = q.memoryTipEn;
    shaped.tipTa = q.memoryTipTa;
  }
  return shaped;
}

/** Only the fields shapeQuestion() reads; the answer key stays out when it must. */
const PUBLIC_FIELDS = 'topicId difficultyLevel textEn textTa samacheerRef options.id options.textEn options.textTa options.orderIndex';
const ANSWER_FIELDS = `${PUBLIC_FIELDS} options.isCorrect explanationEn explanationTa memoryTipEn memoryTipTa`;

/**
 * The question's own document no longer carries the topic's name, so the two
 * are read separately and joined here. Topics are few and the set is bounded
 * by the pool size, which keeps this to one extra indexed find.
 */
async function topicsFor(questions) {
  const ids = [...new Set(questions.map((q) => q.topicId))];
  if (!ids.length) return new Map();
  const topics = await Topic.find({ _id: { $in: ids } }).select('nameEn nameTa').lean();
  return new Map(topics.map((t) => [t._id, t]));
}

/** Loads the given question ids, in the order supplied. */
export async function loadQuestions(ids, { withAnswers = true } = {}) {
  if (!ids.length) return [];

  // The projection is the second line of defence for a mock test: with
  // withAnswers false the correct flags never leave the database at all.
  const questions = await Question.find({ _id: { $in: ids.map(Number) } })
    .select(withAnswers ? ANSWER_FIELDS : PUBLIC_FIELDS)
    .lean();
  const topics = await topicsFor(questions);

  const byId = new Map(
    questions.map((q) => [q._id, shapeQuestion(q, topics.get(q.topicId), withAnswers)])
  );
  return ids.map((id) => byId.get(Number(id))).filter(Boolean);
}

/**
 * Picks the question ids for a new attempt, narrowing by topic, then subject,
 * then the whole bank — the prototype's poolFor() fell back the same way when
 * a topic had nothing in it.
 *
 * $sample replaces ORDER BY RAND(). Past the 5% / 100-document threshold it
 * runs as a storage-engine random cursor rather than a full sort, so unlike
 * the SQL it stays usable as the bank grows.
 */
export async function pickPool({ topicId, subjectId, quizType, limit = 10, userId = null }) {
  const take = Math.min(Math.max(Number(limit) || 10, 1), 100);
  const base = { isActive: true };
  if (quizType === 'PYQ') base.pyqYear = { $ne: null };

  // Revision is the learner's own mistakes, so the pool is a lookup rather
  // than a sample. Returns [] when they have nothing wrong yet, and the
  // caller turns that into a message rather than a random paper — silently
  // handing back fresh questions would make "revision" a lie.
  if (quizType === 'REVISION') {
    return revisionPool({ userId, topicId, subjectId, take });
  }

  // The daily challenge is the same paper all day and a different one
  // tomorrow, so it cannot use $sample. Ordering by a value derived from the
  // question id and today's date is stable within the day, and spans the
  // whole bank rather than one topic.
  if (quizType === 'DAILY_CHALLENGE') {
    return dailyPool({ base, take });
  }

  const attempts = [];
  if (topicId) attempts.push({ topicId: Number(topicId) });
  if (subjectId) attempts.push({ topicId: { $in: await topicIdsForSubject(subjectId) } });
  attempts.push({});

  for (const narrowing of attempts) {
    const rows = await Question.aggregate([
      { $match: { ...base, ...narrowing } },
      { $sample: { size: take } },
      { $project: { _id: 1 } }
    ]);
    if (rows.length) return rows.map((r) => r._id);
  }
  return [];
}

/**
 * The questions this learner answered wrongly or skipped, most recent first.
 * A skipped question counts: the pool is written up front, so a skip is a
 * stored answer with selectedOptionId null and isCorrect false.
 */
async function revisionPool({ userId, topicId, subjectId, take }) {
  if (!userId) return [];

  const rows = await col('quizSessions')
    .aggregate([
      { $match: { userId, completedAt: { $ne: null } } },
      { $unwind: '$answers' },
      // Judge each question by its LATEST encounter. Filtering on wrong answers
      // first meant one old mistake kept a question in revision for good, even
      // after the learner later answered it correctly.
      { $sort: { completedAt: -1 } },
      {
        $group: {
          _id: '$answers.questionId',
          last: { $first: '$completedAt' },
          lastCorrect: { $first: '$answers.isCorrect' }
        }
      },
      { $match: { lastCorrect: { $ne: true } } },
      { $sort: { last: -1 } }
    ])
    .toArray();
  if (!rows.length) return [];

  const wrongIds = rows.map((r) => r._id);
  const filter = { _id: { $in: wrongIds }, isActive: true };
  if (topicId) filter.topicId = Number(topicId);
  else if (subjectId) filter.topicId = { $in: await topicIdsForSubject(subjectId) };

  const usable = await Question.find(filter).select('_id').lean();
  const allowed = new Set(usable.map((q) => q._id));
  // wrongIds carries the recency order; keep it.
  return wrongIds.filter((id) => allowed.has(id)).slice(0, take);
}

/** Today's fixed set. Same for the whole calendar day, different tomorrow. */
async function dailyPool({ base, take }) {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const seed = Number(`${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`);

  const rows = await Question.aggregate([
    { $match: base },
    // A cheap stable shuffle: multiply by a prime, offset by the date, wrap.
    { $addFields: { _k: { $mod: [{ $add: [{ $multiply: ['$_id', 7919] }, seed] }, 10007] } } },
    { $sort: { _k: 1, _id: 1 } },
    { $limit: take },
    { $project: { _id: 1 } }
  ]);
  return rows.map((r) => r._id);
}

/** How many questions this learner has to revise, for the home screen card. */
export async function revisionCount(userId) {
  const ids = await revisionPool({ userId, take: 1000 });
  return ids.length;
}

/** The topic ids under one subject — the old "JOIN topics t ON t.id = q.topic_id". */
export async function topicIdsForSubject(subjectId) {
  const topics = await Topic.find({ subjectId: String(subjectId) }).select('_id').lean();
  return topics.map((t) => t._id);
}

/** The correct option id and teaching copy for one question. */
export async function answerKey(questionId) {
  const q = await Question.findById(Number(questionId))
    .select('explanationEn explanationTa memoryTipEn memoryTipTa samacheerRef options.id options.isCorrect')
    .lean();
  if (!q) return null;

  return {
    correctOptionId: q.options?.find((o) => o.isCorrect)?.id ?? null,
    expEn: q.explanationEn,
    expTa: q.explanationTa,
    tipEn: q.memoryTipEn,
    tipTa: q.memoryTipTa,
    ref: q.samacheerRef
  };
}

/** True when `optionId` is one of the options on `questionId`. */
export async function optionBelongsTo(questionId, optionId) {
  const hit = await Question.exists({ _id: Number(questionId), 'options.id': Number(optionId) });
  return Boolean(hit);
}

// --- writes ----------------------------------------------------------------

/**
 * The id of the question with this exact English text under this topic, or
 * null. Same text under the same topic is treated as the same question, which
 * is what lets a CSV import be re-run safely.
 */
export async function findDuplicate(topicId, textEn, { session = null } = {}) {
  const query = Question.exists({ topicId: Number(topicId), textEn });
  const hit = await (session ? query.session(session) : query);
  return hit?._id ?? null;
}

/**
 * Inserts one question. The document's shape is exactly what the collection
 * validator expects; Mongoose validation runs first, so a malformed question
 * fails with a ValidationError naming the path rather than a bare error 121.
 *
 * The caller allocates `_id` and the option ids from nextId() — those
 * sequences deliberately stay outside the caller's transaction.
 */
export async function createQuestion(doc, { session = null } = {}) {
  const [created] = await Question.create([doc], session ? { session } : {});
  return created._id;
}
