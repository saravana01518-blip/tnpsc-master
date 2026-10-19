/** Exercises scripts/reset-db.js and scripts/import-questions.js against a live mongod. */
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import { MongoClient } from 'mongodb';

const repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const uri = repl.getUri();
const env = { ...process.env, MONGODB_URI: uri, MONGODB_DB: 'tnpsc_master', JWT_SECRET: 'x' };

let pass = 0;
const fails = [];
const ok = (n, c, d = '') => { if (c) { pass++; console.log(`  ok   ${n}`); } else { fails.push(n); console.log(`  FAIL ${n} ${d}`); } };
const run = (args) => execFileSync(process.execPath, args, { env, encoding: 'utf8', stdio: 'pipe' });

const client = await new MongoClient(uri).connect();
const db = client.db('tnpsc_master');

console.log('— reset-db.js —');
let out = run(['scripts/reset-db.js']);
ok('reset reports seed counts', /questions: 6/.test(out), out.trim().split('\n').pop());
ok('questions seeded', (await db.collection('questions').countDocuments()) === 6);
ok('options embedded', (await db.collection('questions').findOne({ _id: 1 }))?.options?.length === 4);

out = run(['scripts/reset-db.js']);
ok('reset is re-runnable', /questions: 6/.test(out));
ok('no duplicates after second reset', (await db.collection('questions').countDocuments()) === 6);

console.log('\n— import-questions.js —');
const csv = `subject_id,topic_en,topic_ta,difficulty,question_en,question_ta,option_1_en,option_1_ta,option_2_en,option_2_ta,option_3_en,option_3_ta,correct_option,explanation_en,explanation_ta,pyq_year
gs,Indian Polity,இந்திய அரசியல் அமைப்பு,EASY,Which body conducts elections in India?,இந்தியாவில் தேர்தல்களை நடத்தும் அமைப்பு எது?,Parliament,நாடாளுமன்றம்,Election Commission,தேர்தல் ஆணையம்,Supreme Court,உச்ச நீதிமன்றம்,2,Article 324 vests it in the ECI.,பிரிவு 324 தேர்தல் ஆணையத்திடம் ஒப்படைக்கிறது.,2019
gs,Space Science,விண்வெளி அறிவியல்,HARD,Which was India's first satellite?,இந்தியாவின் முதல் செயற்கைக்கோள் எது?,Aryabhata,ஆரியபட்டா,Bhaskara,பாஸ்கரா,Rohini,ரோகிணி,1,Launched 1975.,1975 இல் ஏவப்பட்டது.,
`;
writeFileSync('smoke.csv', csv, 'utf8');

out = run(['scripts/import-questions.js', 'smoke.csv', '--create-topics']);
ok('dry run writes nothing', /Dry run/.test(out) && (await db.collection('questions').countDocuments()) === 6, out.trim());
ok('dry run names the topic it would create', /\+ gs \/ Space Science/.test(out), out.trim());

let threw = null;
try { run(['scripts/import-questions.js', 'smoke.csv', '--commit']); } catch (e) { threw = e; }
ok('new topic without --create-topics is refused', threw !== null && /create-topics/.test(threw.stderr ?? ''),
  (threw?.stderr ?? '').trim().split('\n').slice(-2).join(' '));

out = run(['scripts/import-questions.js', 'smoke.csv', '--commit', '--create-topics']);
ok('imports 2 questions', /2 question\(s\) added/.test(out), out.trim());
ok('creates 1 topic', /1 topic\(s\) created/.test(out));
ok('bank now 8', (await db.collection('questions').countDocuments()) === 8);

const imported = await db.collection('questions').findOne({ textEn: /Election Commission|conducts elections/ });
ok('numeric id continues from 7', imported?._id === 7, `${imported?._id}`);
ok('pyqYear stored as int', imported?.pyqYear === 2019, `${imported?.pyqYear}`);
ok('exactly one correct option', imported?.options?.filter((o) => o.isCorrect).length === 1);
ok('correct option is #2', imported?.options?.find((o) => o.isCorrect)?.textEn === 'Election Commission');
ok('option ids contiguous from 25', imported?.options?.map((o) => o.id).join(',') === '25,26,27',
  imported?.options?.map((o) => o.id).join(','));
ok('Tamil survives the CSV round trip', imported?.textTa === 'இந்தியாவில் தேர்தல்களை நடத்தும் அமைப்பு எது?', imported?.textTa);

const newTopic = await db.collection('topics').findOne({ nameEn: 'Space Science' });
ok('topic created under gs', newTopic?.subjectId === 'gs');
ok('topic id continues from 23', newTopic?._id === 23, `${newTopic?._id}`);
ok('topic orderIndex after existing 8', newTopic?.orderIndex === 9, `${newTopic?.orderIndex}`);
const noPyq = await db.collection('questions').findOne({ textEn: /first satellite/ });
ok('empty pyq_year stored as null', noPyq?.pyqYear === null, `${noPyq?.pyqYear}`);

out = run(['scripts/import-questions.js', 'smoke.csv', '--commit', '--create-topics']);
ok('re-import skips existing', /2 already in the bank/.test(out), out.trim());
ok('bank still 8', (await db.collection('questions').countDocuments()) === 8);

console.log('\n— setup-db.js (non-destructive, for Atlas) —');
await db.collection('users').insertOne({
  _id: 'u-keep', fullName: 'Keep Me', email: 'keep@example.com', mobile: '9111111111', passwordHash: 'x'
});
out = run(['scripts/setup-db.js']);
ok('setup leaves a non-empty bank alone', /already holds 8 question/.test(out), out.trim().split('\n').pop());
ok('setup applies schema', /applied schema.js/.test(out));
ok('bank still 8 after setup', (await db.collection('questions').countDocuments()) === 8);
ok('users survive setup', (await db.collection('users').countDocuments({ _id: 'u-keep' })) === 1);
out = run(['scripts/setup-db.js', '--seed']);
ok('setup --seed reloads content', /reseeded content/.test(out) && (await db.collection('questions').countDocuments()) === 6);
ok('users survive setup --seed', (await db.collection('users').countDocuments({ _id: 'u-keep' })) === 1);
await db.collection('users').deleteOne({ _id: 'u-keep' });
// Put the imported rows back so the remaining checks see the bank they expect.
run(['scripts/import-questions.js', 'smoke.csv', '--commit', '--create-topics']);
ok('bank back to 8 for the remaining checks', (await db.collection('questions').countDocuments()) === 8);

const bad = csv.replace('correct_option', 'correct_option').replace(',2,Article 324', ',9,Article 324');
writeFileSync('smoke-bad.csv', bad, 'utf8');
threw = null;
try { run(['scripts/import-questions.js', 'smoke-bad.csv', '--commit', '--create-topics']); } catch (e) { threw = e; }
ok('invalid correct_option refused', threw !== null && /correct_option/.test(threw.stderr ?? ''),
  (threw?.stderr ?? '').trim().split('\n').slice(-3).join(' '));

console.log(`\n${pass} passed, ${fails.length} failed`);
if (fails.length) console.log('failed:', fails.join(' | '));

for (const f of ['smoke.csv', 'smoke-bad.csv']) { try { unlinkSync(f); } catch {} }
await client.close();
await repl.stop();
process.exit(fails.length ? 1 : 0);
