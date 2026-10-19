import { col, nextId } from '../db.js';
import { Question, Topic } from '../models/index.js';

/**
 * Reads behind the admin panel.
 *
 * Everything here is derived from the collections the learner app already
 * writes — there is no separate admin store. Two consequences worth knowing:
 * counts are computed per request rather than cached, and a question's
 * "attempts" figure comes from unwinding quizSessions.answers, which is the
 * one genuinely expensive query in this file.
 */

/**
 * The four dashboard tiles.
 *
 * "Aspirants" are learners: admin accounts are not counted. "Attempts today"
 * are papers finished today -- a quiz opened and abandoned is not an attempt,
 * and counting those inflated the tile several times over.
 */
export async function metrics() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [questions, users, attemptsToday, flagged, noExplanation] = await Promise.all([
    col('questions').countDocuments({ isActive: true }),
    col('users').countDocuments({ status: { $ne: 'SUSPENDED' }, role: { $ne: 'ADMIN' } }),
    col('quizSessions').countDocuments({ completedAt: { $gte: startOfDay } }),
    col('questions').countDocuments({ flagCount: { $gt: 0 } }),
    // Live questions a learner would see with no explanation after answering.
    col('questions').countDocuments({ isActive: true, explanationEn: { $in: [null, ''] } })
  ]);

  return { questions, users, attemptsToday, flagged, noExplanation };
}

/**
 * One page of the question bank, with the topic and subject joined on.
 *
 * `search` matches the English text, the Tamil text or a numeric id, so the
 * admin's single search box behaves the way the design implies.
 */
export async function listQuestions({ search = '', subjectId = '', page = 0, pageSize = 20 } = {}) {
  const match = {};

  if (subjectId) {
    const topics = await Topic.find({ subjectId }).select('_id').lean();
    match.topicId = { $in: topics.map((t) => t._id) };
  }

  const term = String(search).trim();
  if (term) {
    const asId = Number(term.replace(/^#?Q-?/i, ''));
    const or = [
      { textEn: { $regex: escapeRegex(term), $options: 'i' } },
      { textTa: { $regex: escapeRegex(term), $options: 'i' } }
    ];
    if (Number.isInteger(asId)) or.push({ _id: asId });
    match.$or = or;
  }

  const total = await col('questions').countDocuments(match);
  const rows = await col('questions')
    .aggregate([
      { $match: match },
      { $sort: { _id: -1 } },
      { $skip: page * pageSize },
      { $limit: pageSize },
      { $lookup: { from: 'topics', localField: 'topicId', foreignField: '_id', as: 'topic' } },
      { $unwind: { path: '$topic', preserveNullAndEmptyArrays: true } },
      {
        $lookup: { from: 'subjects', localField: 'topic.subjectId', foreignField: '_id', as: 'subject' }
      },
      { $unwind: { path: '$subject', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          textEn: 1, textTa: 1, isActive: 1, pyqYear: 1, difficultyLevel: 1,
          flagCount: { $ifNull: ['$flagCount', 0] },
          optionCount: { $size: { $ifNull: ['$options', []] } },
          topicId: 1,
          topicEn: '$topic.nameEn', topicTa: '$topic.nameTa',
          subjectId: '$topic.subjectId', subjectEn: '$subject.nameEn'
        }
      }
    ])
    .toArray();

  return { total, page, pageSize, questions: rows.map(shapeAdminQuestion) };
}

function shapeAdminQuestion(q) {
  return {
    id: q._id,
    code: `#Q-${q._id}`,
    en: q.textEn,
    ta: q.textTa,
    topicId: q.topicId,
    topic: q.topicEn ?? null,
    subjectId: q.subjectId ?? null,
    subject: q.subjectEn ?? null,
    optionCount: q.optionCount,
    difficulty: q.difficultyLevel ?? 'MEDIUM',
    pyqYear: q.pyqYear ?? null,
    isActive: q.isActive !== false,
    flagCount: q.flagCount
  };
}

/** One question in full, for the edit composer. */
export async function getQuestion(id) {
  const q = await Question.findById(Number(id)).lean();
  if (!q) return null;
  const topic = await Topic.findById(q.topicId).select('nameEn nameTa subjectId').lean();
  return {
    id: q._id,
    // Same display code the list uses, so a created/updated question comes
    // back in the shape the table already renders.
    code: `#Q-${q._id}`,
    topicId: q.topicId,
    topic: topic?.nameEn ?? null,
    subjectId: topic?.subjectId ?? null,
    difficulty: q.difficultyLevel ?? 'MEDIUM',
    en: q.textEn,
    ta: q.textTa,
    explanationEn: q.explanationEn ?? null,
    explanationTa: q.explanationTa ?? null,
    memoryTipEn: q.memoryTipEn ?? null,
    memoryTipTa: q.memoryTipTa ?? null,
    samacheerRef: q.samacheerRef ?? null,
    pyqYear: q.pyqYear ?? null,
    isActive: q.isActive !== false,
    flagCount: q.flagCount ?? 0,
    options: [...(q.options ?? [])]
      .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0) || a.id - b.id)
      .map((o) => ({ id: o.id, en: o.textEn, ta: o.textTa, isCorrect: !!o.isCorrect }))
  };
}

/**
 * Creates a question. Option ids come from the counter in one block, the same
 * way the CSV importer allocates them — per-question 1..4 ids would collide
 * with every question already in the bank.
 */
export async function createQuestion(input) {
  const options = input.options ?? [];
  const firstOptionId = await nextId('options', options.length);

  const doc = {
    _id: await nextId('questions'),
    topicId: Number(input.topicId),
    difficultyLevel: input.difficulty || 'MEDIUM',
    textEn: input.en,
    textTa: input.ta,
    explanationEn: input.explanationEn ?? null,
    explanationTa: input.explanationTa ?? null,
    memoryTipEn: input.memoryTipEn ?? null,
    memoryTipTa: input.memoryTipTa ?? null,
    samacheerRef: input.samacheerRef ?? null,
    pyqYear: input.pyqYear ?? null,
    isActive: input.isActive !== false,
    flagCount: 0,
    options: options.map((o, index) => ({
      id: firstOptionId + index,
      textEn: o.en,
      textTa: o.ta,
      isCorrect: !!o.isCorrect,
      orderIndex: index
    }))
  };

  const [created] = await Question.create([doc]);
  return created._id;
}

/**
 * Updates a question in place. Option ids are preserved where the caller sends
 * them back, because quizSessions store the chosen option id — renumbering
 * would silently rewrite what past learners answered.
 */
export async function updateQuestion(id, input) {
  const existing = await Question.findById(Number(id)).lean();
  if (!existing) return false;

  const patch = {
    updatedAt: new Date()
  };
  const copy = ['topicId', 'difficultyLevel', 'textEn', 'textTa', 'explanationEn',
    'explanationTa', 'memoryTipEn', 'memoryTipTa', 'samacheerRef', 'pyqYear', 'isActive'];
  const from = {
    topicId: input.topicId !== undefined ? Number(input.topicId) : undefined,
    difficultyLevel: input.difficulty,
    textEn: input.en,
    textTa: input.ta,
    explanationEn: input.explanationEn,
    explanationTa: input.explanationTa,
    memoryTipEn: input.memoryTipEn,
    memoryTipTa: input.memoryTipTa,
    samacheerRef: input.samacheerRef,
    pyqYear: input.pyqYear,
    isActive: input.isActive
  };
  for (const key of copy) if (from[key] !== undefined) patch[key] = from[key];

  if (input.options) {
    const needingIds = input.options.filter((o) => !o.id).length;
    let nextOptionId = needingIds ? await nextId('options', needingIds) : 0;
    patch.options = input.options.map((o, index) => ({
      id: o.id ? Number(o.id) : nextOptionId++,
      textEn: o.en,
      textTa: o.ta,
      isCorrect: !!o.isCorrect,
      orderIndex: index
    }));
  }

  await col('questions').updateOne({ _id: Number(id) }, { $set: patch });
  return true;
}

/**
 * Retires a question rather than removing it: quizSessions reference question
 * ids, and a hard delete would leave past attempts pointing at nothing — which
 * is exactly what happened when the collection was dropped.
 */
export async function retireQuestion(id) {
  const result = await col('questions').updateOne(
    { _id: Number(id) },
    { $set: { isActive: false, updatedAt: new Date() } }
  );
  return result.matchedCount > 0;
}

/** One page of the aspirant roster. */
export async function listUsers({ search = '', status = '', role = '', page = 0, pageSize = 20 } = {}) {
  // The roster is "Aspirants": learners by default. role=ADMIN lists staff.
  const match = { role: role === 'ADMIN' ? 'ADMIN' : { $ne: 'ADMIN' } };
  if (status === 'ACTIVE') match.status = { $ne: 'SUSPENDED' };
  if (status === 'SUSPENDED') match.status = 'SUSPENDED';

  const term = String(search).trim();
  if (term) {
    const rx = { $regex: escapeRegex(term), $options: 'i' };
    match.$or = [{ fullName: rx }, { email: rx }, { mobile: rx }];
  }

  const total = await col('users').countDocuments(match);
  const rows = await col('users')
    .find(match, {
      projection: {
        // Never leave the server. An exported or logged hash is a liability
        // and nothing in the admin panel can use one.
        passwordHash: 0
      }
    })
    .sort({ createdAt: -1 })
    .skip(page * pageSize)
    .limit(pageSize)
    .toArray();

  return {
    total,
    page,
    pageSize,
    users: rows.map((u) => {
      const attempted = u.stats?.totalQuestionsAttempted ?? 0;
      const correct = u.stats?.totalCorrect ?? 0;
      return {
        id: u._id,
        fullName: u.fullName,
        email: u.email,
        mobile: u.mobile,
        targetExamId: u.targetExamId ?? null,
        role: u.role ?? 'LEARNER',
        status: u.status ?? 'ACTIVE',
        createdAt: u.createdAt ?? null,
        quizzesDone: u.stats?.quizzesDone ?? 0,
        accuracyPct: attempted ? Math.round((correct / attempted) * 100) : 0
      };
    })
  };
}

/** Suspends or restores an account. */
export async function setUserStatus(userId, status) {
  const result = await col('users').updateOne(
    { _id: userId },
    { $set: { status, updatedAt: new Date() } }
  );
  return result.matchedCount > 0;
}

/** The two report charts: attempts per day, and accuracy per subject. */
export async function reports({ days = 7 } = {}) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));

  // Both sides must agree on where a day starts. `since` is local midnight,
  // so $dateToString is told the same offset -- grouping in UTC while slicing
  // in local time puts every bar one day early east of Greenwich.
  const tz = offsetString(since);

  // Finished papers, by the day they were finished. Opened-and-abandoned
  // quizzes are not attempts.
  const perDay = await col('quizSessions')
    .aggregate([
      { $match: { completedAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt', timezone: tz } },
          n: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ])
    .toArray();

  // Fill the gaps: a day with no attempts must still appear on the chart, or
  // the bars silently compress and a quiet day reads as no day at all.
  const byDay = new Map(perDay.map((d) => [d._id, d.n]));
  const attempts = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = localKey(d);
    attempts.push({ date: key, count: byDay.get(key) ?? 0 });
  }

  const accuracy = await col('quizSessions')
    .aggregate([
      { $match: { completedAt: { $ne: null } } },
      { $unwind: '$answers' },
      {
        $lookup: {
          from: 'questions', localField: 'answers.questionId', foreignField: '_id', as: 'q'
        }
      },
      { $unwind: '$q' },
      { $lookup: { from: 'topics', localField: 'q.topicId', foreignField: '_id', as: 't' } },
      { $unwind: '$t' },
      {
        // Only questions the learner actually answered: a skipped question
        // is not a wrong answer, and counting it understated accuracy.
        $group: {
          _id: '$t.subjectId',
          answered: { $sum: { $cond: [{ $ne: ['$answers.selectedOptionId', null] }, 1, 0] } },
          correct: { $sum: { $cond: ['$answers.isCorrect', 1, 0] } }
        }
      },
      { $sort: { answered: -1 } }
    ])
    .toArray();

  const subjects = await col('subjects').find().sort({ _id: 1 }).toArray();
  const bySubject = new Map(accuracy.map((a) => [a._id, a]));

  // Every subject, answered or not: a subject nobody has answered yet is
  // worth seeing as such (answered 0), not silently missing from the list.
  // Answered subjects first, most answered at the top.
  return {
    attempts,
    accuracy: subjects
      .map((s) => {
        const a = bySubject.get(s._id);
        const answered = a?.answered ?? 0;
        return {
          subjectId: s._id,
          subject: s.nameEn,
          answered,
          pct: answered ? Math.round((a.correct / answered) * 100) : 0
        };
      })
      .sort((x, y) => y.answered - x.answered)
  };
}

/** YYYY-MM-DD in local time. toISOString() would render local midnight as the
 *  previous day anywhere east of Greenwich. */
function localKey(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The runtime offset as "+05:30", for $dateToString. */
function offsetString(d) {
  const mins = -d.getTimezoneOffset();
  const sign = mins >= 0 ? '+' : '-';
  const abs = Math.abs(mins);
  const pad = (n) => String(n).padStart(2, '0');
  return `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** A user-supplied search term is a literal, never a pattern. */
function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
