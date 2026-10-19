import 'dotenv/config';
import { connect, close, getDb } from '../src/db.js';
import { applySchema, dropAll } from '../db/schema.js';
import { applySeed } from '../db/seed.js';

// Drops every collection, recreates them with their validators and indexes,
// then seeds the content. Destructive, and intended for local development —
// user accounts and quiz attempts go with it.

await connect();
const db = getDb();

await dropAll(db);
console.log('dropped all collections');

await applySchema(db);
console.log('applied schema.js — validators and indexes');

const counts = await applySeed(db);
console.log('seeded:', counts);

await close();
