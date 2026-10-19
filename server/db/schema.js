/**
 * TNPSC Master — MongoDB collections, validators and indexes.
 *
 * The MongoDB counterpart of the old schema.sql. Applied by
 * scripts/reset-db.js and safe to re-run: collMod updates a validator that
 * already exists, and createIndex on an identical index is a no-op.
 *
 * What the relational schema enforced, and what happened to it here:
 *
 *   FOREIGN KEYs        Gone. MongoDB has no referential integrity, so the
 *                       repositories are the only writers and carry that
 *                       responsibility. The ON DELETE CASCADE chains lose
 *                       their database-level guarantee — content is seeded
 *                       rather than deleted at runtime, so nothing relies on
 *                       them today, but a future admin delete path has to
 *                       unwind its own references.
 *   UNIQUE KEYs         Kept as unique indexes (users.email, users.mobile,
 *                       one topic name per subject).
 *   uq_one_correct_option
 *                       Kept, but as a $expr rule rather than an index:
 *                       options are embedded in the question, so "at most one
 *                       correct" is now a property of a single document.
 *   uq_session_question Kept, as a $expr rule on the embedded answers array.
 *   CHECK constraint    Kept, in the users validator (question count 1..200).
 *   ENUMs               Kept, as validator enums.
 */

const timestamp = { bsonType: ['date', 'null'] };

const COLLECTIONS = [
  {
    name: 'exams',
    jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'num', 'nameEn', 'nameTa'],
      properties: {
        _id: { bsonType: 'string' },
        num: { bsonType: 'string' }, // 'I', 'II', 'IIA', 'IV', 'V'
        nameEn: { bsonType: 'string' },
        nameTa: { bsonType: 'string' },
        orderIndex: { bsonType: 'int' },
        // Replaces the exam_subjects junction table.
        subjectIds: { bsonType: 'array', items: { bsonType: 'string' } }
      }
    },
    indexes: [{ key: { orderIndex: 1 }, name: 'ix_exams_order' }]
  },

  {
    name: 'subjects',
    jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'nameEn', 'nameTa'],
      properties: {
        _id: { bsonType: 'string' },
        nameEn: { bsonType: 'string' },
        nameTa: { bsonType: 'string' },
        iconPath: { bsonType: ['string', 'null'] }, // SVG path 'd' the cards draw
        orderIndex: { bsonType: 'int' }
      }
    },
    indexes: [{ key: { orderIndex: 1 }, name: 'ix_subjects_order' }]
  },

  {
    name: 'topics',
    jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'subjectId', 'nameEn', 'nameTa'],
      properties: {
        _id: { bsonType: 'int' }, // was INT AUTO_INCREMENT — see db.js nextId()
        subjectId: { bsonType: 'string' },
        nameEn: { bsonType: 'string' },
        nameTa: { bsonType: 'string' },
        orderIndex: { bsonType: 'int' }
      }
    },
    indexes: [
      { key: { subjectId: 1, orderIndex: 1 }, name: 'ix_topics_subject' },
      { key: { subjectId: 1, nameEn: 1 }, name: 'uq_topic_name', unique: true }
    ]
  },

  {
    name: 'questions',
    jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'topicId', 'textEn', 'textTa', 'options'],
      properties: {
        _id: { bsonType: 'int' },
        topicId: { bsonType: 'int' },
        difficultyLevel: { enum: ['EASY', 'MEDIUM', 'HARD'] },
        textEn: { bsonType: 'string' },
        textTa: { bsonType: 'string' },
        explanationEn: { bsonType: ['string', 'null'] },
        explanationTa: { bsonType: ['string', 'null'] },
        samacheerRef: { bsonType: ['string', 'null'] }, // e.g. 'Std 7 Tamil, Unit 2'
        memoryTipEn: { bsonType: ['string', 'null'] },
        memoryTipTa: { bsonType: ['string', 'null'] },
        pyqYear: { bsonType: ['int', 'null'] }, // set for Previous Year Questions
        isActive: { bsonType: 'bool' },
        createdAt: timestamp,
        updatedAt: timestamp,
        options: {
          bsonType: 'array',
          minItems: 2,
          items: {
            bsonType: 'object',
            required: ['id', 'textEn', 'textTa', 'isCorrect'],
            properties: {
              id: { bsonType: 'int' },
              textEn: { bsonType: 'string' },
              textTa: { bsonType: 'string' },
              isCorrect: { bsonType: 'bool' },
              orderIndex: { bsonType: 'int' }
            }
          }
        }
      }
    },
    // The old uq_one_correct_option index, restated for an embedded array.
    expr: {
      $lte: [{ $size: { $filter: { input: '$options', cond: '$$this.isCorrect' } } }, 1]
    },
    indexes: [
      { key: { topicId: 1, isActive: 1 }, name: 'ix_questions_topic' },
      { key: { pyqYear: 1 }, name: 'ix_questions_pyq' },
      { key: { topicId: 1, textEn: 1 }, name: 'ix_questions_dupe' } // import dedupe
    ]
  },

  {
    name: 'users',
    jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'fullName', 'email', 'mobile', 'passwordHash'],
      properties: {
        _id: { bsonType: 'string' }, // UUID
        fullName: { bsonType: 'string' },
        email: { bsonType: 'string' },
        mobile: { bsonType: 'string' },
        passwordHash: { bsonType: 'string' }, // bcrypt, never a raw password
        targetExamId: { bsonType: ['string', 'null'] },
        // Absent on every account that existed before the admin panel, so the
        // API treats a missing role as LEARNER rather than requiring a
        // backfill. Only an ADMIN may reach /api/admin/*.
        role: { enum: ['LEARNER', 'ADMIN'] },
        // SUSPENDED blocks login but keeps the account and its history; the
        // admin user list is the only thing that sets it. Missing = ACTIVE.
        status: { enum: ['ACTIVE', 'SUSPENDED'] },
        createdAt: timestamp,
        updatedAt: timestamp,
        // Was user_preferences — exactly one row per user, so a subdocument.
        preferences: {
          bsonType: 'object',
          properties: {
            languageMode: { enum: ['EN', 'TA', 'BOTH'] },
            timerDefault: { bsonType: 'bool' },
            defaultQuestionCount: { bsonType: 'int', minimum: 1, maximum: 200 },
            revealAfterAnswer: { bsonType: 'bool' },
            darkMode: { bsonType: 'bool' }
          }
        },
        // Was user_stats, likewise 1:1 with the user.
        stats: {
          bsonType: 'object',
          properties: {
            streakDays: { bsonType: 'int' },
            quizzesDone: { bsonType: 'int' },
            totalQuestionsAttempted: { bsonType: 'int' },
            totalCorrect: { bsonType: 'int' },
            lastActiveDate: { bsonType: ['string', 'null'] } // 'YYYY-MM-DD'
          }
        }
      }
    },
    indexes: [
      { key: { email: 1 }, name: 'uq_users_email', unique: true },
      { key: { mobile: 1 }, name: 'uq_users_mobile', unique: true },
      { key: { targetExamId: 1 }, name: 'ix_users_target_exam' }
    ]
  },

  {
    name: 'quizSessions',
    jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'userId', 'examId', 'quizType'],
      properties: {
        _id: { bsonType: 'string' }, // UUID
        userId: { bsonType: 'string' },
        examId: { bsonType: 'string' },
        // The ER diagram stops at examId. The app's flow is
        // exam -> subject -> unit -> topic and the result screen breaks
        // accuracy down per topic, so the chosen subject/topic live here too.
        subjectId: { bsonType: ['string', 'null'] },
        topicId: { bsonType: ['int', 'null'] },
        quizType: {
          enum: ['DAILY_CHALLENGE', 'PRACTICE', 'MOCK_TEST', 'TOPIC_TEST', 'REVISION', 'PYQ']
        },
        questionCount: { bsonType: 'int' },
        timeTakenSecs: { bsonType: 'int' },
        completedAt: timestamp, // null while the attempt is in progress
        createdAt: timestamp,
        // Was quiz_answers. The whole pool is written when the attempt opens,
        // one entry per question with selectedOptionId null.
        answers: {
          bsonType: 'array',
          items: {
            bsonType: 'object',
            required: ['questionId', 'orderIndex'],
            properties: {
              questionId: { bsonType: 'int' },
              selectedOptionId: { bsonType: ['int', 'null'] }, // null = skipped
              isCorrect: { bsonType: 'bool' },
              // The array holds insertion order, but answering rewrites entries
              // in place and the result screen sorts by this, so the paper's
              // order is stored rather than implied.
              orderIndex: { bsonType: 'int' },
              answeredAt: timestamp // null until the learner picks
            }
          }
        }
      }
    },
    // The old uq_session_question key: one entry per question in an attempt.
    expr: {
      $eq: [
        { $size: '$answers' },
        { $size: { $setUnion: ['$answers.questionId', []] } }
      ]
    },
    indexes: [
      { key: { userId: 1, createdAt: -1 }, name: 'ix_sessions_user_created' },
      { key: { userId: 1, examId: 1, completedAt: 1 }, name: 'ix_sessions_user_exam' },
      { key: { 'answers.questionId': 1 }, name: 'ix_sessions_answer_question' }
    ]
  },

  { name: 'counters', indexes: [] }
];

export const COLLECTION_NAMES = COLLECTIONS.map((c) => c.name);

/** Creates every collection with its validator and indexes. Idempotent. */
export async function applySchema(db) {
  const present = await listNames(db);

  for (const { name, jsonSchema, expr, indexes } of COLLECTIONS) {
    const rules = [];
    if (jsonSchema) rules.push({ $jsonSchema: jsonSchema });
    if (expr) rules.push({ $expr: expr });

    const options = rules.length
      ? {
          validator: rules.length === 1 ? rules[0] : { $and: rules },
          validationLevel: 'strict',
          validationAction: 'error'
        }
      : {};

    if (present.has(name)) {
      // collMod is the only way to change a validator on a live collection.
      if (rules.length) await db.command({ collMod: name, ...options });
    } else {
      await db.createCollection(name, options);
    }

    if (indexes.length) await db.collection(name).createIndexes(indexes);
  }
}

/** Drops every collection this app owns. Destructive — reset only. */
export async function dropAll(db) {
  const present = await listNames(db);
  for (const name of COLLECTION_NAMES) {
    if (present.has(name)) await db.collection(name).drop();
  }
}

async function listNames(db) {
  const infos = await db.listCollections({}, { nameOnly: true }).toArray();
  return new Set(infos.map((c) => c.name));
}
