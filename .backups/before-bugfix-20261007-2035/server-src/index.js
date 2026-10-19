import 'dotenv/config';
import { createApp } from './app.js';
import { connect, close, redact } from './db.js';

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET must be set and not empty — tokens would be trivially forgeable.');
  console.error('Copy .env.example to .env and fill it in.');
  process.exit(1);
}

// MONGODB_URI has a working default for a local mongod, so in development it
// is a warning rather than a hard stop. In production there is no sensible
// default — an Atlas URI, credentials included, has to be supplied.
if (!process.env.MONGODB_URI) {
  if (process.env.NODE_ENV === 'production') {
    console.error('MONGODB_URI must be set in production (an Atlas mongodb+srv:// URI).');
    process.exit(1);
  }
  console.warn('MONGODB_URI is unset — falling back to mongodb://127.0.0.1:27017.');
}

// Connect before listening, so a misconfigured database fails at boot with a
// clear message instead of turning every request into a 500.
try {
  await connect();
} catch (err) {
  // The message can echo the URI; the credentials in it must not reach a log.
  console.error(`Cannot reach MongoDB: ${redact(err.message)}`);
  if (/ENOTFOUND|querySrv|Server selection timed out/i.test(err.message)) {
    console.error(
      "For Atlas: check the cluster hostname in MONGODB_URI, that this machine's IP is on the " +
        "project's Network Access list, and that the database user's password is URL-encoded."
    );
  }
  process.exit(1);
}

const port = Number(process.env.PORT || 4000);
const server = createApp().listen(port, () => {
  console.log(`TNPSC Master API listening on http://localhost:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => close().then(() => process.exit(0)));
  });
}
