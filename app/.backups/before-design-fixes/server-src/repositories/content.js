import { col } from '../db.js';

// Everything here returns the exact shapes the prototype's EXAMS / SUBJECTS /
// TOPICS constants had, so the screens render unchanged once they read from
// the API instead of the literals.

const num = (v) => (v === null || v === undefined ? 0 : Number(v));
const pctOf = (correct, asked) => (asked ? Math.round((100 * correct) / asked) : 0);

/**
 * Correct-vs-asked over a user's answers, as the accuracy figures need it.
 *
 * The old SQL counted every quiz_answers row, answered or not, because the
 * pool is written up front — so a skipped question counts against accuracy.
 * The embedded answers array is counted the same way.
 */
const TALLY = {
  asked: { $sum: { $size: { $ifNull: ['$answers', []] } } },
  correct: {
    $sum: {
      $size: {
        $filter: {
          input: { $ifNull: ['$answers', []] },
          cond: { $eq: ['$$this.isCorrect', true] }
        }
      }
    }
  }
};

/**
 * @param {string|null} userId  progress figures are per user; null = guest (zeros)
 */
export async function listExams(userId = null) {
  const exams = await col('exams').find().sort({ orderIndex: 1 }).toArray();

  const progress = new Map();
  if (userId) {
    const rows = await col('quizSessions')
      .aggregate([
        { $match: { userId, completedAt: { $ne: null } } },
        { $group: { _id: '$examId', quizzes: { $sum: 1 }, ...TALLY } }
      ])
      .toArray();
    for (const r of rows) progress.set(r._id, r);
  }

  return exams.map((e) => {
    const p = progress.get(e._id);
    return {
      id: e._id,
      num: e.num,
      en: e.nameEn,
      ta: e.nameTa,
      quizzes: num(p?.quizzes),
      pct: p ? pctOf(p.correct, p.asked) : 0
    };
  });
}

export async function listSubjectsForExam(examId, userId = null) {
  const exam = await col('exams').findOne({ _id: examId }, { projection: { subjectIds: 1 } });
  if (!exam) return [];

  const subjects = await col('subjects')
    .find({ _id: { $in: exam.subjectIds ?? [] } })
    .sort({ orderIndex: 1 })
    .toArray();

  // topicId -> subjectId, the hop the old query made with JOIN topics.
  const topics = await col('topics').find({}, { projection: { subjectId: 1 } }).toArray();
  const subjectOfTopic = new Map(topics.map((t) => [t._id, t.subjectId]));

  const bank = await bankSizeBySubject(subjectOfTopic);
  const accuracy = userId ? await accuracyBySubject(userId, subjectOfTopic) : new Map();

  return subjects.map((s) => {
    const acc = accuracy.get(s._id);
    return {
      id: s._id,
      en: s.nameEn,
      ta: s.nameTa,
      path: s.iconPath,
      q: num(bank.get(s._id)?.q),
      pyq: num(bank.get(s._id)?.pyq),
      pct: acc ? pctOf(acc.correct, acc.asked) : 0
    };
  });
}

/**
 * Active questions per subject, and how many of them are previous-year.
 *
 * The PYQ count matters because pickPool() widens its search when a narrowing
 * finds nothing — ask for PYQ under a subject with none and you get another
 * subject's papers. The app uses this to keep PYQ off where it is empty.
 */
async function bankSizeBySubject(subjectOfTopic) {
  const rows = await col('questions')
    .aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: '$topicId',
          q: { $sum: 1 },
          pyq: { $sum: { $cond: [{ $ne: ['$pyqYear', null] }, 1, 0] } }
        }
      }
    ])
    .toArray();

  const bySubject = new Map();
  for (const r of rows) {
    const subjectId = subjectOfTopic.get(r._id);
    if (!subjectId) continue;
    const bucket = bySubject.get(subjectId) ?? { q: 0, pyq: 0 };
    bucket.q += r.q;
    bucket.pyq += r.pyq;
    bySubject.set(subjectId, bucket);
  }
  return bySubject;
}

/**
 * A user's asked/correct split per subject.
 *
 * Every answer has to be resolved to the topic of the question it belongs to,
 * which the relational version did with three JOINs. Here the answers are
 * unwound and looked up against questions (an _id lookup, so indexed), then
 * folded into subjects in JS off the small topics map.
 */
async function accuracyBySubject(userId, subjectOfTopic) {
  const rows = await col('quizSessions')
    .aggregate([
      { $match: { userId } },
      { $unwind: '$answers' },
      {
        $lookup: {
          from: 'questions',
          localField: 'answers.questionId',
          foreignField: '_id',
          as: 'question'
        }
      },
      { $unwind: '$question' },
      {
        $group: {
          _id: '$question.topicId',
          asked: { $sum: 1 },
          correct: { $sum: { $cond: [{ $eq: ['$answers.isCorrect', true] }, 1, 0] } }
        }
      }
    ])
    .toArray();

  const bySubject = new Map();
  for (const r of rows) {
    const subjectId = subjectOfTopic.get(r._id);
    if (!subjectId) continue;
    const bucket = bySubject.get(subjectId) ?? { asked: 0, correct: 0 };
    bucket.asked += r.asked;
    bucket.correct += r.correct;
    bySubject.set(subjectId, bucket);
  }
  return bySubject;
}

export async function listTopicsForSubject(subjectId) {
  const topics = await col('topics').find({ subjectId }).sort({ orderIndex: 1 }).toArray();
  if (!topics.length) return [];

  const counts = await col('questions')
    .aggregate([
      { $match: { isActive: true, topicId: { $in: topics.map((t) => t._id) } } },
      {
        $group: {
          _id: '$topicId',
          q: { $sum: 1 },
          pyq: { $sum: { $cond: [{ $ne: ['$pyqYear', null] }, 1, 0] } }
        }
      }
    ])
    .toArray();
  const byTopic = new Map(counts.map((c) => [c._id, c]));

  return topics.map((t) => ({
    id: t._id,
    en: t.nameEn,
    ta: t.nameTa,
    q: num(byTopic.get(t._id)?.q),
    pyq: num(byTopic.get(t._id)?.pyq)
  }));
}

/**
 * The app groups topics into "units" of three on the unit-picker screen.
 * Same grouping, done once here so the client stays a renderer.
 */
export async function listUnitsForSubject(subjectId, unitSize = 3) {
  const topics = await listTopicsForSubject(subjectId);
  const units = [];
  for (let i = 0; i < topics.length; i += unitSize) {
    units.push({
      index: units.length,
      en: `Unit ${units.length + 1}`,
      ta: `அலகு ${units.length + 1}`,
      topics: topics.slice(i, i + unitSize)
    });
  }
  return units;
}
