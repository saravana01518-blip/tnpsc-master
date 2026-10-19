import 'dotenv/config';
import { connect, close, getDb, redact } from '../src/db.js';
import { applySchema } from '../db/schema.js';
import { applySeed } from '../db/seed.js';

// The non-destructive counterpart of reset-db.js, for a database you do not
// own outright — an Atlas cluster in particular.
//
//   node scripts/setup-db.js          validators + indexes; seeds only if the bank is empty
//   node scripts/setup-db.js --seed   also (re)loads the seed content, keeping users and attempts
//
// applySchema() is idempotent: collMod updates a validator in place and
// createIndex on an identical index is a no-op. Nothing here drops anything.

const reseed = process.argv.includes('--seed');

await connect();
const db = getDb();
console.log(`database: ${redact(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017')} / ${db.databaseName}`);

await applySchema(db);
console.log('applied schema.js — validators and indexes');

const questions = await db.collection('questions').estimatedDocumentCount();
if (reseed || questions === 0) {
  const counts = await applySeed(db);
  console.log(reseed ? 'reseeded content:' : 'empty bank — seeded content:', counts);
} else {
  console.log(`bank already holds ${questions} question(s); pass --seed to reload the seed content`);
}

await close();
