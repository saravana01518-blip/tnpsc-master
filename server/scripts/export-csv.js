#!/usr/bin/env node
/**
 * Exports the database to CSV.
 *
 *   npm run export:csv                  # writes into server/export/
 *   npm run export:csv -- ../somewhere  # or a directory you name
 *
 * The questions file uses the exact column set scripts/import-questions.js
 * reads (db/questions-template.csv), so the export round-trips: edit it in a
 * spreadsheet, add rows, and feed it straight back in with --commit. Rows
 * already in the bank are skipped on re-import, so a full-file re-import only
 * loads what you added.
 *
 * Written UTF-8 with a BOM. Excel reads a BOM-less UTF-8 CSV in the Windows
 * codepage and destroys the Tamil; the BOM is what stops that.
 */
import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { connect, close, col, getDb, redact } from '../src/db.js';

const MAX_OPTIONS = 6; // matches the importer's ceiling

/**
 * One CSV field: quoted only when it has to be, doubling any inner quote.
 *
 * Text that starts with = + - @ (or a tab / carriage return) is prefixed with
 * an apostrophe. Spreadsheets treat such a cell as a formula, and names and
 * question text are typed by users -- a learner registering as
 * =HYPERLINK(...) would otherwise run a formula on the admin's machine when
 * the export is opened. Numbers are written as numbers and left alone.
 */
function field(value) {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const row = (values) => values.map(field).join(',');

/** Serialises rows to CSV text with a UTF-8 BOM, so Excel keeps the Tamil. */
function toCsv(headers, rows) {
  return '﻿' + [row(headers), ...rows.map(row)].join('\r\n') + '\r\n';
}

const outDir = resolve(process.argv[2] || join(process.cwd(), 'export'));

await connect();
console.log(`source: ${redact(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017')} / ${getDb().databaseName}`);
mkdirSync(outDir, { recursive: true });

const written = [];
const write = (name, text, count) => {
  const path = join(outDir, name);
  writeFileSync(path, text, 'utf8');
  written.push({ name, count });
};

// --- questions, in the importer's own format -------------------------------

const topics = await col('topics').find().sort({ subjectId: 1, orderIndex: 1 }).toArray();
const topicById = new Map(topics.map((t) => [t._id, t]));

const questions = await col('questions').find().sort({ _id: 1 }).toArray();

// The importer names options by position (option_1_en …), so the widest
// question in the bank sets how many option columns the file needs.
const widest = Math.min(
  Math.max(1, ...questions.map((q) => q.options?.length ?? 0)),
  MAX_OPTIONS
);

const optionHeaders = [];
for (let n = 1; n <= widest; n++) optionHeaders.push(`option_${n}_en`, `option_${n}_ta`);

const questionHeaders = [
  'subject_id', 'topic_en', 'topic_ta', 'difficulty', 'question_en', 'question_ta',
  ...optionHeaders,
  'correct_option', 'explanation_en', 'explanation_ta', 'samacheer_ref',
  'memory_tip_en', 'memory_tip_ta', 'pyq_year'
];

const questionRows = questions.map((q) => {
  const topic = topicById.get(q.topicId);
  // orderIndex is the paper order; the importer reads options positionally,
  // so they have to come out in that same order.
  const options = [...(q.options ?? [])].sort(
    (a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0) || a.id - b.id
  );

  const cells = [];
  for (let n = 0; n < widest; n++) {
    cells.push(options[n]?.textEn ?? '', options[n]?.textTa ?? '');
  }

  // correct_option is 1-based within that same ordering.
  const correctIndex = options.findIndex((o) => o.isCorrect);

  return [
    topic?.subjectId ?? '',
    topic?.nameEn ?? '',
    topic?.nameTa ?? '',
    q.difficultyLevel ?? 'MEDIUM',
    q.textEn ?? '',
    q.textTa ?? '',
    ...cells,
    correctIndex >= 0 ? correctIndex + 1 : '',
    q.explanationEn ?? '',
    q.explanationTa ?? '',
    q.samacheerRef ?? '',
    q.memoryTipEn ?? '',
    q.memoryTipTa ?? '',
    q.pyqYear ?? ''
  ];
});

write('questions.csv', toCsv(questionHeaders, questionRows), questionRows.length);

// --- reference content -----------------------------------------------------

const exams = await col('exams').find().sort({ orderIndex: 1 }).toArray();
write('exams.csv', toCsv(
  ['id', 'num', 'name_en', 'name_ta', 'order_index', 'subject_ids'],
  exams.map((e) => [e._id, e.num, e.nameEn, e.nameTa, e.orderIndex, (e.subjectIds ?? []).join(' ')])
), exams.length);

const subjects = await col('subjects').find().sort({ orderIndex: 1 }).toArray();
write('subjects.csv', toCsv(
  ['id', 'name_en', 'name_ta', 'order_index', 'icon_path'],
  subjects.map((s) => [s._id, s.nameEn, s.nameTa, s.orderIndex, s.iconPath])
), subjects.length);

// Question counts per topic make the coverage gaps obvious in a spreadsheet.
const perTopic = new Map();
for (const q of questions) perTopic.set(q.topicId, (perTopic.get(q.topicId) ?? 0) + 1);

write('topics.csv', toCsv(
  ['id', 'subject_id', 'name_en', 'name_ta', 'order_index', 'question_count'],
  topics.map((t) => [t._id, t.subjectId, t.nameEn, t.nameTa, t.orderIndex, perTopic.get(t._id) ?? 0])
), topics.length);

// --- learner data, only when there is any ----------------------------------

const users = await col('users').find().sort({ createdAt: 1 }).toArray();
if (users.length) {
  // Deliberately no passwordHash: an exported credential is a liability, and
  // nothing downstream of a spreadsheet can use one.
  write('users.csv', toCsv(
    ['id', 'full_name', 'email', 'mobile', 'target_exam_id', 'created_at',
     'streak_days', 'quizzes_done', 'questions_attempted', 'correct', 'last_active'],
    users.map((u) => [
      u._id, u.fullName, u.email, u.mobile, u.targetExamId, u.createdAt?.toISOString() ?? '',
      u.stats?.streakDays ?? 0, u.stats?.quizzesDone ?? 0,
      u.stats?.totalQuestionsAttempted ?? 0, u.stats?.totalCorrect ?? 0,
      u.stats?.lastActiveDate ?? ''
    ])
  ), users.length);
}

const sessions = await col('quizSessions').find().sort({ createdAt: 1 }).toArray();
if (sessions.length) {
  // One row per attempt, with the answers flattened to a count rather than
  // nested — a CSV cannot hold the embedded array.
  write('quiz-sessions.csv', toCsv(
    ['session_id', 'user_id', 'exam_id', 'subject_id', 'topic_id', 'quiz_type',
     'question_count', 'answered', 'correct', 'time_taken_secs', 'created_at', 'completed_at'],
    sessions.map((s) => {
      const answers = s.answers ?? [];
      return [
        s._id, s.userId, s.examId, s.subjectId, s.topicId, s.quizType,
        s.questionCount ?? answers.length,
        answers.filter((a) => a.selectedOptionId != null).length,
        answers.filter((a) => a.isCorrect).length,
        s.timeTakenSecs ?? 0,
        s.createdAt?.toISOString() ?? '',
        s.completedAt?.toISOString() ?? ''
      ];
    })
  ), sessions.length);

  // The per-answer detail, as its own table keyed back to the session.
  const answerRows = [];
  for (const s of sessions) {
    for (const a of [...(s.answers ?? [])].sort((x, y) => x.orderIndex - y.orderIndex)) {
      answerRows.push([
        s._id, a.orderIndex, a.questionId,
        a.selectedOptionId ?? '', a.isCorrect ? 'TRUE' : 'FALSE',
        a.answeredAt?.toISOString() ?? ''
      ]);
    }
  }
  write('quiz-answers.csv', toCsv(
    ['session_id', 'order_index', 'question_id', 'selected_option_id', 'is_correct', 'answered_at'],
    answerRows
  ), answerRows.length);
}

console.log(`\nWrote ${written.length} file(s) to ${outDir}\n`);
for (const w of written) console.log(`  ${String(w.count).padStart(5)} rows   ${w.name}`);
console.log(`\nquestions.csv matches scripts/import-questions.js — edit it and feed it back with:`);
console.log(`  node scripts/import-questions.js "${join(outDir, 'questions.csv')}" --commit\n`);

await close();
