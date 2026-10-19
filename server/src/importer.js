/**
 * Bulk question import — the one implementation behind both the command-line
 * importer (scripts/import-questions.js) and the admin upload
 * (POST /api/admin/questions/import), so a file passes or fails the same way
 * whichever door it comes through. Column rules: db/QUESTIONS-CSV.md.
 *
 * The stages are separate so a caller can stop after any of them:
 *
 *   readCsv / readXlsx   file -> rows (objects keyed by lower-cased header)
 *   validateRows         rows -> parsed questions + per-line problems
 *   resolveAgainstDb     checks subjects/topics exist; returns the lookups
 *   commitQuestions      writes, in one transaction where the deployment has one
 *
 * Nothing here prints or exits; problems come back as data and unreadable
 * files throw ImportError, so the CLI and the API each report them their own way.
 */
import { parse } from 'csv-parse/sync';
import ExcelJS from 'exceljs';
import { col, nextId, withTransaction } from './db.js';
import { Topic } from './models/index.js';
import { findDuplicate, createQuestion } from './repositories/questions.js';

const DIFFICULTIES = new Set(['EASY', 'MEDIUM', 'HARD']);
export const MAX_OPTIONS = 6;
const MIN_OPTIONS = 2;

/** A file that cannot be read at all — as opposed to rows with problems. */
export class ImportError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ImportError';
    this.status = 400;
  }
}

export const NOT_UTF8 =
  'This file is not valid UTF-8, so the Tamil text is already corrupted.\n' +
  'In Excel use File > Save As > "CSV UTF-8 (Comma delimited) (*.csv)",\n' +
  'not the plain "CSV (Comma delimited)" entry. In Google Sheets,\n' +
  'File > Download > Comma-separated values is always UTF-8.';

// --- read -----------------------------------------------------------------

export function readCsv(raw) {
  // Excel writes a BOM on "CSV UTF-8"; left in place it becomes part of the
  // first column's name and every header lookup misses.
  if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);

  // U+FFFD means the bytes were not valid UTF-8 — almost always Excel's plain
  // "CSV (Comma delimited)" export, which writes the Windows codepage and
  // silently destroys Tamil. Stop here rather than loading mojibake.
  if (raw.includes('�')) throw new ImportError(NOT_UTF8);

  let rows;
  try {
    rows = parse(raw, {
      columns: (header) => header.map((h) => h.trim().toLowerCase()),
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true
    });
  } catch (err) {
    throw new ImportError(`Could not parse the CSV: ${err.message}`);
  }
  if (rows.length === 0) throw new ImportError('The file has a header but no rows.');
  return rows;
}

/**
 * The first worksheet of an .xlsx, as the same row objects readCsv returns.
 * Values are taken as displayed text, so a number column reads "2" and a date
 * column reads what the cell shows; .xlsx stores Unicode, so the UTF-8 trap
 * that ruins CSVs cannot happen here.
 */
export async function readXlsx(buffer) {
  const book = new ExcelJS.Workbook();
  try {
    await book.xlsx.load(buffer);
  } catch {
    throw new ImportError('Could not open that Excel file. Save it as .xlsx (Excel Workbook) and try again.');
  }
  const sheet = book.worksheets[0];
  if (!sheet) throw new ImportError('The Excel file has no worksheets.');

  const text = (cell) => String(cell?.text ?? '').trim();
  const headerRow = sheet.getRow(1);
  const headers = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, n) => {
    headers[n] = text(cell).toLowerCase();
  });
  if (!headers.some(Boolean)) throw new ImportError('The first row of the sheet should be the column headers.');

  const rows = [];
  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const obj = {};
    let any = false;
    headers.forEach((h, n) => {
      if (!h) return;
      const v = text(row.getCell(n));
      obj[h] = v;
      if (v) any = true;
    });
    if (any) rows.push(obj);
  }
  if (rows.length === 0) throw new ImportError('The sheet has a header row but no questions under it.');
  return rows;
}

// --- validate -------------------------------------------------------------

const val = (row, key) => {
  const v = row[key];
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
};

/** Spreadsheet line number: +1 for the header, +1 because rows are 1-based. */
const lineOf = (i) => i + 2;

/** Checks every row against the column rules. Pure: no database. */
export function validateRows(rows) {
  const problems = [];
  const parsed = [];

  for (const [i, row] of rows.entries()) {
    const line = lineOf(i);
    const bad = (msg) => problems.push({ line, msg });

    const subjectId = val(row, 'subject_id');
    const topicEn = val(row, 'topic_en');
    const questionEn = val(row, 'question_en');
    const questionTa = val(row, 'question_ta');
    const correctRaw = val(row, 'correct_option');

    if (!subjectId) bad('subject_id is empty');
    if (!topicEn) bad('topic_en is empty');
    if (!questionEn) bad('question_en is empty');
    if (!questionTa) bad('question_ta is empty');

    // A Tamil column full of '?' is the other way a bad codepage shows up: the
    // characters survived the read but were replaced at export time.
    if (questionTa && /^[\s?]+$/.test(questionTa)) {
      bad('question_ta is only question marks — the file was saved in the wrong encoding');
    }

    const options = [];
    for (let n = 1; n <= MAX_OPTIONS; n++) {
      const en = val(row, `option_${n}_en`);
      const ta = val(row, `option_${n}_ta`);
      if (!en && !ta) continue;
      if (!en) bad(`option_${n}_en is empty but option_${n}_ta is filled`);
      if (!ta) bad(`option_${n}_ta is empty but option_${n}_en is filled`);
      if (en && ta) options.push({ en, ta, position: n });
    }

    if (options.length < MIN_OPTIONS) bad(`only ${options.length} complete option(s); at least ${MIN_OPTIONS} needed`);

    const correct = Number(correctRaw);
    if (!correctRaw) {
      bad('correct_option is empty');
    } else if (!Number.isInteger(correct) || correct < 1 || correct > MAX_OPTIONS) {
      bad(`correct_option "${correctRaw}" must be a number from 1 to ${MAX_OPTIONS}`);
    } else if (!options.some((o) => o.position === correct)) {
      bad(`correct_option is ${correct} but option_${correct} is empty`);
    }

    const difficulty = (val(row, 'difficulty') ?? 'MEDIUM').toUpperCase();
    if (!DIFFICULTIES.has(difficulty)) {
      bad(`difficulty "${difficulty}" must be EASY, MEDIUM or HARD`);
    }

    const pyqRaw = val(row, 'pyq_year');
    let pyqYear = null;
    if (pyqRaw) {
      pyqYear = Number(pyqRaw);
      if (!Number.isInteger(pyqYear) || pyqYear < 1950 || pyqYear > 2100) {
        bad(`pyq_year "${pyqRaw}" is not a sensible year`);
        pyqYear = null;
      }
    }

    parsed.push({
      line,
      subjectId,
      topicEn,
      topicTa: val(row, 'topic_ta'),
      difficulty,
      questionEn,
      questionTa,
      explanationEn: val(row, 'explanation_en'),
      explanationTa: val(row, 'explanation_ta'),
      memoryTipEn: val(row, 'memory_tip_en'),
      memoryTipTa: val(row, 'memory_tip_ta'),
      samacheerRef: val(row, 'samacheer_ref'),
      pyqYear,
      options,
      correct
    });
  }

  // Duplicate question text inside the file itself, before the database sees it.
  const seen = new Map();
  for (const q of parsed) {
    if (!q.questionEn) continue;
    const key = `${q.subjectId} ${q.topicEn} ${q.questionEn.toLowerCase()}`;
    if (seen.has(key)) {
      problems.push({ line: q.line, msg: `same question as line ${seen.get(key)}` });
    } else {
      seen.set(key, q.line);
    }
  }

  return { parsed, problems };
}

// --- resolve against the database ----------------------------------------

export const topicKey = (subjectId, nameEn) => `${subjectId} ${nameEn.toLowerCase()}`;

/**
 * Adds subject/topic problems to `problems` (in place) and returns the topic
 * lookups commitQuestions needs. `createTopicsHint` is the wording that tells
 * the user how to allow new topics, which differs between CLI and upload.
 */
export async function resolveAgainstDb(parsed, problems, { createTopics, createTopicsHint }) {
  const subjectIds = new Set(
    (await col('subjects').find({}, { projection: { _id: 1 } }).toArray()).map((s) => s._id)
  );

  const topicRows = await Topic.find({}).select('subjectId nameEn orderIndex').lean();
  const topicByKey = new Map(topicRows.map((t) => [topicKey(t.subjectId, t.nameEn), t._id]));

  for (const q of parsed) {
    if (q.subjectId && !subjectIds.has(q.subjectId)) {
      problems.push({
        line: q.line,
        msg: `subject_id "${q.subjectId}" does not exist (have: ${[...subjectIds].join(', ')})`
      });
      continue;
    }
    if (q.subjectId && q.topicEn && !topicByKey.has(topicKey(q.subjectId, q.topicEn))) {
      if (!createTopics) {
        problems.push({
          line: q.line,
          msg: `topic "${q.topicEn}" does not exist under ${q.subjectId} — ${createTopicsHint}`
        });
      } else if (!q.topicTa) {
        problems.push({
          line: q.line,
          msg: `topic "${q.topicEn}" is new, so topic_ta is required to create it`
        });
      }
    }
  }

  return { topicRows, topicByKey };
}

/** The topics that committing `usable` would create, as "subject / topic". */
export function topicsToCreate(usable, topicByKey) {
  return [
    ...new Set(
      usable
        .filter((q) => !topicByKey.has(topicKey(q.subjectId, q.topicEn)))
        .map((q) => `${q.subjectId} / ${q.topicEn}`)
    )
  ];
}

// --- write -------------------------------------------------------------

/**
 * Writes `usable`. Counts are reported through `tally` as they change, so a
 * caller can still say how far a failed import got.
 */
export async function commitQuestions(usable, { topicRows, topicByKey }, tally = {}) {
  tally.inserted = 0;
  tally.skippedExisting = 0;
  tally.topicsCreated = 0;

  // Highest order_index per subject, so a created topic lands after the ones
  // already there. Read once up front and advanced in memory, which is what
  // the old "SELECT COALESCE(MAX(order_index), 0) + 1" did per insert.
  const nextOrder = new Map();
  for (const t of topicRows) {
    nextOrder.set(t.subjectId, Math.max(nextOrder.get(t.subjectId) ?? 0, t.orderIndex ?? 0));
  }

  await withTransaction(async (txn) => {
    for (const q of usable) {
      let topicId = topicByKey.get(topicKey(q.subjectId, q.topicEn));

      if (!topicId) {
        const orderIndex = (nextOrder.get(q.subjectId) ?? 0) + 1;
        nextOrder.set(q.subjectId, orderIndex);
        topicId = await nextId('topics');

        await Topic.create(
          [{ _id: topicId, subjectId: q.subjectId, nameEn: q.topicEn, nameTa: q.topicTa, orderIndex }],
          txn ? { session: txn } : {}
        );
        topicByKey.set(topicKey(q.subjectId, q.topicEn), topicId);
        tally.topicsCreated++;
      }

      // Same question text under the same topic is treated as already loaded.
      // Re-running a file is then safe, which matters when an import is fixed
      // and re-run after a partial spreadsheet correction.
      if (await findDuplicate(topicId, q.questionEn, { session: txn })) {
        tally.skippedExisting++;
        continue;
      }

      // One block of option ids per question, so they stay contiguous and in
      // the order the spreadsheet listed them.
      const firstOptionId = await nextId('options', q.options.length);

      // Through the Question model, so its validation (two or more options,
      // at most one correct) runs before the collection validator sees it.
      await createQuestion(
        {
          _id: await nextId('questions'),
          topicId,
          difficultyLevel: q.difficulty,
          textEn: q.questionEn,
          textTa: q.questionTa,
          explanationEn: q.explanationEn,
          explanationTa: q.explanationTa,
          samacheerRef: q.samacheerRef,
          memoryTipEn: q.memoryTipEn,
          memoryTipTa: q.memoryTipTa,
          pyqYear: q.pyqYear,
          isActive: true,
          options: q.options.map((opt, index) => ({
            id: firstOptionId + index,
            textEn: opt.en,
            textTa: opt.ta,
            isCorrect: opt.position === q.correct,
            orderIndex: index
          }))
        },
        { session: txn }
      );

      tally.inserted++;
    }
  });

  return tally;
}
