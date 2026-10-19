import mongoose from 'mongoose';

// `topics` — the level a question hangs off. Modelled alongside Question
// because every question read joins its topic's name in. Matches db/schema.js.

const topicSchema = new mongoose.Schema(
  {
    _id: { type: Number, required: true }, // was INT AUTO_INCREMENT — see db.js nextId()
    subjectId: { type: String, required: true },
    nameEn: { type: String, required: true, trim: true },
    nameTa: { type: String, required: true, trim: true },
    orderIndex: { type: Number, default: 0 }
  },
  { collection: 'topics', versionKey: false }
);

topicSchema.index({ subjectId: 1, orderIndex: 1 }, { name: 'ix_topics_subject' });
topicSchema.index({ subjectId: 1, nameEn: 1 }, { name: 'uq_topic_name', unique: true });

export const Topic = mongoose.model('Topic', topicSchema);
