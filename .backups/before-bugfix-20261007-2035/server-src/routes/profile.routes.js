import { Router } from 'express';
import * as users from '../repositories/users.js';
import { requireAuth } from '../auth.js';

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
    if (req.body.timerDefault !== undefined) patch.timerDefault = !!req.body.timerDefault;
    if (req.body.revealAfterAnswer !== undefined) patch.revealAfterAnswer = !!req.body.revealAfterAnswer;
    if (req.body.darkMode !== undefined) patch.darkMode = !!req.body.darkMode;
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
    const { examId } = req.body;
    if (!examId) return res.status(400).json({ error: 'examId is required.' });
    await users.setTargetExam(req.userId, examId);
    res.json({ user: await users.findById(req.userId) });
  } catch (err) {
    next(err);
  }
});
