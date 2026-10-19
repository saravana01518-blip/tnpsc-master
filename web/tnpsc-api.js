/**
 * TNPSC Master — browser data layer.
 *
 * The prototype (TNPSC Quiz v2.dc.html) held its content in four literals:
 * EXAMS, SUBJECTS, TOPICS and QUESTIONS. This module returns the same shapes
 * from the MySQL-backed API, so the render code keeps working: the screens
 * still read x.en / x.ta / q.opts[i].ok / q.expEn and so on.
 *
 * No build step. Drop it in with a plain <script> tag and use window.TNPSC,
 * or `import { createClient } from './tnpsc-api.js'` if you have modules.
 */

const DEFAULT_BASE = 'http://localhost:4000';
const TOKEN_KEY = 'tnpsc.token';

function readStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null; // private mode, blocked storage — the session just won't persist
  }
}

function writeStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export function createClient({ baseUrl = DEFAULT_BASE } = {}) {
  let token = readStoredToken();

  async function request(path, { method = 'GET', body } = {}) {
    const res = await fetch(baseUrl + path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(payload.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return payload;
  }

  function adoptSession(payload) {
    token = payload.token;
    writeStoredToken(token);
    return payload.user;
  }

  return {
    get token() {
      return token;
    },
    isSignedIn: () => !!token,

    // --- account ---------------------------------------------------------
    // Field names match the register screen's regName / regEmail / regMobile
    // / regExam / regPw state.
    async register({ fullName, email, mobile, password, targetExamId }) {
      return adoptSession(
        await request('/api/auth/register', {
          method: 'POST',
          body: { fullName, email, mobile, password, targetExamId }
        })
      );
    },

    /** `identifier` is whatever the single login field holds — email or mobile. */
    async login({ identifier, password }) {
      return adoptSession(
        await request('/api/auth/login', { method: 'POST', body: { identifier, password } })
      );
    },

    logout() {
      token = null;
      writeStoredToken(null);
    },

    me: () => request('/api/auth/me').then((r) => r.user),

    // --- content ---------------------------------------------------------
    // Each of these returns exactly what the matching literal used to hold.
    exams: () => request('/api/exams').then((r) => r.exams),
    subjects: (examId) => request(`/api/exams/${examId}/subjects`).then((r) => r.subjects),
    topics: (subjectId) => request(`/api/subjects/${subjectId}/topics`).then((r) => r.topics),
    units: (subjectId) => request(`/api/subjects/${subjectId}/units`).then((r) => r.units),

    /**
     * Loads the exam list plus the subject and topic tables for one exam in the
     * shape the prototype used, TOPICS keyed by subject id included.
     */
    async loadContent(examId) {
      const [exams, subjects] = await Promise.all([this.exams(), this.subjects(examId)]);
      const topicLists = await Promise.all(subjects.map((s) => this.topics(s.id)));
      const TOPICS = {};
      subjects.forEach((s, i) => {
        TOPICS[s.id] = topicLists[i];
      });
      return { EXAMS: exams, SUBJECTS: subjects, TOPICS };
    },

    // --- quiz ------------------------------------------------------------
    /**
     * Opens an attempt. Resolves to { sessionId, quizType, reveal, timerOn,
     * questions } where `questions` is the prototype's QUESTIONS array for this
     * attempt — so the pool is simply [0 .. questions.length - 1].
     *
     * For a MOCK_TEST the questions arrive without `ok` flags or explanations:
     * the answer key stays on the server until the paper is submitted.
     */
    startQuiz({ examId, subjectId, topicId, quizType = 'PRACTICE', questionCount }) {
      return request('/api/quiz/sessions', {
        method: 'POST',
        body: { examId, subjectId, topicId, quizType, questionCount }
      });
    },

    /**
     * Records one answer. Pass selectedOptionId null for a skip.
     * Outside mock tests the reply carries { isCorrect, correctOptionId, expEn,
     * expTa, tipEn, tipTa, ref } — everything the reveal panel needs.
     */
    answer(sessionId, questionId, selectedOptionId) {
      return request(`/api/quiz/sessions/${sessionId}/answers`, {
        method: 'POST',
        body: { questionId, selectedOptionId: selectedOptionId ?? null }
      });
    },

    /**
     * Closes the attempt. Resolves to the result screen's numbers — correct,
     * wrong, skipped, accuracyPct, per-topic strong/weak lists — plus `review`,
     * the full question list with answers and what the learner picked.
     */
    submitQuiz(sessionId, timeTakenSecs) {
      return request(`/api/quiz/sessions/${sessionId}/submit`, {
        method: 'POST',
        body: { timeTakenSecs }
      });
    },

    result: (sessionId) => request(`/api/quiz/sessions/${sessionId}/result`),
    recentAttempts: (limit = 5) =>
      request(`/api/quiz/sessions?limit=${limit}`).then((r) => r.attempts),

    // --- profile ---------------------------------------------------------
    stats: () => request('/api/me/stats').then((r) => r.stats),
    preferences: () => request('/api/me/preferences').then((r) => r.preferences),
    savePreferences: (patch) =>
      request('/api/me/preferences', { method: 'PUT', body: patch }).then((r) => r.preferences),
    setTargetExam: (examId) =>
      request('/api/me/target-exam', { method: 'PUT', body: { examId } }).then((r) => r.user)
  };
}

if (typeof window !== 'undefined') {
  window.TNPSC = createClient();
  window.TNPSC.createClient = createClient;
}
