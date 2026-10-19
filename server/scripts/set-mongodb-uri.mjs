#!/usr/bin/env node
/**
 * Writes MONGODB_URI into .env without going through an editor.
 *
 *   npm run db:uri
 *
 * Prompts for the connection string, checks the shape of it, rewrites the one
 * line in .env and leaves every other line alone. The string is read from the
 * terminal rather than taken as an argument, so the password never lands in
 * shell history, and only a redacted form is ever printed back.
 *
 * Written because pasting an Atlas srv URI into .env by hand is the one step
 * of the Atlas setup with no feedback when it silently does not save.
 */
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const serverDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = join(serverDir, '.env');
const examplePath = join(serverDir, '.env.example');

const redact = (v) => String(v).replace(/\/\/([^@/]+)@/, (_, creds) => `//${creds.split(':')[0]}:***@`);

if (!existsSync(envPath)) {
  if (!existsSync(examplePath)) {
    console.error('No .env and no .env.example in server/ — nothing to write into.');
    process.exit(1);
  }
  copyFileSync(examplePath, envPath);
  console.log('Created .env from .env.example.');
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

console.log('\nPaste the MongoDB connection string, then press Enter.');
console.log('Atlas: Database > Connect > Drivers > Node.js — it starts with mongodb+srv://\n');

const uri = (await ask('MONGODB_URI= ')).trim().replace(/^["']|["']$/g, '');
rl.close();

if (!uri) {
  console.error('\nNothing pasted — .env left unchanged.');
  process.exit(1);
}

const problems = [];
if (!/^mongodb(\+srv)?:\/\//.test(uri)) {
  problems.push('It must start with mongodb+srv:// (Atlas) or mongodb:// (a local server).');
}
if (/<password>|<PASSWORD>/.test(uri)) {
  problems.push('The <password> placeholder is still in it — replace it with the real password.');
}
if (/cluster0\.xxxxx|USER:PASSWORD/.test(uri)) {
  problems.push('That is still the example string from .env.example, not your own cluster.');
}
if (uri.startsWith('mongodb+srv://') && !uri.includes('@')) {
  problems.push('There is no user:password@ part — copy the whole string from Atlas.');
}

// A raw @ / ? # [ ] in the password breaks URI parsing: the driver reads the
// first @ as the end of the credentials. Atlas hands out passwords that can
// contain them. The host cannot hold an @, so the credentials run to the LAST
// one — matching only to the first would read "pa@ss" as the password "pa",
// find nothing wrong with it, and write a URI the driver cannot parse.
const credentials = uri.match(/^mongodb(?:\+srv)?:\/\/(.*)@/)?.[1];
if (credentials?.includes(':')) {
  const password = credentials.slice(credentials.indexOf(':') + 1);
  if (/[/?#[\]@]/.test(password)) {
    problems.push(
      `The password contains a character that must be percent-encoded (${[...new Set(password.match(/[/?#[\]@]/g))].join(' ')}).\n` +
        '    Encode it with: node -e "console.log(encodeURIComponent(process.argv[1]))" "your-password"'
    );
  }
}

if (problems.length) {
  console.error('\nThat does not look usable, so .env was left unchanged:\n');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

const before = readFileSync(envPath, 'utf8');
const line = `MONGODB_URI=${uri}`;
// Replace the active assignment; a commented one stays commented.
const after = /^MONGODB_URI=.*$/m.test(before)
  ? before.replace(/^MONGODB_URI=.*$/m, line)
  : `${before.replace(/\n*$/, '\n')}\n${line}\n`;

if (after === before) {
  console.log(`\n.env already holds that URI: ${redact(uri)}`);
  process.exit(0);
}

writeFileSync(envPath, after);
console.log(`\nWritten to server/.env: ${redact(uri)}`);
console.log('Next: npm run db:setup');
