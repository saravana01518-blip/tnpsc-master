import express, { Router } from 'express';
import * as admin from '../repositories/admin.js';
import { requireAuth, requireAdmin } from '../auth.js';
import { col } from '../db.js';
import { findDuplicate } from '../repositories/questions.js';
import {
  ImportError,
  readCsv,
  readXlsx,
  validateRows,
  resolveAgainstDb,
  topicsToCreate,
  commitQuestions
} from '../importer.js';

/** Full path of the upload route, so app.js can exempt it from the 256kb body limit. */
export const IMPORT_PATH = '/api/admin/questions/import';
/** Decoded file size cap. A few thousand bilingual questions fit well inside it. */
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/**
 * The admin panel's API. Every route is behind requireAuth + requireAdmin, so
 * the whole router is gated once here rather than per handler.
 *
 * This is the only part of the API that writes content. The learner-facing
 * routes stay read-only, which keeps the blast radius of a stolen learner
 * token unchanged.
 */
export const adminRoutes = Router();

adminRoutes.use(requireAuth, requireAdmin);

const PAGE_SIZE = 20;

/** Clamped so a caller cannot ask for the whole bank in one page. */
function paging(req) {
  const page = Math.max(0, Number(req.query.page) || 0);
  const pageSize = Math.min(Math.max(Number(req.query.pageSize) || PAGE_SIZE, 1), 100);
  return { page, pageSize };
}

adminRoutes.get('/metrics', async (_req, res, next) => {
  try {
    res.json(await admin.metrics());
  } catch (err) {
    next(err);
  }
});

adminRoutes.get('/questions', async (req, res, next) => {
  try {
    res.json(
      await admin.listQuestions({
        search: req.query.search ?? '',
        subjectId: req.query.subjectId ?? '',
        ...paging(req)
      })
    );
  } catch (err) {
    next(err);
  }
});

adminRoutes.get('/questions/:id', async (req, res, next) => {
  try {
    const q = await admin.getQuestion(req.params.id);
    if (!q) return res.status(404).json({ error: 'No such question.' });
    res.json(q);
  } catch (err) {
    next(err);
  }
});

/**
 * The validation here mirrors what the collection validator enforces, so a
 * bad payload comes back as a readable message rather than error 121 mapped
 * to a bare 400.
 */
/** Same limits as the CSV importer, so a question means the same thing either way. */
const MAX_OPTIONS = 6;
const MAX_TEXT = 4000;
const MAX_OPTION_TEXT = 1000;

function validateQuestion(body, { partial = false } = {}) {
  const problems = [];
  const has = (k) => body[k] !== undefined;
  const text = (v) => (typeof v === 'string' ? v.trim() : '');

  if (!partial || has('topicId')) {
    if (!Number.isInteger(Number(body.topicId)) || body.topicId === null || body.topicId === '') {
      problems.push('Choose a topic.');
    }
  }
  if (!partial || has('en')) {
    if (!text(body.en)) problems.push('English question text is required.');
    else if (text(body.en).length > MAX_TEXT) problems.push(`English question text must be ${MAX_TEXT} characters or fewer.`);
  }
  // textTa is required by the collection validator and typed string, not
  // ['string','null'] — a null here is rejected by the database, so it is
  // caught up front with a message that says what to do.
  if (!partial || has('ta')) {
    if (!text(body.ta)) {
      problems.push('Tamil question text is required. Repeat the English text if no translation exists yet.');
    } else if (text(body.ta).length > MAX_TEXT) problems.push(`Tamil question text must be ${MAX_TEXT} characters or fewer.`);
  }
  if (!partial || has('options')) {
    const options = body.options;
    if (!Array.isArray(options) || options.length < 2) {
      problems.push('At least two options are required.');
    } else if (options.length > MAX_OPTIONS) {
      problems.push(`A question can have at most ${MAX_OPTIONS} options.`);
    } else {
      // Name the option, so the admin knows which row to fix.
      options.forEach((o, i) => {
        const letter = String.fromCharCode(65 + i);
        const en = text(o?.en), ta = text(o?.ta);
        if (!en || !ta) problems.push(`Option ${letter} needs both English and Tamil text.`);
        else if (en.length > MAX_OPTION_TEXT || ta.length > MAX_OPTION_TEXT) {
          problems.push(`Option ${letter} must be ${MAX_OPTION_TEXT} characters or fewer.`);
        }
      });
      const correct = options.filter((o) => o?.isCorrect).length;
      if (correct > 1) problems.push('Only one option may be marked correct.');
      if (correct === 0) problems.push('Mark one option as correct.');
    }
  }
  if (has('pyqYear') && body.pyqYear !== null && body.pyqYear !== '') {
    const y = Number(body.pyqYear);
    if (!Number.isInteger(y) || y < 1950 || y > 2100) problems.push('The PYQ year must be a 4-digit year, like 2024.');
  }
  if (has('difficulty') && !['EASY', 'MEDIUM', 'HARD'].includes(body.difficulty)) {
    problems.push('Difficulty must be Easy, Medium or Hard.');
  }
  if (has('isActive') && typeof body.isActive !== 'boolean') {
    problems.push('isActive must be true or false.');
  }
  return problems;
}

/**
 * The topic a question is being filed under must exist. Without this check a
 * question could be saved under a missing topic, where no learner ever sees it
 * and it has no subject.
 */
async function topicProblem(body) {
  if (body.topicId === undefined) return null;
  const topic = await col('topics').findOne({ _id: Number(body.topicId) }, { projection: { _id: 1 } });
  return topic ? null : 'That topic does not exist. Choose another.';
}

adminRoutes.post('/questions', async (req, res, next) => {
  try {
    const problems = validateQuestion(req.body);
    if (!problems.length) {
      const t = await topicProblem(req.body);
      if (t) problems.push(t);
    }
    if (problems.length) return res.status(400).json({ error: problems[0], problems });
    // Same rule the CSV importer applies: identical English text under the
    // same topic is the same question.
    const existing = await findDuplicate(req.body.topicId, String(req.body.en).trim());
    if (existing) {
      return res.status(409).json({ error: `This question already exists under that topic (#Q-${existing}).` });
    }
    const id = await admin.createQuestion(req.body);
    res.status(201).json(await admin.getQuestion(id));
  } catch (err) {
    next(err);
  }
});

adminRoutes.put('/questions/:id', async (req, res, next) => {
  try {
    const problems = validateQuestion(req.body, { partial: true });
    if (!problems.length) {
      const t = await topicProblem(req.body);
      if (t) problems.push(t);
    }
    if (problems.length) return res.status(400).json({ error: problems[0], problems });
    const ok = await admin.updateQuestion(req.params.id, req.body);
    if (!ok) return res.status(404).json({ error: 'No such question.' });
    res.json(await admin.getQuestion(req.params.id));
  } catch (err) {
    next(err);
  }
});

/**
 * Retires rather than deletes: quiz sessions reference question ids, and a
 * hard delete strands every past attempt that used one.
 */
adminRoutes.delete('/questions/:id', async (req, res, next) => {
  try {
    const ok = await admin.retireQuestion(req.params.id);
    if (!ok) return res.status(404).json({ error: 'No such question.' });
    res.json({ retired: true });
  } catch (err) {
    next(err);
  }
});

/**
 * Bulk upload into one subject: the admin panel's Upload button. Same rules as
 * scripts/import-questions.js, because both run src/importer.js.
 *
 * Body: { subjectId, topicId?, fileName, data (base64 of the .csv or .xlsx),
 * commit, createTopics, skipInvalid }. With topicId every row goes into that one
 * topic, filled in and checked the same way as the subject. Without commit it is a dry run that writes
 * nothing, which is what the panel calls first to show the preview.
 *
 * Every row is filed under the subject the admin uploaded into. A blank
 * subject_id column is filled in; a row naming a different subject is a
 * problem rather than being silently moved, since it usually means the wrong
 * file was picked.
 */
adminRoutes.post('/questions/import', express.json({ limit: '8mb' }), async (req, res, next) => {
  try {
    const { subjectId, topicId = null, fileName = '', data, commit = false, createTopics = false, skipInvalid = false } = req.body ?? {};
    if (!subjectId || typeof subjectId !== 'string') return res.status(400).json({ error: 'subjectId is required.' });

    // Uploading into one topic: it has to exist and belong to the subject.
    let topic = null;
    if (topicId !== null && topicId !== undefined) {
      topic = await col('topics').findOne({ _id: Number(topicId) });
      if (!topic || topic.subjectId !== subjectId) return res.status(400).json({ error: 'That topic is not in this subject.' });
    }
    if (!data || typeof data !== 'string') return res.status(400).json({ error: 'Choose a file to upload.' });

    const buffer = Buffer.from(data, 'base64');
    if (buffer.length === 0) return res.status(400).json({ error: 'That file is empty.' });
    if (buffer.length > MAX_UPLOAD_BYTES) {
      return res.status(413).json({ error: 'That file is over 5 MB. Split it into smaller files.' });
    }

    // An .xlsx is a zip, so it starts "PK" whatever its name says.
    const isXlsx = /\.xlsx$/i.test(fileName) || (buffer[0] === 0x50 && buffer[1] === 0x4b);
    if (!isXlsx && !/\.csv$/i.test(fileName) && fileName) {
      return res.status(400).json({ error: 'Upload a .csv or .xlsx file.' });
    }
    const rows = isXlsx ? await readXlsx(buffer) : readCsv(buffer.toString('utf8'));

    const mismatched = [];
    rows.forEach((row, i) => {
      const own = String(row.subject_id ?? '').trim();
      if (!own) row.subject_id = subjectId;
      else if (own !== subjectId) mismatched.push({ line: i + 2, msg: `subject_id is "${own}", but you are uploading into "${subjectId}"` });
      if (topic) {
        const ownTopic = String(row.topic_en ?? '').trim();
        if (!ownTopic) row.topic_en = topic.nameEn;
        else if (ownTopic.toLowerCase() !== topic.nameEn.toLowerCase()) {
          mismatched.push({ line: i + 2, msg: `topic_en is "${ownTopic}", but you are uploading into "${topic.nameEn}"` });
        }
      }
    });

    const { parsed, problems } = validateRows(rows);
    problems.push(...mismatched);
    const lookups = await resolveAgainstDb(parsed, problems, {
      createTopics: Boolean(createTopics),
      createTopicsHint: 'tick "Create missing topics" to add it'
    });
    problems.sort((a, b) => a.line - b.line);

    const badLines = new Set(problems.map((p) => p.line));
    const usable = skipInvalid ? parsed.filter((q) => !badLines.has(q.line)) : parsed;
    const report = {
      fileName,
      rowsRead: rows.length,
      ready: problems.length && !skipInvalid ? parsed.length - badLines.size : usable.length,
      problems,
      newTopics: createTopics ? topicsToCreate(usable.filter((q) => !badLines.has(q.line)), lookups.topicByKey) : [],
      committed: false
    };

    // Problems block the write unless the admin chose to leave those rows out.
    if (!commit || (problems.length && !skipInvalid)) return res.json(report);

    const tally = await commitQuestions(usable, lookups);
    res.json({ ...report, committed: true, ...tally, skippedInvalid: skipInvalid ? badLines.size : 0 });
  } catch (err) {
    if (err instanceof ImportError) return res.status(400).json({ error: err.message });
    next(err);
  }
});

adminRoutes.get('/users', async (req, res, next) => {
  try {
    res.json(
      await admin.listUsers({
        search: req.query.search ?? '',
        status: req.query.status ?? '',
        role: req.query.role ?? '',
        ...paging(req)
      })
    );
  } catch (err) {
    next(err);
  }
});

adminRoutes.put('/users/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['ACTIVE', 'SUSPENDED'].includes(status)) {
      return res.status(400).json({ error: 'status must be ACTIVE or SUSPENDED.' });
    }
    // Suspending yourself locks you out of the panel you are standing in.
    if (req.params.id === req.userId && status === 'SUSPENDED') {
      return res.status(400).json({ error: 'You cannot suspend your own account.' });
    }
    const ok = await admin.setUserStatus(req.params.id, status);
    if (!ok) return res.status(404).json({ error: 'No such user.' });
    res.json({ id: req.params.id, status });
  } catch (err) {
    next(err);
  }
});

adminRoutes.get('/reports', async (req, res, next) => {
  try {
    const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90);
    res.json(await admin.reports({ days }));
  } catch (err) {
    next(err);
  }
});
