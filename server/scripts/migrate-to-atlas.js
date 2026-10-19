#!/usr/bin/env node
/**
 * Copies this machine's development database into an Atlas cluster.
 *
 *   node scripts/migrate-to-atlas.js "mongodb+srv://user:pass@cluster0.xxx.mongodb.net/" [--commit]
 *   node scripts/migrate-to-atlas.js --target-env ATLAS_URI [--commit]
 *
 * Dry run by default: it reports what it would copy and writes nothing.
 *
 * It applies schema.js itself and deliberately never calls applySeed(). The
 * seed deletes exams, subjects, topics and questions before inserting its own,
 * and it runs whenever the bank is empty — so `npm run db:setup` against a
 * freshly migrated Atlas database would throw the migration away. Running the
 * schema here means setup-db.js is not needed at all for this path.
 *
 * The source is whatever MONGODB_URI in .env points at, so run this while the
 * local database is still the configured one, then switch .env to Atlas.
 */
import 'dotenv/config';
import { MongoClient } from 'mongodb';
import { applySchema, COLLECTION_NAMES } from '../db/schema.js';
import { redact } from '../src/db.js';

const args = process.argv.slice(2);
const commit = args.includes('--commit');
const force = args.includes('--force');

const envFlag = args.indexOf('--target-env');
const target =
  envFlag >= 0 ? process.env[args[envFlag + 1]] : args.find((a) => a.startsWith('mongodb'));

const source = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || 'tnpsc_master';

if (!target) {
  console.error('No target. Pass the Atlas URI as an argument, or --target-env NAME.');
  process.exit(1);
}
if (!source) {
  console.error('MONGODB_URI is not set in .env — nothing to copy from.');
  process.exit(1);
}
if (target === source) {
  console.error('Source and target are the same database.');
  process.exit(1);
}

const from = new MongoClient(source);
// Atlas over the public internet: give selection longer than the local default.
const to = new MongoClient(target, { serverSelectionTimeoutMS: 20_000, compressors: ['zlib'] });

try {
  await from.connect();
  await to.connect();
  const src = from.db(dbName);
  const dst = to.db(dbName);

  console.log(`source: ${redact(source)} / ${dbName}`);
  console.log(`target: ${redact(target)} / ${dbName}\n`);

  // Anything already in the target is a sign this has run before, or that
  // db:setup seeded it. Overwriting silently would be the wrong default.
  const existing = [];
  for (const name of COLLECTION_NAMES) {
    const n = await dst.collection(name).countDocuments();
    if (n) existing.push(`${name} (${n})`);
  }
  if (existing.length && !force) {
    console.error('Target is not empty:', existing.join(', '));
    console.error('Re-run with --force to replace those collections.');
    process.exit(1);
  }

  const plan = [];
  for (const name of COLLECTION_NAMES) {
    plan.push({ name, count: await src.collection(name).countDocuments() });
  }
  for (const p of plan) console.log(`  ${String(p.count).padStart(6)}  ${p.name}`);
  const total = plan.reduce((sum, p) => sum + p.count, 0);
  console.log(`\n  ${total} documents in ${plan.filter((p) => p.count).length} collection(s)`);

  if (!commit) {
    console.log('\nDry run — nothing written. Re-run with --commit.');
    process.exit(0);
  }

  await applySchema(dst);
  console.log('\napplied schema.js to the target — validators and indexes');

  for (const { name, count } of plan) {
    if (!count) continue;
    if (force) await dst.collection(name).deleteMany({});
    // Batched: one insertMany of the whole questions collection can exceed the
    // 16MB command limit once the bank is large.
    const cursor = src.collection(name).find();
    let batch = [];
    let written = 0;
    for await (const doc of cursor) {
      batch.push(doc);
      if (batch.length === 500) {
        await dst.collection(name).insertMany(batch, { ordered: false });
        written += batch.length;
        batch = [];
      }
    }
    if (batch.length) {
      await dst.collection(name).insertMany(batch, { ordered: false });
      written += batch.length;
    }
    console.log(`  ${String(written).padStart(6)}  ${name}`);
  }

  console.log('\nverifying:');
  let ok = true;
  for (const { name, count } of plan) {
    const got = await dst.collection(name).countDocuments();
    const match = got === count;
    if (!match) ok = false;
    console.log(`  ${match ? 'ok  ' : 'MISMATCH'} ${name}: source ${count}, target ${got}`);
  }
  console.log(ok ? '\nMigration complete.' : '\nCounts do not match — investigate before switching .env.');
  process.exit(ok ? 0 : 1);
} finally {
  await from.close().catch(() => {});
  await to.close().catch(() => {});
}
