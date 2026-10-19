import mongoose from 'mongoose';

// The single MongoDB connection for the API, made through Mongoose. Everything
// that touches data goes through a model in src/models/ or through `col()`;
// nothing else in the server imports the driver.
//
// Document model, and how it departs from the old relational one:
//   exams        subjectIds[] replaces the exam_subjects junction table
//   subjects     unchanged, one document per row
//   topics       unchanged, numeric _id (see nextId)
//   questions    options[] embedded — "exactly one correct" is checked by the
//                Question model and by the collection validator in db/schema.js
//   users        preferences and stats embedded, so a user is one document
//                and signup is one insert instead of three
//   quizSessions answers[] embedded — the pool is still written up front, so
//                "skipped" stays a stored state and an attempt survives a reload
//   counters     the auto-increment sequences topics/questions/options need
//
// Questions, topics and counters have Mongoose models; the rest still use the
// driver's collection API via col(), on the same connection and pool.

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const dbName = process.env.MONGODB_DB || 'tnpsc_master';
const production = process.env.NODE_ENV === 'production';

// A model call made before connect() resolves throws straight away instead of
// queueing until a connection appears — the server connects before it listens,
// so nothing should ever hit that queue, and a misconfigured deployment should
// fail loudly rather than hang.
mongoose.set('bufferCommands', false);
// Filters on paths the schema does not declare are dropped, not passed through.
mongoose.set('strictQuery', true);

let connected = null;
let closing = false;
let everConnected = false;

/** Connects once; every later call reuses the same promise. */
export function connect() {
  connected ??= mongoose
    .connect(uri, {
      dbName,
      // Atlas: mongodb+srv:// URIs carry TLS, retryable writes and the replica
      // set already. These tune the client on top of that.
      serverSelectionTimeoutMS: 10_000, // fail a boot with a bad URI/IP allowlist in 10s, not 30s
      connectTimeoutMS: 10_000,
      socketTimeoutMS: 45_000, // an aggregation over the whole bank still fits comfortably
      maxPoolSize: 10, // one Node process; Atlas M0 caps the cluster at 500 connections
      minPoolSize: 1, // keep one socket warm so the first request after idle is not a TLS handshake
      maxIdleTimeMS: 60_000,
      compressors: ['zlib'], // wire compression to Atlas; zlib is built into Node (zstd/snappy need native modules)
      // Indexes belong to db/schema.js (applied by db:setup / db:reset). In
      // development Mongoose may re-issue them at boot — they carry the same
      // names and keys, so that is a no-op — but a production boot must never
      // build indexes on a live cluster.
      autoIndex: !production,
      ignoreUndefined: true // an absent field must not be written as null
    })
    .then((m) => m.connection);
  return connected;
}

// Connection lifecycle. The driver reconnects on its own; these only make it
// visible in the logs, with credentials stripped from the URI. Mongoose also
// emits 'disconnected' for a failed first connect and for close(), and neither
// of those is a dropped connection, so the warning is gated on both.
const target = redact(uri);
mongoose.connection.on('connected', () => {
  everConnected = true;
  console.log(`MongoDB connected: ${target} / ${dbName}`);
});
mongoose.connection.on('disconnected', () => {
  if (everConnected && !closing) console.warn('MongoDB disconnected — the driver will retry.');
});
mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected.'));
mongoose.connection.on('error', (err) => console.error(`MongoDB error: ${err.message}`));

/** The URI with `user:password@` replaced, for logs and error messages. */
export function redact(value) {
  return String(value).replace(/\/\/([^@/]+)@/, '//***@');
}

/** The driver-level Db, for scripts and the health check. Only valid after connect(). */
export function getDb() {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Not connected to MongoDB — call connect() first.');
  return db;
}

/**
 * Raw collection access for the areas that have no Mongoose model yet.
 * @param {'exams'|'subjects'|'topics'|'questions'|'users'|'quizSessions'|'counters'} name
 */
export const col = (name) => getDb().collection(name);

/**
 * The relational schema handed out INT AUTO_INCREMENT ids for topics,
 * questions and options, and the app's TypeScript types still declare those
 * three as `number`. So the ids stay numeric and come from a counter document
 * rather than from ObjectId.
 *
 * Runs outside any transaction on purpose: a sequence that rolled back with
 * its caller would hand the same id out twice under contention. A gap in the
 * numbering is harmless; a collision is not.
 */
export async function nextId(name, count = 1) {
  const { seq } = await col('counters').findOneAndUpdate(
    { _id: name },
    { $inc: { seq: count } },
    { upsert: true, returnDocument: 'after' }
  );
  // The block runs seq-count+1 .. seq; the caller gets the first of it.
  return seq - count + 1;
}

let multiDocSupported = null;

/**
 * Runs `fn` in a multi-document transaction where the deployment has one.
 *
 * MongoDB only offers transactions on a replica set or a sharded cluster; a
 * plain standalone mongod rejects them outright. Atlas is always a replica
 * set, so there the transaction path is the one that runs. Rather than make a
 * replica set a hard requirement for local development, the first attempt
 * detects support and every later call skips straight to the working path.
 *
 * The document model was chosen so this matters in two places —
 * submitSession(), which closes the attempt and folds it into the user's
 * stats, and deleteSession(), which removes an attempt and rebuilds those
 * stats. Signup and starting an attempt are each a single-document write,
 * and those are atomic on any deployment.
 *
 * `fn` receives a ClientSession (or null) that works with both Mongoose model
 * calls (`{ session }` option) and raw col() calls.
 */
export async function withTransaction(fn) {
  if (multiDocSupported === false) return fn(null);

  const session = await mongoose.startSession();
  try {
    const result = await session.withTransaction(() => fn(session));
    multiDocSupported = true;
    return result;
  } catch (err) {
    if (multiDocSupported === null && isStandalone(err)) {
      multiDocSupported = false;
      console.warn(
        'MongoDB is a standalone server, so transactions are unavailable. ' +
          'Writes will run without one — fine for development. For production, ' +
          'run a replica set (even a single-node one) so a failed submit cannot ' +
          'leave a closed attempt uncounted in user stats.'
      );
      return fn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

/**
 * True for the "this deployment has no transactions" family of errors.
 *
 * The server says code 20, "Transaction numbers are only allowed on a replica
 * set member or mongos", but the driver's retry layer catches that first and
 * rethrows its own "does not support retryable writes" error with the original
 * tucked into errorResponse.originalError. So the whole chain is walked rather
 * than just the outermost error.
 */
function isStandalone(err, depth = 0) {
  if (!err || depth > 5) return false;

  const msg = String(err.message ?? '');
  if (
    err.code === 20 ||
    err.codeName === 'IllegalOperation' ||
    msg.includes('Transaction numbers are only allowed on a replica set member or mongos') ||
    msg.includes('Transactions are not supported') ||
    msg.includes('does not support retryable writes')
  ) {
    return true;
  }

  return (
    isStandalone(err.errorResponse?.originalError, depth + 1) ||
    isStandalone(err.cause, depth + 1)
  );
}

export async function close() {
  closing = true;
  connected = null;
  try {
    await mongoose.disconnect();
  } finally {
    closing = false;
  }
}
