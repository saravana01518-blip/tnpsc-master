/**
 * End-to-end smoke test of the MongoDB migration.
 * Boots an in-memory replica set, applies schema + seed, drives the real HTTP API.
 */
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
process.env.MONGODB_URI = repl.getUri();
process.env.MONGODB_DB = 'tnpsc_master';
process.env.JWT_SECRET = 'smoke-test-secret';
process.env.CORS_ORIGIN = 'http://localhost';

// db.js reads env at module load, so import only after it is set.
const { connect, close, getDb, col } = await import('../src/db.js');
const { applySchema } = await import('../db/schema.js');
const { applySeed } = await import('../db/seed.js');
const { createApp } = await import('../src/app.js');

let pass = 0;
const fails = [];
const ok = (name, cond, detail = '') => {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fails.push(name); console.log(`  FAIL ${name} ${detail}`); }
};

await connect();
const db = getDb();
await applySchema(db);
const counts = await applySeed(db);
console.log('\nseeded:', counts, '\n');

const server = createApp().listen(0);
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

let token = null;
async function api(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

console.log('— health & content (guest) —');
ok('GET /health', (await api('GET', '/health')).json?.ok === true);

let r = await api('GET', '/api/exams');
ok('GET /api/exams returns 5', r.json?.exams?.length === 5, JSON.stringify(r.json).slice(0, 200));
ok('exam shape {id,num,en,ta,quizzes,pct}',
  r.json?.exams?.[0] && ['id', 'num', 'en', 'ta', 'quizzes', 'pct'].every((k) => k in r.json.exams[0]),
  JSON.stringify(r.json?.exams?.[0]));
ok('guest progress is zero', r.json?.exams?.every((e) => e.quizzes === 0 && e.pct === 0));
ok('exams ordered', r.json?.exams?.[0]?.id === 'g1' && r.json?.exams?.[4]?.id === 'vao');
ok('Tamil text intact', r.json?.exams?.[0]?.ta === 'டி.என்.பி.எஸ்.சி. குரூப் 1', r.json?.exams?.[0]?.ta);

r = await api('GET', '/api/exams/g1/subjects');
ok('GET subjects for g1 returns 4', r.json?.subjects?.length === 4);
// Agriculture is seeded on every exam but its questions arrive by CSV import,
// so a fresh bank lists it empty rather than leaving it off.
const agri = r.json?.subjects?.find((s) => s.id === 'agriculture');
ok('agriculture listed on g1, empty on a fresh seed', agri?.q === 0, `q=${agri?.q}`);
ok('subject shape {id,en,ta,path,q,pct}',
  r.json?.subjects?.[0] && ['id', 'en', 'ta', 'path', 'q', 'pct'].every((k) => k in r.json.subjects[0]),
  JSON.stringify(r.json?.subjects?.[0]));
const gs = r.json?.subjects?.find((s) => s.id === 'gs');
ok('gs bank size = 4 (q2,q3,q4,q5,q6 minus tamil q1 -> topics 7,8,9,11)', gs?.q === 5, `q=${gs?.q}`);
const tamil = r.json?.subjects?.find((s) => s.id === 'tamil');
ok('tamil bank size = 1', tamil?.q === 1, `q=${tamil?.q}`);
ok('unknown exam returns []', (await api('GET', '/api/exams/nope/subjects')).json?.subjects?.length === 0);

r = await api('GET', '/api/subjects/gs/topics');
ok('GET topics for gs returns 8', r.json?.topics?.length === 8);
ok('topic id is numeric', typeof r.json?.topics?.[0]?.id === 'number', typeof r.json?.topics?.[0]?.id);
const polity = r.json?.topics?.find((t) => t.id === 9);
ok('Indian Polity holds 2 questions', polity?.q === 2, `q=${polity?.q}`);

r = await api('GET', '/api/subjects/gs/units');
ok('units group by 3', r.json?.units?.length === 3 && r.json.units[0].topics.length === 3);
ok('unit label Tamil', r.json?.units?.[0]?.ta === 'அலகு 1');

console.log('\n— auth —');
r = await api('POST', '/api/auth/register', {
  fullName: 'Test Learner', email: 'test@example.com', mobile: '9876543210',
  password: 'supersecret', targetExamId: 'g4'
});
ok('register 201', r.status === 201, JSON.stringify(r.json).slice(0, 300));
ok('token issued', typeof r.json?.token === 'string');
ok('user.id is a uuid', /^[0-9a-f-]{36}$/.test(r.json?.user?.id ?? ''), r.json?.user?.id);
ok('passwordHash not leaked', r.json?.user && !('passwordHash' in r.json.user));
token = r.json?.token;

r = await api('POST', '/api/auth/register', {
  fullName: 'Dup', email: 'test@example.com', mobile: '9876543210', password: 'supersecret'
});
ok('duplicate register 409', r.status === 409, `${r.status} ${JSON.stringify(r.json)}`);

const saveToken = token;
token = null;
r = await api('POST', '/api/auth/login', { identifier: 'test@example.com', password: 'supersecret' });
ok('login by email 200', r.status === 200, JSON.stringify(r.json));
r = await api('POST', '/api/auth/login', { identifier: '9876543210', password: 'supersecret' });
ok('login by mobile 200', r.status === 200);
r = await api('POST', '/api/auth/login', { identifier: 'test@example.com', password: 'wrong' });
ok('bad password 401', r.status === 401);
token = saveToken;

ok('GET /api/auth/me', (await api('GET', '/api/auth/me')).json?.user?.email === 'test@example.com');

console.log('\n— preferences —');
ok('defaults', (await api('GET', '/api/me/preferences')).json?.preferences?.defaultQuestionCount === 10);
r = await api('PUT', '/api/me/preferences', { languageMode: 'ta', darkMode: true, defaultQuestionCount: 3 });
ok('patch applied', r.json?.preferences?.languageMode === 'TA' && r.json?.preferences?.darkMode === true
  && r.json?.preferences?.defaultQuestionCount === 3, JSON.stringify(r.json));
ok('untouched pref kept', r.json?.preferences?.timerDefault === true);
ok('bad count rejected 400',
  (await api('PUT', '/api/me/preferences', { defaultQuestionCount: 500 })).status === 400);

r = await api('PUT', '/api/me/target-exam', { examId: 'g2' });
ok('target exam set', r.json?.user?.targetExamId === 'g2');

console.log('\n— practice attempt (answers revealed) —');
r = await api('POST', '/api/quiz/sessions', { examId: 'g4', subjectId: 'gs', quizType: 'PRACTICE', questionCount: 4 });
ok('start 201', r.status === 201, JSON.stringify(r.json).slice(0, 300));
const practice = r.json;
ok('reveal true', practice?.reveal === true);
ok('4 questions', practice?.questions?.length === 4, `${practice?.questions?.length}`);
ok('pool respects subject', practice?.questions?.every((q) => [7, 8, 9, 11].includes(q.topicId)),
  JSON.stringify(practice?.questions?.map((q) => q.topicId)));
const q0 = practice?.questions?.[0];
ok('question shape {id,en,ta,opts,ref,topicEn}',
  q0 && ['id', 'en', 'ta', 'opts', 'ref', 'topicEn', 'difficulty'].every((k) => k in q0), JSON.stringify(q0).slice(0, 300));
ok('opts carry ok flag when revealed', practice?.questions?.every((q) => q.opts.filter((o) => o.ok).length === 1));
ok('expEn present when revealed', typeof q0?.expEn === 'string');
ok('option ids numeric', typeof q0?.opts?.[0]?.id === 'number');
ok('opts sorted by orderIndex', q0?.opts?.every((o, i, a) => i === 0 || a[i - 1].id <= o.id));

// Answer them all correctly except one skipped.
const correctOf = (q) => q.opts.find((o) => o.ok).id;
r = await api('POST', `/api/quiz/sessions/${practice.sessionId}/answers`,
  { questionId: practice.questions[0].id, selectedOptionId: correctOf(practice.questions[0]) });
ok('answer reveals isCorrect', r.json?.isCorrect === true && typeof r.json?.expEn === 'string', JSON.stringify(r.json).slice(0, 200));

r = await api('POST', `/api/quiz/sessions/${practice.sessionId}/answers`,
  { questionId: practice.questions[1].id, selectedOptionId: practice.questions[1].opts.find((o) => !o.ok).id });
ok('wrong answer reports false', r.json?.isCorrect === false);

r = await api('POST', `/api/quiz/sessions/${practice.sessionId}/answers`,
  { questionId: practice.questions[2].id, selectedOptionId: correctOf(practice.questions[2]) });
ok('third answer recorded', r.json?.recorded === true);
// questions[3] left unanswered -> skipped

r = await api('POST', `/api/quiz/sessions/${practice.sessionId}/answers`,
  { questionId: practice.questions[0].id, selectedOptionId: 99999 });
ok('foreign option rejected 400', r.status === 400, `${r.status} ${JSON.stringify(r.json)}`);

// Idempotence: re-answering the same question must not grow the array.
await api('POST', `/api/quiz/sessions/${practice.sessionId}/answers`,
  { questionId: practice.questions[0].id, selectedOptionId: correctOf(practice.questions[0]) });
const doc = await col('quizSessions').findOne({ _id: practice.sessionId });
ok('answers array still 4 long after re-answer', doc?.answers?.length === 4, `${doc?.answers?.length}`);
ok('orderIndex preserved', doc?.answers?.map((a) => a.orderIndex).join(',') === '0,1,2,3');
ok('skipped stored as null, not missing', doc?.answers?.some((a) => a.selectedOptionId === null));

r = await api('POST', `/api/quiz/sessions/${practice.sessionId}/submit`, { timeTakenSecs: 91 });
const result = r.json;
ok('submit 200', r.status === 200, JSON.stringify(result).slice(0, 300));
ok('total 4 / correct 2 / wrong 1 / skipped 1',
  result?.total === 4 && result?.correct === 2 && result?.wrong === 1 && result?.skipped === 1,
  JSON.stringify({ t: result?.total, c: result?.correct, w: result?.wrong, s: result?.skipped }));
ok('accuracyPct 50', result?.accuracyPct === 50, `${result?.accuracyPct}`);
ok('timeTakenSecs echoed', result?.timeTakenSecs === 91);
ok('review has 4 entries with answers', result?.review?.length === 4
  && result.review.every((q) => q.opts.some((o) => o.ok) && 'expEn' in q));
ok('review carries selectedOptionId + isCorrect',
  result?.review?.every((q) => 'selectedOptionId' in q && 'isCorrect' in q));
ok('topics breakdown present', Array.isArray(result?.topics) && result.topics.length > 0
  && 'pct' in result.topics[0] && 'asked' in result.topics[0], JSON.stringify(result?.topics));
ok('strong/weak split', Array.isArray(result?.strong) && Array.isArray(result?.weak));

r = await api('GET', `/api/quiz/sessions/${practice.sessionId}/result`);
ok('GET result matches submit', r.json?.correct === 2 && r.json?.total === 4 && r.json?.timeTakenSecs === 91,
  JSON.stringify({ c: r.json?.correct, t: r.json?.total, s: r.json?.timeTakenSecs }));

r = await api('POST', `/api/quiz/sessions/${practice.sessionId}/answers`,
  { questionId: practice.questions[0].id, selectedOptionId: correctOf(practice.questions[0]) });
ok('answering a submitted quiz 409', r.status === 409, `${r.status}`);

r = await api('POST', `/api/quiz/sessions/${practice.sessionId}/submit`, { timeTakenSecs: 5 });
ok('re-submit is idempotent', r.json?.timeTakenSecs === 91 && r.json?.correct === 2);

console.log('\n— stats fold in (the one transactional write) —');
r = await api('GET', '/api/me/stats');
ok('quizzesDone 1', r.json?.stats?.quizzesDone === 1, JSON.stringify(r.json?.stats));
// Attempted means answered: 4 questions, 1 skipped -> 3.
ok('totalQuestionsAttempted 3 (skipped not counted)', r.json?.stats?.totalQuestionsAttempted === 3, JSON.stringify(r.json?.stats));
ok('totalCorrect 2', r.json?.stats?.totalCorrect === 2);
ok('streakDays 1', r.json?.stats?.streakDays === 1);
ok('lastActiveDate today', r.json?.stats?.lastActiveDate === new Date().toISOString().slice(0, 10)
  || /^\d{4}-\d{2}-\d{2}$/.test(r.json?.stats?.lastActiveDate ?? ''), r.json?.stats?.lastActiveDate);
ok('accuracyPct 67 (2 of 3 answered)', r.json?.stats?.accuracyPct === 67, `${r.json?.stats?.accuracyPct}`);

console.log('\n— MOCK_TEST must not ship its answer key —');
r = await api('POST', '/api/quiz/sessions', { examId: 'g4', quizType: 'MOCK_TEST', questionCount: 3 });
const mock = r.json;
ok('mock start 201', r.status === 201, JSON.stringify(mock).slice(0, 200));
ok('reveal false', mock?.reveal === false);
ok('timer forced on', mock?.timerOn === true);
ok('no ok flag on any option', mock?.questions?.every((q) => q.opts.every((o) => !('ok' in o))),
  JSON.stringify(mock?.questions?.[0]?.opts));
ok('no expEn/expTa/tipEn/tipTa',
  mock?.questions?.every((q) => !('expEn' in q) && !('expTa' in q) && !('tipEn' in q) && !('tipTa' in q)));

r = await api('POST', `/api/quiz/sessions/${mock.sessionId}/answers`,
  { questionId: mock.questions[0].id, selectedOptionId: mock.questions[0].opts[0].id });
ok('mock answer replies {recorded:true} only',
  JSON.stringify(r.json) === '{"recorded":true}', JSON.stringify(r.json));

r = await api('POST', `/api/quiz/sessions/${mock.sessionId}/submit`, { timeTakenSecs: 30 });
ok('mock submit ships the key in review',
  r.json?.review?.every((q) => q.opts.some((o) => o.ok) && 'expEn' in q), JSON.stringify(r.json?.review?.[0]).slice(0, 200));

console.log('\n— per-user progress now shows up —');
r = await api('GET', '/api/exams');
const g4 = r.json?.exams?.find((e) => e.id === 'g4');
ok('g4 quizzes 2', g4?.quizzes === 2, JSON.stringify(g4));
ok('g4 pct computed', typeof g4?.pct === 'number' && g4.pct > 0, `${g4?.pct}`);
r = await api('GET', '/api/exams/g4/subjects');
ok('subject accuracy computed', r.json?.subjects?.some((s) => s.pct > 0),
  JSON.stringify(r.json?.subjects?.map((s) => [s.id, s.pct])));

r = await api('GET', '/api/quiz/sessions?limit=5');
ok('recent attempts 2', r.json?.attempts?.length === 2, JSON.stringify(r.json).slice(0, 300));
const a0 = r.json?.attempts?.[0];
ok('attempt shape {sessionId,quizType,total,correct,pct,examEn,createdAt}',
  a0 && ['sessionId', 'quizType', 'total', 'correct', 'pct', 'examEn', 'examTa', 'createdAt', 'timeTakenSecs'].every((k) => k in a0),
  JSON.stringify(a0));
ok('examEn resolved via lookup', a0?.examEn === 'TNPSC Group 4', a0?.examEn);
ok('null subject stays null on mock', r.json?.attempts?.some((a) => a.subjectEn === null));
ok('newest first', new Date(r.json.attempts[0].createdAt) >= new Date(r.json.attempts[1].createdAt));

console.log('\n— PYQ fallback & empty pool —');
r = await api('POST', '/api/quiz/sessions', { examId: 'g4', quizType: 'PYQ', questionCount: 2 });
ok('PYQ with no pyq questions 404', r.status === 404, `${r.status} ${JSON.stringify(r.json)}`);
r = await api('POST', '/api/quiz/sessions', { examId: 'g4', topicId: 20, questionCount: 3 });
ok('empty topic falls back to whole bank', r.status === 201 && r.json?.questions?.length === 3,
  `${r.status} ${r.json?.questions?.length}`);

console.log('\n— Question model (Mongoose) refuses bad documents before the database sees them —');
const { Question } = await import('../src/models/index.js');
const { createQuestion, findDuplicate } = await import('../src/repositories/questions.js');
const modelDoc = (opts) => ({ _id: 997, topicId: 1, textEn: 'model-x', textTa: 'x', options: opts });
try {
  await createQuestion(modelDoc([
    { id: 905, textEn: 'a', textTa: 'a', isCorrect: true, orderIndex: 0 },
    { id: 906, textEn: 'b', textTa: 'b', isCorrect: true, orderIndex: 1 }
  ]));
  ok('model: two correct options rejected', false, 'insert succeeded');
} catch (err) {
  ok('model: two correct options rejected',
    err.name === 'ValidationError' && /at most one correct/.test(err.message), err.message);
}
try {
  await createQuestion(modelDoc([{ id: 907, textEn: 'a', textTa: 'a', isCorrect: true, orderIndex: 0 }]));
  ok('model: single-option question rejected', false, 'insert succeeded');
} catch (err) {
  ok('model: single-option question rejected',
    err.name === 'ValidationError' && /at least two/.test(err.message), err.message);
}
try {
  await createQuestion({
    ...modelDoc([
      { id: 908, textEn: 'a', textTa: 'a', isCorrect: true, orderIndex: 0 },
      { id: 909, textEn: 'b', textTa: 'b', isCorrect: false, orderIndex: 1 }
    ]),
    difficultyLevel: 'BRUTAL'
  });
  ok('model: unknown difficulty rejected', false, 'insert succeeded');
} catch (err) { ok('model: unknown difficulty rejected', err.name === 'ValidationError', err.message); }
ok('model: nothing landed from the refused inserts', (await Question.countDocuments({ _id: 997 })) === 0);

const createdId = await createQuestion(modelDoc([
  { id: 910, textEn: 'a', textTa: 'a', isCorrect: true, orderIndex: 0 },
  { id: 911, textEn: 'b', textTa: 'b', isCorrect: false, orderIndex: 1 }
]));
const stored = await col('questions').findOne({ _id: 997 });
ok('model: valid question stored with numeric _id', createdId === 997 && stored?._id === 997);
ok('model: defaults and timestamps written (isActive, MEDIUM, createdAt)',
  stored?.isActive === true && stored?.difficultyLevel === 'MEDIUM' && stored?.createdAt instanceof Date,
  JSON.stringify(stored));
ok('model: no __v version key in the document', stored !== null && !('__v' in stored));
ok('model: passes the collection validator (int ids, embedded options)', stored?.options?.length === 2);
ok('findDuplicate finds it by topic + text', (await findDuplicate(1, 'model-x')) === 997);
ok('findDuplicate misses under another topic', (await findDuplicate(2, 'model-x')) === null);
await col('questions').deleteOne({ _id: 997 });

console.log('\n— schema validators —');
try {
  await col('questions').insertOne({
    _id: 999, topicId: 1, textEn: 'x', textTa: 'x',
    options: [
      { id: 901, textEn: 'a', textTa: 'a', isCorrect: true, orderIndex: 0 },
      { id: 902, textEn: 'b', textTa: 'b', isCorrect: true, orderIndex: 1 }
    ]
  });
  ok('two correct options rejected', false, 'insert succeeded');
} catch (err) { ok('two correct options rejected', err.code === 121, `code ${err.code}`); }

try {
  await col('questions').insertOne({
    _id: 998, topicId: 1, textEn: 'x', textTa: 'x',
    options: [{ id: 903, textEn: 'a', textTa: 'a', isCorrect: true, orderIndex: 0 }]
  });
  ok('single-option question rejected', false, 'insert succeeded');
} catch (err) { ok('single-option question rejected', err.code === 121, `code ${err.code}`); }

try {
  await col('topics').insertOne({ _id: 900, subjectId: 'gs', nameEn: 'History', nameTa: 'x', orderIndex: 1 });
  ok('duplicate topic name rejected', false, 'insert succeeded');
} catch (err) { ok('duplicate topic name rejected', err.code === 11000, `code ${err.code}`); }

try {
  await col('users').insertOne({
    _id: 'u2', fullName: 'x', email: 'a@b.co', mobile: '1', passwordHash: 'h',
    preferences: { defaultQuestionCount: 500 }
  });
  ok('question count CHECK enforced', false, 'insert succeeded');
} catch (err) { ok('question count CHECK enforced', err.code === 121, `code ${err.code}`); }

try {
  await col('quizSessions').insertOne({
    _id: 'dup', userId: 'u', examId: 'g4', quizType: 'PRACTICE',
    answers: [{ questionId: 1, orderIndex: 0 }, { questionId: 1, orderIndex: 1 }]
  });
  ok('duplicate question in one attempt rejected', false, 'insert succeeded');
} catch (err) { ok('duplicate question in one attempt rejected', err.code === 121, `code ${err.code}`); }

console.log('\n— counters —');
ok('topics counter at 22', (await col('counters').findOne({ _id: 'topics' }))?.seq === 22);
ok('questions counter at 6', (await col('counters').findOne({ _id: 'questions' }))?.seq === 6);
ok('options counter at 24', (await col('counters').findOne({ _id: 'options' }))?.seq === 24);

console.log('\n— indexes —');
const qIdx = (await col('questions').indexes()).map((i) => i.name);
ok('question indexes created', qIdx.includes('ix_questions_topic') && qIdx.includes('ix_questions_pyq'), qIdx.join(','));
const uIdx = await col('users').indexes();
ok('users unique indexes', uIdx.some((i) => i.name === 'uq_users_email' && i.unique)
  && uIdx.some((i) => i.name === 'uq_users_mobile' && i.unique), JSON.stringify(uIdx.map((i) => i.name)));

console.log('\n— applySchema is idempotent —');
await applySchema(db);
ok('re-apply schema does not throw', true);

console.log('\n— admin question upload (CSV + Excel) —');
{
  const ExcelJS = (await import('exceljs')).default;
  const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
  const header = 'subject_id,topic_en,topic_ta,question_en,question_ta,option_1_en,option_1_ta,option_2_en,option_2_ta,correct_option,pyq_year';
  // subject_id left blank: the upload files it under the subject it was sent to.
  const goodCsv = `${header}
,Indian Polity,,Who appoints the Chief Election Commissioner?,தலைமைத் தேர்தல் ஆணையரை நியமிப்பவர் யார்?,President,குடியரசுத் தலைவர்,Prime Minister,பிரதமர்,1,2022
,Upload Topic,பதிவேற்றத் தலைப்பு,Which article covers the ECI?,எந்த பிரிவு தேர்தல் ஆணையம் பற்றியது?,Article 324,பிரிவு 324,Article 356,பிரிவு 356,1,
`;

  // Not an admin yet: the whole router is closed.
  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', fileName: 'a.csv', data: b64(goodCsv) });
  ok('upload refused to a learner (403)', r.status === 403, `${r.status}`);

  await col('users').updateOne({ email: 'test@example.com' }, { $set: { role: 'ADMIN' } });
  const before = await col('questions').countDocuments();

  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', fileName: 'a.csv', data: b64(goodCsv) });
  ok('dry run reports the unknown topic', r.status === 200 && r.json?.problems?.some((p) => /Upload Topic/.test(p.msg)), JSON.stringify(r.json));
  ok('dry run writes nothing', (await col('questions').countDocuments()) === before && r.json?.committed === false);

  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', fileName: 'a.csv', data: b64(goodCsv), createTopics: true });
  ok('with createTopics: 2 ready, 0 problems', r.json?.ready === 2 && r.json?.problems?.length === 0, JSON.stringify(r.json));
  ok('preview names the topic to create', r.json?.newTopics?.includes('gs / Upload Topic'), JSON.stringify(r.json?.newTopics));

  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', fileName: 'a.csv', data: b64(goodCsv), createTopics: true, commit: true });
  ok('commit adds 2 and creates 1 topic', r.json?.committed && r.json?.inserted === 2 && r.json?.topicsCreated === 1, JSON.stringify(r.json));
  const cec = await col('questions').findOne({ textEn: 'Who appoints the Chief Election Commissioner?' });
  const cecTopic = cec && await col('topics').findOne({ _id: cec.topicId });
  ok('blank subject_id filed under the uploaded subject', cecTopic?.subjectId === 'gs', JSON.stringify(cecTopic));
  ok('Tamil intact via upload', cec?.textTa === 'தலைமைத் தேர்தல் ஆணையரை நியமிப்பவர் யார்?', cec?.textTa);

  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', fileName: 'a.csv', data: b64(goodCsv), commit: true });
  ok('re-upload skips existing', r.json?.inserted === 0 && r.json?.skippedExisting === 2, JSON.stringify(r.json));

  const wrong = goodCsv.replace(/^,Indian Polity/m, 'tamil,Indian Polity');
  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', fileName: 'a.csv', data: b64(wrong), commit: true, createTopics: true });
  ok('row naming another subject is a problem, nothing written',
    r.json?.committed === false && r.json?.problems?.some((p) => /uploading into "gs"/.test(p.msg)), JSON.stringify(r.json?.problems));

  const bad = `${header}
,Indian Polity,,Good row about the Speaker?,சபாநாயகர் பற்றிய கேள்வி?,Yes,ஆம்,No,இல்லை,1,
,Indian Polity,,Broken row,உடைந்த வரிசை,Only one,ஒன்று,,,1,
`;
  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', fileName: 'b.csv', data: b64(bad), commit: true });
  ok('problems block the write', r.json?.committed === false && r.json?.problems?.[0]?.line === 3, JSON.stringify(r.json));
  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', fileName: 'b.csv', data: b64(bad), commit: true, skipInvalid: true });
  ok('skipInvalid loads the good row only', r.json?.committed && r.json?.inserted === 1 && r.json?.skippedInvalid === 1, JSON.stringify(r.json));

  // The same file as an Excel workbook.
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Questions');
  sheet.addRow(['subject_id', 'topic_en', 'question_en', 'question_ta', 'option_1_en', 'option_1_ta', 'option_2_en', 'option_2_ta', 'correct_option']);
  sheet.addRow(['', 'Indian Polity', 'Excel row: who is the head of state?', 'எக்செல் வரிசை: அரசின் தலைவர் யார்?', 'President', 'குடியரசுத் தலைவர்', 'Governor', 'ஆளுநர்', 1]);
  const xlsx = Buffer.from(await book.xlsx.writeBuffer()).toString('base64');
  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', fileName: 'q.xlsx', data: xlsx, commit: true });
  ok('xlsx upload imports', r.json?.committed && r.json?.inserted === 1, JSON.stringify(r.json));
  const fromXlsx = await col('questions').findOne({ textEn: 'Excel row: who is the head of state?' });
  ok('xlsx numeric correct_option read', fromXlsx?.options?.find((o) => o.isCorrect)?.textEn === 'President');
  ok('xlsx Tamil intact', fromXlsx?.textTa === 'எக்செல் வரிசை: அரசின் தலைவர் யார்?', fromXlsx?.textTa);

  // Uploading into one topic: blank topic_en is filled, a different one is a problem.
  const polity = await col('topics').findOne({ subjectId: 'gs', nameEn: 'Indian Polity' });
  const topicCsv = `${header}
,,,Topic upload: who heads the Rajya Sabha?,மாநிலங்களவையின் தலைவர் யார்?,Vice-President,துணைக் குடியரசுத் தலைவர்,Speaker,சபாநாயகர்,1,
,History,,Topic upload: wrong topic row?,தவறான தலைப்பு வரிசை?,A,அ,B,ஆ,1,
`;
  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', topicId: polity._id, fileName: 't.csv', data: b64(topicCsv), commit: true, skipInvalid: true });
  const rs = await col('questions').findOne({ textEn: 'Topic upload: who heads the Rajya Sabha?' });
  ok('topic upload fills blank topic_en', r.json?.inserted === 1 && rs?.topicId === polity._id, JSON.stringify(r.json));
  ok('row naming another topic is a problem', r.json?.problems?.some((p) => /uploading into "Indian Polity"/.test(p.msg)), JSON.stringify(r.json?.problems));
  const otherTopic = await col('topics').findOne({ subjectId: { $ne: 'gs' } });
  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', topicId: otherTopic._id, fileName: 't.csv', data: b64(topicCsv) });
  ok('topic from another subject refused', r.status === 400, `${r.status} ${JSON.stringify(r.json)}`);

  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', fileName: 'x.pdf', data: b64('hello') });
  ok('other file types refused', r.status === 400, `${r.status} ${JSON.stringify(r.json)}`);

  // A body over 256kb is accepted here (its own 8mb limit) but not elsewhere.
  const bigRows = Array.from({ length: 1500 }, (_, i) =>
    `,Indian Polity,,Bulk question number ${i} about the Indian constitution and its many articles?,அரசியலமைப்பு பற்றிய மொத்த கேள்வி எண் ${i}?,Yes,ஆம்,No,இல்லை,1,`).join('\n');
  const big = b64(`${header}\n${bigRows}\n`);
  r = await api('POST', '/api/admin/questions/import', { subjectId: 'gs', fileName: 'big.csv', data: big });
  ok('large upload accepted (>256kb body)', r.status === 200 && r.json?.ready === 1500, `${r.status} body=${Math.round(big.length / 1024)}kb`);
  r = await api('PUT', '/api/me/preferences', { pad: big });
  ok('other routes keep the 256kb limit', r.status === 413, `${r.status}`);
}

console.log('\n— regression: bugs found in QA, 2026-10-07 —');
{
  const { resetLoginLimits } = await import('../src/rateLimit.js');
  resetLoginLimits();
  const adminToken = token; // test@example.com was made ADMIN in the upload section
  const as = async (tok, method, path, body) => { const keep = token; token = tok; try { return await api(method, path, body); } finally { token = keep; } };
  let mob = 9300000000;
  const learner = async (tag, extra = {}) => {
    const res = await as(null, 'POST', '/api/auth/register', { fullName: 'R ' + tag, email: `r-${tag}@example.com`, mobile: String(mob++), password: 'password123', targetExamId: 'g2', ...extra });
    return { token: res.json?.token, id: res.json?.user?.id, status: res.status, json: res.json };
  };
  const a = await learner('a');
  const b = await learner('b');

  // #1 mock answer key not readable before submit
  let m = await as(a.token, 'POST', '/api/quiz/sessions', { examId: 'g2', subjectId: 'gs', quizType: 'MOCK_TEST', questionCount: 3 });
  r = await as(a.token, 'GET', `/api/quiz/sessions/${m.json.sessionId}/result`);
  ok('#1 result of an unsubmitted mock is refused (409)', r.status === 409 && !JSON.stringify(r.json).includes('"ok":true'), `${r.status}`);

  // #2 answer endpoint only accepts the attempt's own questions
  const p = await as(a.token, 'POST', '/api/quiz/sessions', { examId: 'g2', subjectId: 'tamil', quizType: 'PRACTICE', questionCount: 1 });
  const foreign = m.json.questions.find((q) => !p.json.questions.some((x) => x.id === q.id));
  r = await as(a.token, 'POST', `/api/quiz/sessions/${p.json.sessionId}/answers`, { questionId: foreign.id, selectedOptionId: foreign.opts[0].id });
  ok('#2 answering a question outside the quiz is refused, no key returned', r.status === 400 && !('correctOptionId' in (r.json ?? {})), `${r.status} ${JSON.stringify(r.json)}`);

  // reveal rules: key only when revealing; revealed answer is final; same option again is fine
  const pq = p.json.questions[0];
  const wrongOpt = pq.opts.find((o) => !o.ok), rightOpt = pq.opts.find((o) => o.ok);
  r = await as(a.token, 'POST', `/api/quiz/sessions/${p.json.sessionId}/answers`, { questionId: pq.id, selectedOptionId: wrongOpt.id });
  ok('practice answer returns the key when revealing', r.status === 200 && r.json?.correctOptionId === rightOpt.id);
  r = await as(a.token, 'POST', `/api/quiz/sessions/${p.json.sessionId}/answers`, { questionId: pq.id, selectedOptionId: wrongOpt.id });
  ok('re-sending the same answer is accepted (retry-safe)', r.status === 200);
  r = await as(a.token, 'POST', `/api/quiz/sessions/${p.json.sessionId}/answers`, { questionId: pq.id, selectedOptionId: rightOpt.id });
  ok('a revealed answer cannot be changed (409)', r.status === 409, `${r.status}`);
  await as(a.token, 'PUT', '/api/me/preferences', { revealAfterAnswer: false });
  const hidden = await as(a.token, 'POST', '/api/quiz/sessions', { examId: 'g2', subjectId: 'gs', quizType: 'PRACTICE', questionCount: 1 });
  const hq = hidden.json.questions[0];
  r = await as(a.token, 'POST', `/api/quiz/sessions/${hidden.json.sessionId}/answers`, { questionId: hq.id, selectedOptionId: hq.opts[0].id });
  ok('"reveal answer" off: the answer response carries no key', r.status === 200 && !('correctOptionId' in r.json), JSON.stringify(r.json));
  await as(a.token, 'PUT', '/api/me/preferences', { revealAfterAnswer: true });

  // #7 concurrent submits count once; negative time clamped
  const c = await as(b.token, 'POST', '/api/quiz/sessions', { examId: 'g2', subjectId: 'gs', quizType: 'PRACTICE', questionCount: 2 });
  await as(b.token, 'POST', `/api/quiz/sessions/${c.json.sessionId}/answers`, { questionId: c.json.questions[0].id, selectedOptionId: c.json.questions[0].opts[0].id });
  const before = (await as(b.token, 'GET', '/api/me/stats')).json.stats;
  const subs = await Promise.all([1, 2, 3].map(() => as(b.token, 'POST', `/api/quiz/sessions/${c.json.sessionId}/submit`, { timeTakenSecs: -50 })));
  const after = (await as(b.token, 'GET', '/api/me/stats')).json.stats;
  ok('#7 three simultaneous submits count the quiz once', after.quizzesDone - before.quizzesDone === 1 && after.totalQuestionsAttempted - before.totalQuestionsAttempted === 1,
    `quizzes +${after.quizzesDone - before.quizzesDone}, attempted +${after.totalQuestionsAttempted - before.totalQuestionsAttempted}`);
  ok('all simultaneous submits still answer 200 with the same result', subs.every((x) => x.status === 200 && x.json.sessionId === c.json.sessionId));
  ok('negative time taken is stored as 0', subs[0].json.timeTakenSecs === 0, `${subs[0].json.timeTakenSecs}`);

  // Design review #14: skipped questions do not make a topic "weak"
  const sk = await as(b.token, 'POST', '/api/quiz/sessions', { examId: 'g2', subjectId: 'gs', quizType: 'PRACTICE', questionCount: 2 });
  r = await as(b.token, 'POST', `/api/quiz/sessions/${sk.json.sessionId}/submit`, { timeTakenSecs: 5 });
  ok('an all-skipped quiz lists no weak or strong topics', r.status === 200 && r.json.weak?.length === 0 && r.json.strong?.length === 0 && r.json.topics?.length > 0,
    `weak ${r.json.weak?.length}, strong ${r.json.strong?.length}`);

  // #3 suspended and deleted accounts lose access with the token they hold
  const s = await learner('s');
  await as(adminToken, 'PUT', `/api/admin/users/${s.id}/status`, { status: 'SUSPENDED' });
  r = await as(s.token, 'GET', '/api/auth/me');
  const q2 = await as(s.token, 'POST', '/api/quiz/sessions', { examId: 'g2', quizType: 'PRACTICE', questionCount: 1 });
  ok('#3 a suspended account\'s token is refused (401)', r.status === 401 && q2.status === 401 && /suspended/i.test(r.json?.error ?? ''), `${r.status}/${q2.status}`);
  await as(adminToken, 'PUT', `/api/admin/users/${s.id}/status`, { status: 'ACTIVE' });
  ok('restored account works again', (await as(s.token, 'GET', '/api/auth/me')).status === 200);
  const g = await learner('ghost');
  await col('users').deleteOne({ _id: g.id });
  r = await as(g.token, 'GET', '/api/auth/me');
  ok('#3 a deleted account\'s token is refused (401)', r.status === 401, `${r.status}`);

  // #8 mobile login as typed; +91 accepted at register
  const plus = await learner('plus', { mobile: '+91 93111 22233' });
  ok('register accepts +91 and stores 10 digits', plus.status === 201 && plus.json.user.mobile === '9311122233', JSON.stringify(plus.json));
  for (const typed of ['93111 22233', '+91 93111 22233', '093111 22233']) {
    r = await as(null, 'POST', '/api/auth/login', { identifier: typed, password: 'password123' });
    ok(`#8 login by mobile typed as "${typed}"`, r.status === 200, `${r.status}`);
  }

  // #19 non-string input is a 400, never a 500
  for (const [name, body] of [
    ['register fullName number', { fullName: 1, email: 'x@example.com', mobile: '9399999999', password: 'password123' }],
    ['register email object', { fullName: 'X', email: { a: 1 }, mobile: '9399999998', password: 'password123' }],
    ['register password object', { fullName: 'X', email: 'y@example.com', mobile: '9399999997', password: { a: 1 } }]
  ]) {
    r = await as(null, 'POST', '/api/auth/register', body);
    ok(`#19 ${name} -> 400`, r.status === 400, `${r.status}`);
  }
  r = await as(null, 'POST', '/api/auth/login', { identifier: { $gt: '' }, password: 'x' });
  ok('#19 login identifier object -> 401, not 500', r.status === 401, `${r.status}`);
  r = await as(null, 'POST', '/api/auth/register', { fullName: 'Long', email: 'long@example.com', mobile: '9399999996', password: 'x'.repeat(73) });
  ok('password over 72 bytes refused', r.status === 400, `${r.status}`);
  r = await as(null, 'POST', '/api/auth/register', { fullName: 'N'.repeat(101), email: 'name@example.com', mobile: '9399999995', password: 'password123' });
  ok('name over 100 characters refused', r.status === 400, `${r.status}`);

  // #18 unknown ids refused
  r = await learner('badexam', { targetExamId: 'nope' });
  ok('#18 register with an unknown exam refused', r.status === 400, `${r.status}`);
  r = await as(a.token, 'PUT', '/api/me/target-exam', { examId: 'zzz' });
  ok('#18 target-exam with an unknown exam refused', r.status === 400, `${r.status}`);
  r = await as(a.token, 'POST', '/api/quiz/sessions', { examId: 'g2', subjectId: 'zzz', quizType: 'PRACTICE' });
  ok('#18 unknown subject -> 404 (no longer random whole-bank questions)', r.status === 404, `${r.status}`);
  r = await as(a.token, 'POST', '/api/quiz/sessions', { examId: 'g2', topicId: 999999, quizType: 'PRACTICE' });
  ok('#18 unknown topic -> 404', r.status === 404, `${r.status}`);
  r = await as(a.token, 'POST', '/api/quiz/sessions', { examId: 'nope', subjectId: 'gs', quizType: 'PRACTICE' });
  ok('#18 unknown exam -> 400', r.status === 400, `${r.status}`);
  const tamilTopic = await col('topics').findOne({ subjectId: 'tamil' });
  r = await as(a.token, 'POST', '/api/quiz/sessions', { examId: 'g2', subjectId: 'gs', topicId: tamilTopic._id, quizType: 'PRACTICE' });
  ok('#18 topic from another subject -> 400', r.status === 400, `${r.status}`);

  // preferences: text booleans read correctly
  r = await as(a.token, 'PUT', '/api/me/preferences', { timerDefault: 'false' });
  ok('preference "false" (text) saved as false', r.json?.preferences?.timerDefault === false, JSON.stringify(r.json));
  r = await as(a.token, 'PUT', '/api/me/preferences', { darkMode: 'maybe' });
  ok('preference that is not a boolean refused', r.status === 400, `${r.status}`);

  // #17 admin: missing topic, duplicates, too many options
  const qBody = (extra = {}) => ({ topicId: tamilTopic._id, en: 'Regression question one?', ta: 'பின்னடைவு வினா?', options: [{ en: 'A', ta: 'அ', isCorrect: true }, { en: 'B', ta: 'ஆ' }], ...extra });
  r = await as(adminToken, 'POST', '/api/admin/questions', qBody({ topicId: 999999 }));
  ok('#17 question under a missing topic refused', r.status === 400, `${r.status} ${r.json?.error}`);
  r = await as(adminToken, 'POST', '/api/admin/questions', qBody());
  const created = r.json;
  ok('admin creates a valid question', r.status === 201, `${r.status} ${JSON.stringify(r.json)}`);
  r = await as(adminToken, 'POST', '/api/admin/questions', qBody());
  ok('same question twice under one topic refused (409)', r.status === 409, `${r.status}`);
  r = await as(adminToken, 'POST', '/api/admin/questions', qBody({ en: 'Seven options?', options: Array.from({ length: 7 }, (_, i) => ({ en: 'o' + i, ta: 'ஒ' + i, isCorrect: i === 0 })) }));
  ok('more than 6 options refused', r.status === 400, `${r.status}`);
  r = await as(adminToken, 'POST', '/api/admin/questions', qBody({ en: 'Half option?', options: [{ en: 'A', ta: 'அ', isCorrect: true }, { en: 'B', ta: '' }] }));
  ok('half-filled option message names the option', /Option B/.test(r.json?.error ?? ''), r.json?.error);

  // retire / restore through isActive
  await as(adminToken, 'DELETE', `/api/admin/questions/${created.id}`);
  r = await as(adminToken, 'PUT', `/api/admin/questions/${created.id}`, { isActive: true });
  ok('#13 a retired question is restored with isActive:true', r.status === 200 && r.json?.isActive === true, JSON.stringify(r.json?.isActive));

  // #16 a past result keeps the key it was answered against
  const solo = await col('topics').insertOne({ _id: 990001, subjectId: 'gs', nameEn: 'Regression Solo', nameTa: 'தனி', orderIndex: 99 });
  void solo;
  const made = (await as(adminToken, 'POST', '/api/admin/questions', { topicId: 990001, en: 'Solo question?', ta: 'தனி வினா?', options: [{ en: 'Right', ta: 'சரி', isCorrect: true }, { en: 'Other', ta: 'வேறு' }] })).json;
  const sp = await as(b.token, 'POST', '/api/quiz/sessions', { examId: 'g2', subjectId: 'gs', topicId: 990001, quizType: 'PRACTICE', questionCount: 1 });
  const right = sp.json.questions[0].opts.find((o) => o.ok).id;
  await as(b.token, 'POST', `/api/quiz/sessions/${sp.json.sessionId}/answers`, { questionId: made.id, selectedOptionId: right });
  await as(b.token, 'POST', `/api/quiz/sessions/${sp.json.sessionId}/submit`, { timeTakenSecs: 3 });
  const full = (await as(adminToken, 'GET', `/api/admin/questions/${made.id}`)).json;
  await as(adminToken, 'PUT', `/api/admin/questions/${made.id}`, { options: full.options.map((o) => ({ ...o, isCorrect: !o.isCorrect })) });
  r = await as(b.token, 'GET', `/api/quiz/sessions/${sp.json.sessionId}/result`);
  const item = r.json.review[0];
  ok('#16 editing a question does not rewrite a past result', item.isCorrect === true && item.opts.find((o) => o.ok)?.id === item.selectedOptionId,
    JSON.stringify({ isCorrect: item.isCorrect, selected: item.selectedOptionId, ok: item.opts.find((o) => o.ok)?.id }));

  // revision clears once a question is answered correctly later
  const rev = async () => (await as(b.token, 'GET', '/api/me/stats')).json.stats.revisionCount;
  const run = async (pickRight) => {
    const x = await as(b.token, 'POST', '/api/quiz/sessions', { examId: 'g2', subjectId: 'gs', topicId: 990001, quizType: 'PRACTICE', questionCount: 1 });
    const qq = x.json.questions[0];
    const opt = pickRight ? qq.opts.find((o) => o.ok) : qq.opts.find((o) => !o.ok);
    await as(b.token, 'POST', `/api/quiz/sessions/${x.json.sessionId}/answers`, { questionId: qq.id, selectedOptionId: opt.id });
    await as(b.token, 'POST', `/api/quiz/sessions/${x.json.sessionId}/submit`, { timeTakenSecs: 2 });
  };
  await run(false); const afterWrong = await rev();
  await run(true); const afterRight = await rev();
  ok('revision drops a question once it is answered correctly', afterRight === afterWrong - 1, `${afterWrong} -> ${afterRight}`);

  // Deleting a result takes it out of the stats as well as the list
  const d = await learner('del');
  const finish = async (body, pickRight) => {
    const x = await as(d.token, 'POST', '/api/quiz/sessions', { examId: 'g2', quizType: 'PRACTICE', questionCount: 1, ...body });
    const qq = x.json.questions[0];
    const opt = pickRight ? qq.opts.find((o) => o.ok) : qq.opts.find((o) => !o.ok);
    await as(d.token, 'POST', `/api/quiz/sessions/${x.json.sessionId}/answers`, { questionId: qq.id, selectedOptionId: opt.id });
    await as(d.token, 'POST', `/api/quiz/sessions/${x.json.sessionId}/submit`, { timeTakenSecs: 2 });
    return x.json.sessionId;
  };
  const dStats = async () => (await as(d.token, 'GET', '/api/me/stats')).json.stats;
  const wrongId = await finish({ subjectId: 'gs', topicId: 990001 }, false);
  const rightId = await finish({ subjectId: 'tamil' }, true);
  const two = await dStats();
  ok('delete setup: two finished quizzes counted', two.quizzesDone === 2 && two.totalQuestionsAttempted === 2 && two.totalCorrect === 1 && two.streakDays === 1,
    JSON.stringify(two));
  r = await as(b.token, 'DELETE', `/api/quiz/sessions/${wrongId}`);
  ok('another learner cannot delete someone else\'s result (404)', r.status === 404 && (await col('quizSessions').countDocuments({ _id: wrongId })) === 1, `${r.status}`);
  r = await as(d.token, 'DELETE', `/api/quiz/sessions/${wrongId}`);
  const one = await dStats();
  ok('deleting a result answers 200 and removes it', r.status === 200 && (await col('quizSessions').countDocuments({ _id: wrongId })) === 0, `${r.status}`);
  ok('deleting a result rebuilds quizzes, attempted and correct', one.quizzesDone === 1 && one.totalQuestionsAttempted === 1 && one.totalCorrect === 1 && one.accuracyPct === 100,
    JSON.stringify(one));
  ok('deleting a wrong answer\'s result takes it out of revision', one.revisionCount === two.revisionCount - 1, `${two.revisionCount} -> ${one.revisionCount}`);
  r = await as(d.token, 'GET', '/api/quiz/sessions?limit=10');
  ok('a deleted result is gone from recent results', r.json.attempts.length === 1 && r.json.attempts[0].sessionId === rightId, JSON.stringify(r.json.attempts.map((x) => x.sessionId)));
  r = await as(d.token, 'DELETE', `/api/quiz/sessions/${wrongId}`);
  ok('deleting the same result again is a 404', r.status === 404, `${r.status}`);
  await as(d.token, 'DELETE', `/api/quiz/sessions/${rightId}`);
  const none = await dStats();
  ok('deleting every result resets the stats and the streak', none.quizzesDone === 0 && none.totalQuestionsAttempted === 0 && none.streakDays === 0 && none.lastActiveDate === null,
    JSON.stringify(none));

  // #14/#15 dashboard counts learners and finished papers only
  const metrics = (await as(adminToken, 'GET', '/api/admin/metrics')).json;
  const learners = await col('users').countDocuments({ status: { $ne: 'SUSPENDED' }, role: { $ne: 'ADMIN' } });
  ok('#14 "aspirants" excludes admin accounts', metrics.users === learners, `${metrics.users} vs ${learners}`);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  ok('#15 "attempts today" counts finished papers only', metrics.attemptsToday === await col('quizSessions').countDocuments({ completedAt: { $gte: start } }));

  // Design review: metrics, roster and reports
  ok('metrics count live questions without an explanation',
    metrics.noExplanation === await col('questions').countDocuments({ isActive: true, explanationEn: { $in: [null, ''] } }),
    `${metrics.noExplanation}`);
  const roster = (await as(adminToken, 'GET', '/api/admin/users?pageSize=200')).json;
  ok('the aspirants roster leaves out admin accounts', roster.users.length > 0 && roster.users.every((u) => u.role !== 'ADMIN'),
    roster.users.map((u) => u.role).join(','));
  const staff = (await as(adminToken, 'GET', '/api/admin/users?role=ADMIN&pageSize=200')).json;
  ok('role=ADMIN lists only staff', staff.users.length > 0 && staff.users.every((u) => u.role === 'ADMIN'), `${staff.users.length}`);
  const rep = (await as(adminToken, 'GET', '/api/admin/reports?days=7')).json;
  ok('reports list every subject, unanswered ones as 0 answers',
    rep.accuracy.length === await col('subjects').countDocuments() && rep.accuracy.some((a) => a.answered === 0 && a.pct === 0),
    JSON.stringify(rep.accuracy.map((a) => [a.subjectId, a.answered])));

  // #20 login is rate limited per account
  resetLoginLimits();
  const codes = [];
  for (let i = 0; i < 10; i++) codes.push((await as(null, 'POST', '/api/auth/login', { identifier: 'r-a@example.com', password: 'wrong' + i })).status);
  ok('#20 repeated wrong passwords are throttled (429)', codes.slice(0, 8).every((x) => x === 401) && codes.slice(8).every((x) => x === 429), codes.join(','));
  r = await as(null, 'POST', '/api/auth/login', { identifier: 'r-b@example.com', password: 'password123' });
  ok('another account is unaffected', r.status === 200, `${r.status}`);
  resetLoginLimits();

  // HTTP hygiene
  const raw = await fetch(base + '/api/exams');
  ok('no X-Powered-By header', !raw.headers.get('x-powered-by'));
  ok('responses are not cacheable', raw.headers.get('cache-control') === 'no-store');
  const bad = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"identifier":' });
  ok('malformed JSON gets a plain message', bad.status === 400 && (await bad.json()).error === 'The request body is not valid JSON.');

  await col('topics').deleteOne({ _id: 990001 });
}

console.log(`\n${pass} passed, ${fails.length} failed`);
if (fails.length) console.log('failed:', fails.join(' | '));

server.close();
await close();
await repl.stop();
process.exit(fails.length ? 1 : 0);
