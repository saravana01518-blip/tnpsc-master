import { Router } from 'express';
import * as sessions from '../repositories/sessions.js';
import { requireAuth } from '../auth.js';

export const quizRoutes = Router();

quizRoutes.use(requireAuth);

// Start an attempt. Returns the questions in order; for a mock test they come
// back without the answer key (see repositories/questions.js).
quizRoutes.post('/sessions', async (req, res, next) => {
  try {
    const { examId, subjectId, topicId, quizType, questionCount } = req.body;
    if (!examId) return res.status(400).json({ error: 'examId is required.' });
    res.status(201).json(
      await sessions.startSession({
        userId: req.userId,
        examId,
        subjectId: subjectId ?? null,
        topicId: topicId ?? null,
        quizType: quizType || 'PRACTICE',
        questionCount
      })
    );
  } catch (err) {
    next(err);
  }
});

// Record one answer. selectedOptionId null means the learner skipped it.
quizRoutes.post('/sessions/:sessionId/answers', async (req, res, next) => {
  try {
    const { questionId, selectedOptionId } = req.body;
    if (!questionId) return res.status(400).json({ error: 'questionId is required.' });
    res.json(
      await sessions.recordAnswer({
        sessionId: req.params.sessionId,
        userId: req.userId,
        questionId,
        selectedOptionId: selectedOptionId ?? null
      })
    );
  } catch (err) {
    next(err);
  }
});

quizRoutes.post('/sessions/:sessionId/submit', async (req, res, next) => {
  try {
    res.json(
      await sessions.submitSession({
        sessionId: req.params.sessionId,
        userId: req.userId,
        timeTakenSecs: Number(req.body.timeTakenSecs) || 0
      })
    );
  } catch (err) {
    next(err);
  }
});

quizRoutes.get('/sessions/:sessionId/result', async (req, res, next) => {
  try {
    res.json(await sessions.getResult({ sessionId: req.params.sessionId, userId: req.userId }));
  } catch (err) {
    next(err);
  }
});

// Delete one of the learner's own attempts; their stats are rebuilt without it.
quizRoutes.delete('/sessions/:sessionId', async (req, res, next) => {
  try {
    res.json(await sessions.deleteSession({ sessionId: req.params.sessionId, userId: req.userId }));
  } catch (err) {
    next(err);
  }
});

quizRoutes.get('/sessions', async (req, res, next) => {
  try {
    res.json({ attempts: await sessions.recentAttempts(req.userId, req.query.limit) });
  } catch (err) {
    next(err);
  }
});
