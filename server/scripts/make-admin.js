#!/usr/bin/env node
/**
 * Grants or revokes the ADMIN role on an existing account.
 *
 *   npm run make:admin -- someone@example.com
 *   npm run make:admin -- someone@example.com --revoke
 *   npm run make:admin -- --list
 *
 * There is deliberately no way to create an admin through the API: the first
 * admin has to be made by someone with access to the database, otherwise a
 * self-serve "become admin" path exists for anyone who can reach the server.
 */
import 'dotenv/config';
import { connect, close, col, redact } from '../src/db.js';

const args = process.argv.slice(2);
const revoke = args.includes('--revoke');
const list = args.includes('--list');
const email = args.find((a) => !a.startsWith('--'));

await connect();
console.log(`database: ${redact(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017')}\n`);

if (list) {
  const admins = await col('users').find({ role: 'ADMIN' }).toArray();
  if (!admins.length) {
    console.log('No admin accounts yet. Make one with:');
    console.log('  npm run make:admin -- you@example.com');
  } else {
    console.log(`${admins.length} admin account(s):`);
    for (const a of admins) {
      console.log(`  ${a.email.padEnd(32)} ${a.fullName}  [${a.status ?? 'ACTIVE'}]`);
    }
  }
  await close();
  process.exit(0);
}

if (!email) {
  console.error('Usage: npm run make:admin -- <email> [--revoke]');
  console.error('       npm run make:admin -- --list');
  await close();
  process.exit(1);
}

const user = await col('users').findOne({ email: email.trim().toLowerCase() });
if (!user) {
  console.error(`No account with the email ${email}.`);
  console.error('Register in the app first, then run this against that address.');
  await close();
  process.exit(1);
}

const role = revoke ? 'LEARNER' : 'ADMIN';
await col('users').updateOne({ _id: user._id }, { $set: { role, updatedAt: new Date() } });

console.log(`${user.fullName} <${user.email}> is now ${role}.`);
if (!revoke) console.log('\nSign out and back in; the admin panel appears after login.');

await close();
