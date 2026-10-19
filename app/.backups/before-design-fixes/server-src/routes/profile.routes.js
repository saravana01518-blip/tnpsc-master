import { Router } from 'express';
import * as users from '../repositories/users.js';
import { requireAuth } from '../auth.js';
import { col } from '../db.js';

export const profileRoutes = Router();

profileRoutes.use(requireAuth);

profileRoutes.get('/stats', async (req, res, next) => {
  try {
    res.json({ stats: await users.getStats(req.userId) });
  } catch (err) {
    next(err);
  }
});

profileRoutes.get('/preferences', async (req, res, next) => {
  try {
    res.json({ preferences: await users.getPreferences(req.userId) });
  } catch (err) {
    next(err);
  }
});

const LANGUAGES = ['EN', 'TA', 'BOTH'];

/**
 * A real boolean, or the text 'true' / 'false'. Plain !! turned the text
 * 'false' into true, so a client sending strings saved the opposite setting.
 */
const bool = (v) => (v === true || v === 'true' ? true : v === false || v === 'false' ? false : null);

profileRoutes.put('/preferences', async (req, res, next) => {
  try {
    const patch = {};
    if (req.body.languageMode !== undefined) {
      const mode = String(req.body.languageMode).toUpperCase();
      if (!LANGUAGES.includes(mode)) {
        return res.status(400).json({ error: 'languageMode must be EN, TA or BOTH.' });
      }
      patch.languageMode = mode;
    }
    if (req.body.timerDefault !== undefined) {
      const v = bool(req.body.timerDefault);
      if (v === null) return res.status(400).json({ error: 'timerDefault must be true or false.' });
      patch.timerDefault = v;
    }
    if (req.body.revealAfterAnswer !== undefined) {
      const v = bool(req.body.revealAfterAnswer);
      if (v === null) return res.status(400).json({ error: 'revealAfterAnswer must be true or false.' });
      patch.revealAfterAnswer = v;
    }
    if (req.body.darkMode !== undefined) {
      const v = bool(req.body.darkMode);
      if (v === null) return res.status(400).json({ error: 'darkMode must be true or false.' });
      patch.darkMode = v;
    }
    if (req.body.defaultQuestionCount !== undefined) {
      const count = Number(req.body.defaultQuestionCount);
      if (!Number.isInteger(count) || count < 1 || count > 200) {
        return res.status(400).json({ error: 'defaultQuestionCount must be between 1 and 200.' });
      }
      patch.defaultQuestionCount = count;
    }
    res.json({ preferences: await users.updatePreferences(req.userId, patch) });
  } catch (err) {
    next(err);
  }
});

profileRoutes.put('/target-exam', async (req, res, next) => {
  try {
    const examId = typeof req.body?.examId === 'string' ? req.body.examId : '';
    if (!examId) return res.status(400).json({ error: 'examId is required.' });
    // Any text used to be stored, which left the learner's home screen with no
    // subjects and no explanation.
    if (!(await col('exams').findOne({ _id: examId }, { projection: { _id: 1 } }))) {
      return res.status(400).json({ error: 'Choose a valid exam.' });
    }
    await users.setTargetExam(req.userId, examId);
    res.json({ user: await users.findById(req.userId) });
  } catch (err) {
    next(err);
  }
});
