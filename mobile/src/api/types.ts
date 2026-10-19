/**
 * TNPSC Master API — response types.
 *
 * These mirror what server/src/repositories/* return, which in turn mirror the
 * shapes the prototype's EXAMS / SUBJECTS / TOPICS / QUESTIONS literals held.
 * Screens ported from the prototype keep reading x.en / x.ta / q.opts[i].ok.
 */

export type LanguageMode = 'EN' | 'TA' | 'BOTH';

export type QuizType =
  | 'DAILY_CHALLENGE'
  | 'PRACTICE'
  | 'MOCK_TEST'
  | 'TOPIC_TEST'
  | 'REVISION'
  | 'PYQ';

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type UserRole = "LEARNER" | "ADMIN";
export type AccountStatus = "ACTIVE" | "SUSPENDED";

export interface User {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  targetExamId: string | null;
  createdAt: string;
  /** Absent on accounts created before the admin panel; treated as LEARNER. */
  role?: UserRole;
}

/** ---- Admin panel ---------------------------------------------------------
 * Everything below is only reachable with an ADMIN token. A learner calling
 * these gets 403, so the app never renders them for a non-admin.
 */

export interface AdminMetrics {
  questions: number;
  users: number;
  attemptsToday: number;
  /** Nothing in the app can flag a question yet, so this is 0 today. */
  flagged: number;
  /** Live questions with no English explanation: the content gap to close. */
  noExplanation: number;
}

export interface AdminQuestionSummary {
  id: number;
  code: string;
  en: string;
  ta: string;
  topicId: number;
  topic: string | null;
  subjectId: string | null;
  subject: string | null;
  optionCount: number;
  difficulty: Difficulty;
  pyqYear: number | null;
  isActive: boolean;
  flagCount: number;
}

export interface AdminQuestionOption {
  id?: number;
  en: string;
  ta: string;
  isCorrect: boolean;
}

export interface AdminQuestion extends AdminQuestionSummary {
  explanationEn: string | null;
  explanationTa: string | null;
  memoryTipEn: string | null;
  memoryTipTa: string | null;
  samacheerRef: string | null;
  options: AdminQuestionOption[];
}

export interface AdminQuestionInput {
  topicId: number;
  en: string;
  ta: string;
  options: AdminQuestionOption[];
  difficulty?: Difficulty;
  explanationEn?: string | null;
  explanationTa?: string | null;
  memoryTipEn?: string | null;
  memoryTipTa?: string | null;
  samacheerRef?: string | null;
  pyqYear?: number | null;
  isActive?: boolean;
}

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  targetExamId: string | null;
  role: UserRole;
  status: AccountStatus;
  createdAt: string | null;
  quizzesDone: number;
  accuracyPct: number;
}

export interface Paged<T> {
  total: number;
  page: number;
  pageSize: number;
  questions?: T[];
  users?: T[];
}

/**
 * Bulk upload into one subject (POST /api/admin/questions/import). `data` is
 * the file's bytes as base64. Without `commit` it is a dry run that writes
 * nothing -- the preview. Column rules: server/db/QUESTIONS-CSV.md.
 */
export interface QuestionImportRequest {
  subjectId: string;
  /** Upload into this one topic: a blank topic_en is filled with it. */
  topicId?: number;
  fileName: string;
  data: string;
  commit?: boolean;
  /** Create topics the file names that do not exist yet (needs topic_ta). */
  createTopics?: boolean;
  /** Load the good rows and leave the ones with problems out. */
  skipInvalid?: boolean;
}

export interface QuestionImportReport {
  fileName: string;
  rowsRead: number;
  /** Rows with no problems. */
  ready: number;
  /** Spreadsheet line numbers, header = line 1. */
  problems: { line: number; msg: string }[];
  /** "subject / topic" for each topic the import would create. */
  newTopics: string[];
  committed: boolean;
  inserted?: number;
  skippedExisting?: number;
  topicsCreated?: number;
  skippedInvalid?: number;
}

export interface AdminQuestionPage {
  total: number;
  page: number;
  pageSize: number;
  questions: AdminQuestionSummary[];
}

export interface AdminUserPage {
  total: number;
  page: number;
  pageSize: number;
  users: AdminUser[];
}

export interface AdminReports {
  attempts: { date: string; count: number }[];
  accuracy: { subjectId: string; subject: string; answered: number; pct: number }[];
}

export interface Preferences {
  languageMode: LanguageMode;
  timerDefault: boolean;
  defaultQuestionCount: number;
  revealAfterAnswer: boolean;
  darkMode: boolean;
}

export interface Stats {
  streakDays: number;
  quizzesDone: number;
  totalQuestionsAttempted: number;
  totalCorrect: number;
  lastActiveDate: string | null;
  /** Derived server-side from totalCorrect / totalQuestionsAttempted. */
  accuracyPct: number;
  /** Questions previously missed, i.e. what a REVISION paper would draw from. */
  revisionCount: number;
}

/** `quizzes` and `pct` are this learner's own figures — zero when signed out. */
export interface Exam {
  id: string;
  num: string;
  en: string;
  ta: string;
  quizzes: number;
  pct: number;
}

/** `path` is the SVG path data the subject cards draw; `q` is the bank size. */
export interface Subject {
  id: string;
  en: string;
  ta: string;
  path: string | null;
  q: number;
  pct: number;
  /** How many of those are previous-year questions. */
  pyq: number;
}

export interface Topic {
  id: number;
  en: string;
  ta: string;
  q: number;
  /** How many of those are previous-year questions. */
  pyq: number;
}

/** Topics grouped three to a unit, matching the unit-picker screen. */
export interface Unit {
  index: number;
  en: string;
  ta: string;
  topics: Topic[];
}

export interface QuestionOption {
  id: number;
  en: string;
  ta: string;
  /** Absent on every option of a mock test until the paper is submitted. */
  ok?: boolean;
}

export interface Question {
  id: number;
  topicId: number;
  topicEn: string;
  topicTa: string;
  difficulty: Difficulty;
  en: string;
  ta: string;
  ref: string | null;
  opts: QuestionOption[];
  /** Explanations and tips are withheld for a mock test in progress. */
  expEn?: string | null;
  expTa?: string | null;
  tipEn?: string | null;
  tipTa?: string | null;
}

export interface StartQuizResponse {
  sessionId: string;
  quizType: QuizType;
  /** False for a mock test, or when the learner turned reveal off. */
  reveal: boolean;
  timerOn: boolean;
  /** The paper, in order. Its indices are the prototype's `pool`. */
  questions: Question[];
}

/** A mock test answers with only `recorded`; every other type reveals. */
export interface AnswerFeedback {
  recorded: true;
  isCorrect?: boolean;
  correctOptionId?: number;
  expEn?: string | null;
  expTa?: string | null;
  tipEn?: string | null;
  tipTa?: string | null;
  ref?: string | null;
}

export interface TopicBreakdown {
  en: string;
  ta: string;
  asked: number;
  correct: number;
  /** 0–1, for sorting; `pct` is the same value formatted for display. */
  raw: number;
  pct: string;
}

export interface ReviewQuestion extends Question {
  selectedOptionId: number | null;
  isCorrect: boolean;
}

export interface QuizResult {
  sessionId: string;
  examId: string;
  subjectId: string | null;
  topicId: number | null;
  quizType: QuizType;
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracyPct: number;
  timeTakenSecs: number;
  topics: TopicBreakdown[];
  strong: TopicBreakdown[];
  weak: TopicBreakdown[];
  /** Full paper with answers — populated once the attempt is closed. */
  review: ReviewQuestion[];
}

export interface RecentAttempt {
  sessionId: string;
  quizType: QuizType;
  total: number;
  correct: number;
  pct: number;
  timeTakenSecs: number;
  createdAt: string;
  examEn: string;
  examTa: string;
  subjectEn: string | null;
  subjectTa: string | null;
  topicEn: string | null;
  topicTa: string | null;
}

export interface StartQuizRequest {
  examId: string;
  subjectId?: string | null;
  topicId?: number | null;
  quizType?: QuizType;
  questionCount?: number;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  targetExamId?: string | null;
}

export interface LoginRequest {
  /** The single login field — email or mobile, either works. */
  identifier: string;
  password: string;
}

/**
 * Password reset, in three steps: name the account, prove you received the
 * code, then set the password. The middle step exists so the new password is
 * never sent alongside a code that may still be in flight to the wrong person.
 *
 * The server side of this is not built yet. Until /api/auth/forgot-password
 * exists these calls return 404, which the screen reports as "not switched on
 * yet" rather than as a failure the aspirant could do something about.
 */
export interface ForgotPasswordRequest {
  /** Same field as login: email or mobile. */
  identifier: string;
}

export interface ForgotPasswordStarted {
  /**
   * Always true for an existing account AND for one that does not exist —
   * answering honestly would turn this endpoint into a way to discover which
   * addresses are registered.
   */
  sent: boolean;
}

export interface VerifyResetCodeRequest {
  identifier: string;
  /** Six digits as typed; the server decides the format. */
  code: string;
}

export interface VerifyResetCodeResponse {
  /** Short-lived, single-use, and the only thing that authorises the new password. */
  resetToken: string;
}

export interface ResetPasswordRequest {
  resetToken: string;
  password: string;
}
