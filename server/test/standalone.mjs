/** The same submit path against a STANDALONE mongod, which has no transactions. */
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongod = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongod.getUri();
process.env.MONGODB_DB = 'tnpsc_master';
process.env.JWT_SECRET = 'smoke';
process.env.CORS_ORIGIN = 'http://localhost';

const { connect, close, getDb } = await import('../src/db.js');
const { applySchema } = await import('../db/schema.js');
const { applySeed } = await import('../db/seed.js');
const { createApp } = await import('../src/app.js');

let pass = 0;
const fails = [];
const ok = (n, c, d = '') => { if (c) { pass++; console.log(`  ok   ${n}`); } else { fails.push(n); console.log(`  FAIL ${n} ${d}`); } };

await connect();
const db = getDb();
await applySchema(db);
await applySeed(db);

const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
let token = null;
const api = async (m, p, b) => {
  const res = await fetch(base + p, {
    method: m,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: b === undefined ? undefined : JSON.stringify(b)
  });
  return { status: res.status, json: await res.json().catch(() => null) };
};

let r = await api('POST', '/api/auth/register', {
  fullName: 'Standalone', email: 's@e.co', mobile: '9000000000', password: 'supersecret'
});
ok('register works without transactions', r.status === 201, JSON.stringify(r.json));
token = r.json?.token;

r = await api('POST', '/api/quiz/sessions', { examId: 'g4', questionCount: 2 });
ok('start attempt works', r.status === 201, JSON.stringify(r.json).slice(0, 200));
const s = r.json;
for (const q of s.questions) {
  await api('POST', `/api/quiz/sessions/${s.sessionId}/answers`,
    { questionId: q.id, selectedOptionId: q.opts.find((o) => o.ok).id });
}

r = await api('POST', `/api/quiz/sessions/${s.sessionId}/submit`, { timeTakenSecs: 10 });
ok('submit succeeds on standalone', r.status === 200 && r.json?.correct === 2,
  `${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);

r = await api('GET', '/api/me/stats');
ok('stats still folded in', r.json?.stats?.quizzesDone === 1 && r.json?.stats?.totalCorrect === 2,
  JSON.stringify(r.json?.stats));

// Second submit path: the fallback is now cached, so no retry cost.
r = await api('POST', '/api/quiz/sessions', { examId: 'g4', questionCount: 1 });
const s2 = r.json;
r = await api('POST', `/api/quiz/sessions/${s2.sessionId}/submit`, { timeTakenSecs: 5 });
ok('second submit uses cached fallback', r.status === 200);
r = await api('GET', '/api/me/stats');
ok('streak stays 1 on the same day', r.json?.stats?.streakDays === 1, JSON.stringify(r.json?.stats));
ok('quizzesDone 2', r.json?.stats?.quizzesDone === 2);

console.log(`\n${pass} passed, ${fails.length} failed`);
if (fails.length) console.log('failed:', fails.join(' | '));
server.close();
await close();
await mongod.stop();
process.exit(fails.length ? 1 : 0);
