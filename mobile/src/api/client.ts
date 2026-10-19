import { DEFAULT_CONFIG, type ApiConfig } from './config';
import { createHttp, type Http } from './http';
import { createMemoryStorage, type TokenStorage } from './storage';
import type {
  AdminMetrics,
  AdminQuestion,
  AdminQuestionInput,
  AdminQuestionPage,
  AdminReports,
  AdminUserPage,
  AccountStatus,
  AnswerFeedback,
  Exam,
  ForgotPasswordRequest,
  ForgotPasswordStarted,
  LoginRequest,
  Preferences,
  QuestionImportReport,
  QuestionImportRequest,
  QuizResult,
  RecentAttempt,
  RegisterRequest,
  ResetPasswordRequest,
  StartQuizRequest,
  StartQuizResponse,
  Stats,
  Subject,
  Topic,
  Unit,
  User,
  VerifyResetCodeRequest,
  VerifyResetCodeResponse
} from './types';

export interface CreateApiOptions {
  baseUrl?: string;
  timeoutMs?: number;
  storage?: TokenStorage;
  onUnauthorized?: () => void;
}

export interface TnpscApi {
  readonly http: Http;

  isSignedIn(): Promise<boolean>;
  register(body: RegisterRequest): Promise<User>;
  login(body: LoginRequest): Promise<User>;
  requestPasswordReset(body: ForgotPasswordRequest): Promise<ForgotPasswordStarted>;
  verifyResetCode(body: VerifyResetCodeRequest): Promise<VerifyResetCodeResponse>;
  resetPassword(body: ResetPasswordRequest): Promise<void>;
  logout(): Promise<void>;
  me(): Promise<User>;

  exams(): Promise<Exam[]>;
  subjects(examId: string): Promise<Subject[]>;
  topics(subjectId: string): Promise<Topic[]>;
  units(subjectId: string): Promise<Unit[]>;
  loadContent(examId: string): Promise<{
    exams: Exam[];
    subjects: Subject[];
    topicsBySubject: Record<string, Topic[]>;
  }>;

  startQuiz(body: StartQuizRequest): Promise<StartQuizResponse>;
  answer(
    sessionId: string,
    questionId: number,
    selectedOptionId: number | null
  ): Promise<AnswerFeedback>;
  submitQuiz(sessionId: string, timeTakenSecs: number): Promise<QuizResult>;
  result(sessionId: string): Promise<QuizResult>;
  recentAttempts(limit?: number): Promise<RecentAttempt[]>;
  /** Deletes one of the learner's own attempts; their stats are rebuilt without it. */
  deleteAttempt(sessionId: string): Promise<void>;

  stats(): Promise<Stats>;
  preferences(): Promise<Preferences>;
  savePreferences(patch: Partial<Preferences>): Promise<Preferences>;
  setTargetExam(examId: string): Promise<User>;

  /** Admin panel. Every call needs an ADMIN token; a learner receives 403. */
  admin: {
    metrics(): Promise<AdminMetrics>;
    questions(opts?: {
      search?: string;
      subjectId?: string;
      page?: number;
      pageSize?: number;
    }): Promise<AdminQuestionPage>;
    question(id: number): Promise<AdminQuestion>;
    createQuestion(body: AdminQuestionInput): Promise<AdminQuestion>;
    updateQuestion(id: number, body: Partial<AdminQuestionInput>): Promise<AdminQuestion>;
    retireQuestion(id: number): Promise<void>;
    importQuestions(body: QuestionImportRequest): Promise<QuestionImportReport>;
    users(opts?: {
      search?: string;
      status?: string;
      /** 'ADMIN' lists staff; anything else lists learners. */
      role?: string;
      page?: number;
      pageSize?: number;
    }): Promise<AdminUserPage>;
    setUserStatus(id: string, status: AccountStatus): Promise<void>;
    reports(days?: number): Promise<AdminReports>;
  };
}

/**
 * Builds the data layer.
 *
 *   const api = createApi({
 *     baseUrl: devBaseUrl('androidEmulator'),
 *     storage: createSecureStore(SecureStore),
 *     onUnauthorized: () => navigation.navigate('Login')
 *   });
 *
 * Storage defaults to memory, so the client works before you wire persistence
 * up — the learner is just signed out again on the next launch.
 */
export function createApi(options: CreateApiOptions = {}): TnpscApi {
  const config: ApiConfig = {
    baseUrl: (options.baseUrl ?? DEFAULT_CONFIG.baseUrl).replace(/\/$/, ''),
    timeoutMs: options.timeoutMs ?? DEFAULT_CONFIG.timeoutMs
  };

  const http = createHttp({
    config,
    storage: options.storage ?? createMemoryStorage(),
    onUnauthorized: options.onUnauthorized
  });

  async function adoptSession(payload: { token: string; user: User }): Promise<User> {
    await http.setToken(payload.token);
    return payload.user;
  }

  return {
    http,

    // --- account ---------------------------------------------------------
    async isSignedIn() {
      return (await http.getToken()) !== null;
    },

    async register(body) {
      return adoptSession(
        await http.request<{ token: string; user: User }>('/api/auth/register', {
          method: 'POST',
          body
        })
      );
    },

    async login(body) {
      return adoptSession(
        await http.request<{ token: string; user: User }>('/api/auth/login', {
          method: 'POST',
          body
        })
      );
    },

    // The reset trio deliberately does not call adoptSession: finishing a reset
    // leaves you signed out, so a stolen code cannot also hand over a session.
    async requestPasswordReset(body) {
      return http.request<ForgotPasswordStarted>('/api/auth/forgot-password', {
        method: 'POST',
        body
      });
    },

    async verifyResetCode(body) {
      return http.request<VerifyResetCodeResponse>('/api/auth/verify-reset-code', {
        method: 'POST',
        body
      });
    },

    async resetPassword(body) {
      await http.request<Record<string, never>>('/api/auth/reset-password', {
        method: 'POST',
        body
      });
    },

    async logout() {
      await http.setToken(null);
    },

    async me() {
      return (await http.request<{ user: User }>('/api/auth/me')).user;
    },

    // --- content ---------------------------------------------------------
    async exams() {
      return (await http.request<{ exams: Exam[] }>('/api/exams')).exams;
    },

    async subjects(examId) {
      return (
        await http.request<{ subjects: Subject[] }>(
          `/api/exams/${encodeURIComponent(examId)}/subjects`
        )
      ).subjects;
    },

    async topics(subjectId) {
      return (
        await http.request<{ topics: Topic[] }>(
          `/api/subjects/${encodeURIComponent(subjectId)}/topics`
        )
      ).topics;
    },

    async units(subjectId) {
      return (
        await http.request<{ units: Unit[] }>(`/api/subjects/${encodeURIComponent(subjectId)}/units`)
      ).units;
    },

    /**
     * One call for everything the home and picker screens need: the exam list,
     * the subjects under one exam, and each subject's topics keyed by id.
     * Worth calling once at startup and holding in app state.
     */
    async loadContent(examId) {
      const [exams, subjects] = await Promise.all([this.exams(), this.subjects(examId)]);
      const lists = await Promise.all(subjects.map((s) => this.topics(s.id)));
      const topicsBySubject: Record<string, Topic[]> = {};
      subjects.forEach((s, i) => {
        topicsBySubject[s.id] = lists[i];
      });
      return { exams, subjects, topicsBySubject };
    },

    // --- quiz ------------------------------------------------------------
    /**
     * Opens an attempt. `questions` is the paper in order — its indices are the
     * prototype's `pool`. For a MOCK_TEST the questions carry no `ok` flags and
     * no explanations; the answer key stays on the server until submit.
     */
    startQuiz(body) {
      return http.request<StartQuizResponse>('/api/quiz/sessions', { method: 'POST', body });
    },

    /**
     * Records one answer; pass null to record a skip. Outside a mock test the
     * reply carries isCorrect, correctOptionId and the explanation the reveal
     * panel shows.
     */
    answer(sessionId, questionId, selectedOptionId) {
      return http.request<AnswerFeedback>(
        `/api/quiz/sessions/${encodeURIComponent(sessionId)}/answers`,
        { method: 'POST', body: { questionId, selectedOptionId } }
      );
    },

    /** Closes the attempt and returns the whole result screen, `review` included. */
    submitQuiz(sessionId, timeTakenSecs) {
      return http.request<QuizResult>(
        `/api/quiz/sessions/${encodeURIComponent(sessionId)}/submit`,
        { method: 'POST', body: { timeTakenSecs } }
      );
    },

    result(sessionId) {
      return http.request<QuizResult>(
        `/api/quiz/sessions/${encodeURIComponent(sessionId)}/result`
      );
    },

    async deleteAttempt(sessionId) {
      await http.request(`/api/quiz/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
    },

    async recentAttempts(limit = 5) {
      return (await http.request<{ attempts: RecentAttempt[] }>(`/api/quiz/sessions?limit=${limit}`))
        .attempts;
    },

    // --- profile ---------------------------------------------------------
    async stats() {
      return (await http.request<{ stats: Stats }>('/api/me/stats')).stats;
    },

    async preferences() {
      return (await http.request<{ preferences: Preferences }>('/api/me/preferences')).preferences;
    },

    async savePreferences(patch) {
      return (
        await http.request<{ preferences: Preferences }>('/api/me/preferences', {
          method: 'PUT',
          body: patch
        })
      ).preferences;
    },

    async setTargetExam(examId) {
      return (
        await http.request<{ user: User }>('/api/me/target-exam', {
          method: 'PUT',
          body: { examId }
        })
      ).user;
    },

    admin: {
      metrics() {
        return http.request<AdminMetrics>('/api/admin/metrics');
      },
      questions(opts = {}) {
        return http.request<AdminQuestionPage>('/api/admin/questions' + query(opts));
      },
      question(id) {
        return http.request<AdminQuestion>(`/api/admin/questions/${id}`);
      },
      createQuestion(body) {
        return http.request<AdminQuestion>('/api/admin/questions', { method: 'POST', body });
      },
      updateQuestion(id, body) {
        return http.request<AdminQuestion>(`/api/admin/questions/${id}`, { method: 'PUT', body });
      },
      async retireQuestion(id) {
        await http.request(`/api/admin/questions/${id}`, { method: 'DELETE' });
      },
      importQuestions(body) {
        return http.request<QuestionImportReport>('/api/admin/questions/import', { method: 'POST', body });
      },
      users(opts = {}) {
        return http.request<AdminUserPage>('/api/admin/users' + query(opts));
      },
      async setUserStatus(id, status) {
        await http.request(`/api/admin/users/${id}/status`, { method: 'PUT', body: { status } });
      },
      reports(days = 7) {
        return http.request<AdminReports>(`/api/admin/reports?days=${days}`);
      }
    }
  };
}

/** Builds a query string, dropping empty values so the URL stays readable. */
function query(opts: Record<string, string | number | undefined>): string {
  const parts = Object.entries(opts)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}
