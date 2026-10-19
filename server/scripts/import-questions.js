#!/usr/bin/env node
/**
 * Bulk-load questions from a CSV into the question bank.
 *
 *   node scripts/import-questions.js questions.csv              # dry run
 *   node scripts/import-questions.js questions.csv --commit     # write it
 *   node scripts/import-questions.js questions.csv --commit --create-topics
 *
 * A dry run is the default on purpose: it parses, validates and reports
 * everything without touching the database, so a bad spreadsheet costs nothing.
 * With --commit the whole file goes in one transaction where the deployment
 * offers one — either every row lands or none does, so a failure halfway
 * through never leaves a half-loaded bank. On a standalone mongod there are no
 * transactions: the import still runs, but a mid-file failure leaves the rows
 * written so far in place. Re-running is safe — a question whose text already
 * sits under the same topic is skipped rather than duplicated.
 *
 * The parsing, checks and writes live in src/importer.js, shared with the
 * admin panel's upload so both apply exactly the same rules. This file is only
 * the command-line wrapper: arguments, printing and exit codes.
 *
 * Column reference: db/questions-template.csv
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { connect, close } from '../src/db.js';
import {
  ImportError,
  readCsv,
  validateRows,
  resolveAgainstDb,
  topicsToCreate,
  commitQuestions
} from '../src/importer.js';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const commit = args.includes('--commit');
const createTopics = args.includes('--create-topics');
const skipInvalid = args.includes('--skip-invalid');

if (!file) {
  console.error('Usage: node scripts/import-questions.js <file.csv> [--commit] [--create-topics] [--skip-invalid]');
  process.exit(1);
}

// --- read -----------------------------------------------------------------

let raw;
try {
  raw = readFileSync(file, 'utf8');
} catch (err) {
  console.error(`Cannot read ${file}: ${err.message}`);
  process.exit(1);
}

let rows;
try {
  rows = readCsv(raw);
} catch (err) {
  if (!(err instanceof ImportError)) throw err;
  console.error(err.message);
  process.exit(1);
}

// --- validate -------------------------------------------------------------

const { parsed, problems } = validateRows(rows);

// --- resolve against the database ----------------------------------------

await connect();

const tally = { inserted: 0, skippedExisting: 0, topicsCreated: 0 };

try {
  const lookups = await resolveAgainstDb(parsed, problems, {
    createTopics,
    createTopicsHint: 'pass --create-topics to add it'
  });

  // --- report ------------------------------------------------------------

  if (problems.length) {
    problems.sort((a, b) => a.line - b.line);
    console.error(`\n${problems.length} problem(s):\n`);
    for (const p of problems) console.error(`  line ${p.line}: ${p.msg}`);
    if (!skipInvalid) {
      console.error('\nNothing was written. Fix these and run again, or pass --skip-invalid');
      console.error('to load the good rows and leave the rest.');
      await close();
      process.exit(1);
    }
    console.error('\n--skip-invalid: these rows will be left out.\n');
  }

  const badLines = new Set(problems.map((p) => p.line));
  const usable = skipInvalid ? parsed.filter((q) => !badLines.has(q.line)) : parsed;

  if (!commit) {
    console.log(`\nDry run — nothing written.`);
    console.log(`  ${rows.length} row(s) read`);
    console.log(`  ${usable.length} row(s) ready to import`);
    if (createTopics) {
      const newTopics = topicsToCreate(usable, lookups.topicByKey);
      if (newTopics.length) console.log(`  ${newTopics.length} topic(s) would be created:`);
      for (const t of newTopics) console.log(`    + ${t}`);
    }
    console.log(`\nRun again with --commit to write them.`);
    await close();
    process.exit(0);
  }

  // --- write -------------------------------------------------------------

  await commitQuestions(usable, lookups, tally);

  console.log(`\nImported.`);
  console.log(`  ${tally.inserted} question(s) added`);
  if (tally.skippedExisting) console.log(`  ${tally.skippedExisting} already in the bank, left alone`);
  if (tally.topicsCreated) console.log(`  ${tally.topicsCreated} topic(s) created`);
  if (skipInvalid && badLines.size) console.log(`  ${badLines.size} row(s) skipped as invalid`);
} catch (err) {
  console.error(`\nImport failed: ${err.message}`);
  if (tally.inserted || tally.topicsCreated) {
    console.error(
      `  ${tally.inserted} question(s) and ${tally.topicsCreated} topic(s) may already be written — ` +
        'run the file again to load the rest; what landed will be skipped as existing.'
    );
  }
  process.exitCode = 1;
} finally {
  await close();
}
