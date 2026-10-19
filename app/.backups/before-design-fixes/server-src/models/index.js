// One import registers every model. Importing a model file has the side
// effect of compiling it against the shared mongoose instance, so anything
// that needs `mongoose.model('Question')` by name should import from here.
export { Question, DIFFICULTIES } from './question.model.js';
export { Topic } from './topic.model.js';
