import { useEffect, useState } from 'react';
import { api } from '../apiClient';
import { ApiError, type QuizResult, type QuizType, type StartQuizResponse } from '../api';
import { STRINGS, type Lang } from '../i18n';
import { Card, langFont } from './components';
import { QuizScreen, type AnswerMap } from './QuizScreen';
import { QuizResultScreen } from './QuizResultScreen';

/** Seconds a mock test allows per question. */
const MOCK_SECONDS_PER_QUESTION = 60;

export interface QuizFlowProps {
  examId: string;
  subjectId?: string | null;
  topicId?: number | null;
  quizType: QuizType;
  questionCount?: number;
  lang: Lang;
  setLang?: (l: Lang) => void;
  onExit: () => void;
}

/**
 * Owns the attempt: opens the session, forwards each answer, submits, and hands
 * the result to the result screen. The two screens stay presentational so they
 * can be rendered from fixtures without a server.
 */
export function QuizFlow({
  examId,
  subjectId,
  topicId,
  quizType,
  questionCount,
  lang,
  setLang,
  onExit
}: QuizFlowProps) {
  const L = STRINGS[lang];
  const [attempt, setAttempt] = useState<StartQuizResponse | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [attemptKey, setAttemptKey] = useState(0);
  const [answerFailed, setAnswerFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAttempt(null);
    setResult(null);
    setError(null);

    api
      .startQuiz({ examId, subjectId, topicId, quizType, questionCount })
      .then((a) => {
        if (!cancelled) setAttempt(a);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : String(err));
      });

    return () => {
      cancelled = true;
    };
  }, [examId, subjectId, topicId, quizType, questionCount, attemptKey]);

  async function handleSubmit(_answers: AnswerMap, timeTakenSecs: number) {
    if (!attempt || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      setResult(await api.submitQuiz(attempt.sessionId, timeTakenSecs));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (error) {
    return (
      <Centered lang={lang}>
        <Card className="text-center">
          <p className={`text-[14px] text-wrong ${langFont(lang)}`}>{error}</p>
          <button
            onClick={onExit}
            className={`mt-4 min-h-12 w-full rounded-xl border-[1.5px] border-ink-navy text-[15px] font-semibold text-ink-navy ${langFont(lang)}`}
          >
            {L.backHome}
          </button>
        </Card>
      </Centered>
    );
  }

  if (result) {
    return (
      <QuizResultScreen
        result={result}
        lang={lang}
        onRetry={() => setAttemptKey((k) => k + 1)}
        onHome={onExit}
      />
    );
  }

  if (!attempt) {
    return (
      <Centered lang={lang}>
        <div className="h-1.5 w-32 overflow-hidden rounded-full bg-track">
          <div className="h-full w-1/3 animate-pulse rounded-full bg-orange" />
        </div>
      </Centered>
    );
  }

  return (
    <QuizScreen
      questions={attempt.questions}
      lang={lang}
      setLang={setLang}
      quizType={attempt.quizType}
      reveal={attempt.reveal}
      // Only a mock test runs against a deadline. `timerOn` is the learner's
      // "show the clock" preference, not a time limit — driving the countdown
      // from it would auto-submit a practice paper out from under them.
      durationSecs={
        attempt.quizType === 'MOCK_TEST'
          ? attempt.questions.length * MOCK_SECONDS_PER_QUESTION
          : undefined
      }
      showTimer={attempt.timerOn}
      // Sent as they happen, so a killed app loses nothing — the server already
      // holds a row per question from the moment the session opened.
      onAnswer={(questionId, optionId) => {
        // Previously this swallowed every failure. A dropped answer then
        // scored as "skipped" with nothing on screen to say so, and the
        // learner only found out from a wrong total at the end.
        void api
          .answer(attempt.sessionId, questionId, optionId)
          .then(() => setAnswerFailed(false))
          .catch(() => setAnswerFailed(true));
      }}
      answerFailed={answerFailed}
      onSubmit={handleSubmit}
      onExit={onExit}
      submitting={submitting}
    />
  );
}

function Centered({ children, lang }: { children: React.ReactNode; lang: Lang }) {
  return (
    <div className={`mx-auto grid min-h-[60vh] w-full max-w-md place-items-center px-5 ${langFont(lang)}`}>
      <div className="w-full">{children}</div>
    </div>
  );
}
