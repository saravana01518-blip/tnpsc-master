#!/usr/bin/env node
/**
 * A local MongoDB for development, with no system-wide install.
 *
 *   npm run db:dev        starts it; Ctrl+C stops it
 *
 * MongoDB is not installed on this machine and Atlas is not configured, but
 * `mongodb-memory-server` (already a devDependency, used by the test suites)
 * ships a real mongod binary. This runs that binary as a **single-node replica
 * set with a durable dbPath**, which differs from the test setup in two ways
 * that matter:
 *
 *   - the data lives in server/.mongodb-data and survives a restart, so seeded
 *     content, accounts and quiz attempts are still there tomorrow;
 *   - it is a replica set, so `withTransaction()` in src/db.js takes the real
 *     transaction path rather than the standalone fallback — the same path
 *     Atlas would take.
 *
 * It is a development convenience, not a deployment: it binds to 127.0.0.1
 * with no authentication. Production still means Atlas — see .env.example.
 */
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createServer } from 'node:net';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const serverDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const dbPath = join(serverDir, '.mongodb-data');
const port = Number(process.env.DEV_DB_PORT || 27017);
const replSetName = 'rs0';

/** Resolves true when nothing else holds the port. */
const portFree = (p) =>
  new Promise((resolve) => {
    const probe = createServer()
      .once('error', () => resolve(false))
      .once('listening', () => probe.close(() => resolve(true)))
      .listen(p, '127.0.0.1');
  });

if (!(await portFree(port))) {
  console.error(`Port ${port} is already in use.`);
  console.error('Something is already listening there — possibly this script in another terminal,');
  console.error('or a MongoDB you have since installed. Check with:  netstat -ano | findstr :' + port);
  console.error(`If that is a MongoDB you want to use, point MONGODB_URI at it instead of running this.`);
  process.exit(1);
}

mkdirSync(dbPath, { recursive: true });

console.log('Starting MongoDB (first run downloads the binary; later runs are instant)...');

const replSet = await MongoMemoryReplSet.create({
  replSet: { count: 1, name: replSetName, storageEngine: 'wiredTiger' },
  instanceOpts: [{ port, dbPath, storageEngine: 'wiredTiger' }]
});

const uri = `mongodb://127.0.0.1:${port}/?replicaSet=${replSetName}`;
console.log(`
MongoDB is running.

  URI       ${uri}
  data      ${dbPath}
  transactions available (single-node replica set)

Leave this window open. In another terminal:

  npm run db:setup     create collections, indexes and seed content
  npm start            run the API

Ctrl+C here stops the database; the data stays on disk.
`);

let stopping = false;
const shutdown = async (signal) => {
  if (stopping) return;
  stopping = true;
  console.log(`\n${signal} — stopping MongoDB (data kept in .mongodb-data)...`);
  // doCleanup:false is what makes this durable; the test suites use the
  // default, which wipes the directory on stop.
  await replSet.stop({ doCleanup: false }).catch((err) => console.error(err.message));
  process.exit(0);
};

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => shutdown(signal));
