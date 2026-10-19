import { Router } from 'express';
import * as admin from '../repositories/admin.js';
import { requireAuth, requireAdmin } from '../auth.js';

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
function validateQuestion(body, { partial = false } = {}) {
  const problems = [];
  const has = (k) => body[k] !== undefined;

  if (!partial || has('topicId')) {
    if (!Number.isInteger(Number(body.topicId))) problems.push('topicId must be a number.');
  }
  if (!partial || has('en')) {
    if (!String(body.en ?? '').trim()) problems.push('English question text is required.');
  }
  // textTa is required by the collection validator and typed string, not
  // ['string','null'] — a null here is rejected by the database, so it is
  // caught up front with a message that says what to do.
  if (!partial || has('ta')) {
    if (!String(body.ta ?? '').trim()) {
      problems.push('Tamil question text is required. Repeat the English text if no translation exists yet.');
    }
  }
  if (!partial || has('options')) {
    const options = body.options;
    if (!Array.isArray(options) || options.length < 2) {
      problems.push('At least two options are required.');
    } else {
      if (options.some((o) => !String(o.en ?? '').trim() || !String(o.ta ?? '').trim())) {
        problems.push('Every option needs both English and Tamil text.');
      }
      const correct = options.filter((o) => o.isCorrect).length;
      if (correct > 1) problems.push('Only one option may be marked correct.');
      if (correct === 0) problems.push('Mark one option as correct.');
    }
  }
  if (has('pyqYear') && body.pyqYear !== null) {
    const y = Number(body.pyqYear);
    if (!Number.isInteger(y) || y < 1950 || y > 2100) problems.push('pyqYear must be a 4-digit year.');
  }
  if (has('difficulty') && !['EASY', 'MEDIUM', 'HARD'].includes(body.difficulty)) {
    problems.push('difficulty must be EASY, MEDIUM or HARD.');
  }
  return problems;
}

adminRoutes.post('/questions', async (req, res, next) => {
  try {
    const problems = validateQuestion(req.body);
    if (problems.length) return res.status(400).json({ error: problems[0], problems });
    const id = await admin.createQuestion(req.body);
    res.status(201).json(await admin.getQuestion(id));
  } catch (err) {
    next(err);
  }
});

adminRoutes.put('/questions/:id', async (req, res, next) => {
  try {
    const problems = validateQuestion(req.body, { partial: true });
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

adminRoutes.get('/users', async (req, res, next) => {
  try {
    res.json(
      await admin.listUsers({
        search: req.query.search ?? '',
        status: req.query.status ?? '',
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
