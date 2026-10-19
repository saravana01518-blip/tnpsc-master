import { Router } from 'express';
import * as content from '../repositories/content.js';
import { optionalAuth } from '../auth.js';

export const contentRoutes = Router();

// Content is readable without an account; the progress figures on each card
// are simply zero for a guest.
contentRoutes.use(optionalAuth);

contentRoutes.get('/exams', async (req, res, next) => {
  try {
    res.json({ exams: await content.listExams(req.userId ?? null) });
  } catch (err) {
    next(err);
  }
});

contentRoutes.get('/exams/:examId/subjects', async (req, res, next) => {
  try {
    const subjects = await content.listSubjectsForExam(req.params.examId, req.userId ?? null);
    res.json({ subjects });
  } catch (err) {
    next(err);
  }
});

contentRoutes.get('/subjects/:subjectId/topics', async (req, res, next) => {
  try {
    res.json({ topics: await content.listTopicsForSubject(req.params.subjectId) });
  } catch (err) {
    next(err);
  }
});

contentRoutes.get('/subjects/:subjectId/units', async (req, res, next) => {
  try {
    res.json({ units: await content.listUnitsForSubject(req.params.subjectId) });
  } catch (err) {
    next(err);
  }
});
