/**
 * One-off migration: collapse the 142 imported agriculture topics into the 15
 * disciplines the TNPSC Agricultural Officer syllabus is actually organised by.
 *
 * The CSV arrived with a topic per question-subject ("Plant Pathology — Wheat
 * Rust", "Tillage — Puddling"), which produced 78 single-question topics and
 * 48 units in the app. Grouping is by discipline, so a topic test is a real
 * test and a unit holds related material.
 *
 *   node regroup-agriculture.js --dry     report only, writes nothing
 *   node regroup-agriculture.js --commit  apply
 *
 * Safe to run because nothing references a topic id except questions:
 * quizSessions store questionId, and the one topicId they carry is the
 * learner's chosen filter, of which there are currently none.
 */
import 'dotenv/config';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { connect, close, col, nextId, withTransaction } from '../src/db.js';

const commit = process.argv.includes('--commit');
const SUBJECT = 'agriculture';

/**
 * old topic id -> discipline. Every one of the 142 is listed exactly once;
 * the script refuses to run if that is not true, so a missed topic cannot
 * silently lose its questions.
 */
const GROUPS = [
  {
    nameEn: 'Agronomy & Crop Production',
    nameTa: 'வேளாண் பயிரியல் மற்றும் பயிர் உற்பத்தி',
    ids: [25, 27, 28, 29, 31, 149, 156, 157, 158, 159, 161]
  },
  {
    nameEn: 'Soil Science & Plant Nutrition',
    nameTa: 'மண்ணியல் மற்றும் தாவர ஊட்டச்சத்து',
    ids: [26, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 151, 152, 153]
  },
  {
    nameEn: 'Irrigation & Water Management',
    nameTa: 'நீர்ப்பாசனம் மற்றும் நீர் மேலாண்மை',
    ids: [37, 38, 39, 40, 41, 42, 43, 44, 154, 155, 162]
  },
  {
    nameEn: 'Weed Science',
    nameTa: 'களையியல்',
    ids: [32, 33, 34, 35, 36]
  },
  {
    nameEn: 'Agricultural Meteorology & Climate Change',
    nameTa: 'வேளாண் வானிலையியல் மற்றும் தட்பவெப்ப மாற்றம்',
    ids: [24, 30, 45, 46, 110]
  },
  {
    nameEn: 'Entomology & Pest Management',
    nameTa: 'பூச்சியியல் மற்றும் பூச்சி மேலாண்மை',
    ids: [61, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 104]
  },
  {
    nameEn: 'Plant Pathology',
    nameTa: 'தாவர நோயியல்',
    ids: [92, 93, 94, 95, 96, 97, 98, 99, 100, 102, 103, 105, 106, 107, 108, 109, 137]
  },
  {
    nameEn: 'Plant Breeding & Genetics',
    nameTa: 'தாவர இனப்பெருக்கவியல் மற்றும் மரபியல்',
    ids: [111, 112, 113, 114, 115, 116, 120, 122, 123, 126, 127, 136]
  },
  {
    nameEn: 'Agricultural Biotechnology',
    nameTa: 'வேளாண் உயிரித் தொழில்நுட்பம்',
    ids: [101, 117, 118, 119, 121, 124, 125]
  },
  {
    nameEn: 'Plant Genetic Resources',
    nameTa: 'தாவர மரபுவள மூலங்கள்',
    ids: [128, 129, 130, 131, 132]
  },
  {
    nameEn: 'Seed Technology',
    nameTa: 'விதைத் தொழில்நுட்பம்',
    ids: [133, 134, 138, 140, 141, 142, 143, 144, 146, 147, 150]
  },
  {
    nameEn: 'Horticulture',
    nameTa: 'தோட்டக்கலை',
    ids: [139, 145, 160]
  },
  {
    nameEn: 'Agricultural Economics & Marketing',
    nameTa: 'வேளாண் பொருளியல் மற்றும் சந்தைப்படுத்தல்',
    ids: [78, 79, 80, 81, 82, 83, 84]
  },
  {
    nameEn: 'Agricultural Extension',
    nameTa: 'வேளாண் விரிவாக்கம்',
    ids: [23, 62, 85, 86, 87, 88, 89, 90, 91]
  },
  {
    nameEn: 'Farm Machinery & Precision Agriculture',
    nameTa: 'பண்ணை இயந்திரவியல் மற்றும் துல்லிய வேளாண்மை',
    ids: [135, 148, 163, 164]
  }
];

await connect();

const oldTopics = await col('topics').find({ subjectId: SUBJECT }).sort({ _id: 1 }).toArray();
const oldIds = oldTopics.map((t) => t._id);

// --- the mapping must be total and disjoint ------------------------------

const mapped = GROUPS.flatMap((g) => g.ids);
const dupes = mapped.filter((id, i) => mapped.indexOf(id) !== i);
const missing = oldIds.filter((id) => !mapped.includes(id));
const unknown = mapped.filter((id) => !oldIds.includes(id));

if (dupes.length || missing.length || unknown.length) {
  console.error('The mapping does not cover the topics exactly:');
  if (dupes.length) console.error('  listed twice:', dupes.join(', '));
  if (missing.length) console.error('  not mapped:', missing.join(', '));
  if (unknown.length) console.error('  no such topic:', unknown.join(', '));
  await close();
  process.exit(1);
}

// --- counts, so the report is real ---------------------------------------

const counts = await col('questions')
  .aggregate([{ $match: { topicId: { $in: oldIds } } }, { $group: { _id: '$topicId', n: { $sum: 1 } } }])
  .toArray();
const byOld = new Map(counts.map((c) => [c._id, c.n]));
const total = [...byOld.values()].reduce((a, b) => a + b, 0);

console.log(`${oldTopics.length} topics -> ${GROUPS.length} disciplines, ${total} questions\n`);
for (const g of GROUPS) {
  const n = g.ids.reduce((sum, id) => sum + (byOld.get(id) ?? 0), 0);
  console.log(`  ${String(n).padStart(3)}  ${g.nameEn}   (from ${g.ids.length} topics)`);
}
const regrouped = GROUPS.reduce((s, g) => s + g.ids.reduce((a, id) => a + (byOld.get(id) ?? 0), 0), 0);
console.log(`\n  ${regrouped} of ${total} questions accounted for`);
if (regrouped !== total) {
  console.error('Question counts do not balance — aborting.');
  await close();
  process.exit(1);
}

if (!commit) {
  console.log('\nDry run — nothing written. Re-run with --commit.');
  await close();
  process.exit(0);
}

// --- back up what is about to change -------------------------------------

const backupDir = join(process.cwd(), 'export');
mkdirSync(backupDir, { recursive: true });
const questionTopics = await col('questions')
  .find({ topicId: { $in: oldIds } }, { projection: { topicId: 1 } })
  .toArray();
const backup = {
  takenAt: new Date().toISOString(),
  note: 'agriculture topics and question->topic assignments before the regroup',
  topics: oldTopics,
  questionTopicIds: questionTopics.map((q) => [q._id, q.topicId])
};
const backupPath = join(backupDir, 'agriculture-topics-before-regroup.json');
writeFileSync(backupPath, JSON.stringify(backup, null, 2), 'utf8');
console.log(`\nbacked up to ${backupPath}`);

// --- apply ---------------------------------------------------------------

// Ids come from the counter outside the transaction, as nextId() always does.
const firstId = await nextId('topics', GROUPS.length);
const newIds = GROUPS.map((_, i) => firstId + i);

await withTransaction(async (txn) => {
  const opts = txn ? { session: txn } : {};

  // Old topics go first: three of the new names ("Plant Pathology",
  // "Seed Technology", "Agricultural Extension") already exist as old topic
  // names, and uq_topic_name would reject the insert otherwise.
  await col('topics').deleteMany({ subjectId: SUBJECT }, opts);

  await col('topics').insertMany(
    GROUPS.map((g, i) => ({
      _id: newIds[i],
      subjectId: SUBJECT,
      nameEn: g.nameEn,
      nameTa: g.nameTa,
      orderIndex: i + 1
    })),
    opts
  );

  for (const [i, g] of GROUPS.entries()) {
    await col('questions').updateMany(
      { topicId: { $in: g.ids } },
      { $set: { topicId: newIds[i], updatedAt: new Date() } },
      opts
    );
  }
});

console.log('\nRegrouped.');
for (const [i, g] of GROUPS.entries()) {
  const n = await col('questions').countDocuments({ topicId: newIds[i] });
  console.log(`  ${String(n).padStart(3)}  ${newIds[i]}  ${g.nameEn}`);
}
const orphans = await col('questions').countDocuments({ topicId: { $in: oldIds } });
console.log(`\n  questions still on an old topic id: ${orphans}`);
console.log(`  agriculture topics now: ${await col('topics').countDocuments({ subjectId: SUBJECT })}`);

await close();
