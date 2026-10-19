import express from 'express';
import cors from 'cors';
import { authRoutes } from './routes/auth.routes.js';
import { contentRoutes } from './routes/content.routes.js';
import { quizRoutes } from './routes/quiz.routes.js';
import { profileRoutes } from './routes/profile.routes.js';
import { adminRoutes, IMPORT_PATH } from './routes/admin.routes.js';
import { getDb } from './db.js';

export function createApp() {
  const app = express();
  // Do not advertise the framework, and send the headers a JSON API needs
  // without pulling in a package for it.
  app.disable('x-powered-by');
  // Behind a hosting proxy (Render), the socket address is the proxy's, so
  // req.ip would be the same for every learner and the login rate limit would
  // lock them all out together. Trust the proxy's X-Forwarded-For instead.
  // TRUST_PROXY is the number of proxy hops; only production sits behind one.
  if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 1));
  }
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Resource-Policy': 'same-site',
      // Responses carry personal data and answer keys; never cache them.
      'Cache-Control': 'no-store'
    });
    next();
  });

  const origins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.use(cors({ origin: origins.length ? origins : false }));
  // 256kb everywhere except the admin question upload, which carries a whole
  // spreadsheet and sets its own, larger limit on that route.
  const json = express.json({ limit: '256kb' });
  app.use((req, res, next) => (req.path === IMPORT_PATH ? next() : json(req, res, next)));

  app.get('/health', async (_req, res) => {
    try {
      await getDb().command({ ping: 1 });
      res.json({ ok: true });
    } catch (err) {
      res.status(503).json({ ok: false, error: err.codeName ?? err.code ?? err.name });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', contentRoutes);
  app.use('/api/quiz', quizRoutes);
  app.use('/api/me', profileRoutes);
  app.use('/api/admin', adminRoutes);

  app.use((_req, res) => res.status(404).json({ error: 'Not found.' }));

  // Repositories throw with a `status` for anything the learner should see;
  // everything else is logged and reported as a plain 500.
  app.use((err, _req, res, _next) => {
    // Body-parser errors: report them plainly rather than echoing the
    // parser's own text ("Unexpected end of JSON input") back to the client.
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'The request body is not valid JSON.' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'That request is too large.' });
    }
    if (err.status) return res.status(err.status).json({ error: err.message });
    // Mongoose refused the document before it reached the database (a schema
    // rule in src/models/) or could not cast a filter value — the caller's
    // payload, not the server, so 400.
    if (err.name === 'ValidationError' || err.name === 'CastError') {
      return res.status(400).json({ error: 'That data is not in a shape the server accepts.' });
    }
    // 11000 is MongoDB's duplicate-key error — the unique indexes on
    // users.email / users.mobile and on a topic name within a subject.
    if (err.code === 11000) {
      return res.status(409).json({ error: 'That record already exists.' });
    }
    // 121 is a document that failed its collection validator: a bad payload
    // got past the route's checks, so it is the caller's problem, not a 500.
    if (err.code === 121) {
      console.error('Document validation failed:', JSON.stringify(err.errInfo ?? {}, null, 2));
      return res.status(400).json({ error: 'That data is not in a shape the server accepts.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong. Try again.' });
  });

  return app;
}
