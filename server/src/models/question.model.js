import mongoose from 'mongoose';

// The Mongoose side of the `questions` collection. The collection validator in
// db/schema.js is the database's own guard; this schema is the application's,
// so a bad document is refused before a round trip and the error carries the
// path that failed rather than error 121.
//
// Field names, types and index names match db/schema.js exactly — Mongoose's
// autoIndex in development therefore finds every index already present and
// creates nothing.

export const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'];

const nullableString = { type: String, default: null };

const optionSchema = new mongoose.Schema(
  {
    // Continues the numbering the old options table produced; the app sends
    // this id back when the learner picks an option. See nextId('options').
    id: { type: Number, required: true },
    textEn: { type: String, required: true, trim: true },
    textTa: { type: String, required: true, trim: true },
    isCorrect: { type: Boolean, required: true, default: false },
    orderIndex: { type: Number, default: 0 }
  },
  { _id: false }
);

const questionSchema = new mongoose.Schema(
  {
    _id: { type: Number, required: true }, // was INT AUTO_INCREMENT — see db.js nextId()
    topicId: { type: Number, required: true },
    difficultyLevel: { type: String, enum: DIFFICULTIES, default: 'MEDIUM' },
    textEn: { type: String, required: true, trim: true },
    textTa: { type: String, required: true, trim: true },
    explanationEn: nullableString,
    explanationTa: nullableString,
    samacheerRef: nullableString, // e.g. 'Std 7 Tamil, Unit 2'
    memoryTipEn: nullableString,
    memoryTipTa: nullableString,
    pyqYear: { type: Number, default: null, min: 1950, max: 2100 }, // set for Previous Year Questions
    isActive: { type: Boolean, default: true },
    options: {
      type: [optionSchema],
      validate: [
        {
          validator: (opts) => opts.length >= 2,
          message: 'A question needs at least two options.'
        },
        {
          // The old uq_one_correct_option index. Options are embedded, so it is
          // a property of one document — and mirrored by the $expr rule in
          // db/schema.js for writes that bypass Mongoose.
          validator: (opts) => opts.filter((o) => o.isCorrect).length <= 1,
          message: 'A question can have at most one correct option.'
        },
        {
          validator: (opts) => new Set(opts.map((o) => o.id)).size === opts.length,
          message: 'Option ids within a question must be unique.'
        }
      ]
    }
  },
  {
    collection: 'questions',
    timestamps: true, // createdAt / updatedAt, the names schema.js declares
    versionKey: false, // keep documents identical to what the driver wrote
    minimize: false
  }
);

questionSchema.index({ topicId: 1, isActive: 1 }, { name: 'ix_questions_topic' });
questionSchema.index({ pyqYear: 1 }, { name: 'ix_questions_pyq' });
questionSchema.index({ topicId: 1, textEn: 1 }, { name: 'ix_questions_dupe' }); // import dedupe

export const Question = mongoose.model('Question', questionSchema);
