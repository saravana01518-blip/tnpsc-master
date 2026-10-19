import { useEffect, useRef, useState } from 'react';
import { api } from '../apiClient';
import { ApiError, type QuizResult, type QuizType, type StartQuizResponse } from '../api';
import { STRINGS, type Lang } from '../i18n';
import { Card, langFont } from './components';
import { QuizScreen, type AnswerMap } from './QuizScreen';
import { QuizResultScreen } from './QuizResultScreen';
import { Loading } from '../components/ui';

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

/** A network failure, as opposed to the server answering with an error. */
const isNetwork = (err: unknown) => err instanceof ApiError && err.isNetworkError;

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
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [attemptKey, setAttemptKey] = useState(0);
  const [answerFailed, setAnswerFailed] = useState(false);
  // A ref beside the state: two taps in one frame both read submitting as
  // false, and each sent its own submit request.
  const submitLock = useRef(false);

  // Answers still on their way to the server, and the ones that did not make
  // it. Submit waits on the first and resends the second: before, an answer
  // picked just before tapping Submit could reach the server after it,
  // be refused as late, and score as skipped with nothing on screen to say so.
  const pending = useRef(new Set<Promise<void>>());
  const failed = useRef(new Map<number, number | null>());
  // The last send for each question. A changed pick waits for the one before
  // it: sent side by side, the older request could land second and overwrite
  // the newer pick on the server, or its late success could erase the newer
  // one's failure so it was never resent.
  const lastSend = useRef(new Map<number, Promise<void>>());

  useEffect(() => {
    let cancelled = false;
    setAttempt(null);
    setResult(null);
    setError(null);
    setSubmitError(null);
    pending.current.clear();
    failed.current.clear();
    lastSend.current.clear();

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

  function sendAnswer(sessionId: string, questionId: number, optionId: number | null) {
    // Never rejects: the catch below settles every send.
    const before = lastSend.current.get(questionId) ?? Promise.resolve();
    const p: Promise<void> = before
      .then(() => api.answer(sessionId, questionId, optionId))
      .then(() => {
        failed.current.delete(questionId);
      })
      .catch((err) => {
        // Only a lost connection is worth resending. A refusal from the server
        // (for instance an answer that was already final) will not change.
        if (isNetwork(err)) failed.current.set(questionId, optionId);
        else failed.current.delete(questionId);
      })
      .finally(() => {
        pending.current.delete(p);
        if (lastSend.current.get(questionId) === p) lastSend.current.delete(questionId);
        setAnswerFailed(failed.current.size > 0);
      });
    pending.current.add(p);
    lastSend.current.set(questionId, p);
    return p;
  }

  async function handleSubmit(_answers: AnswerMap, timeTakenSecs: number) {
    if (!attempt || submitting || submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      // Every answer the learner picked must be on the server before the paper
      // is closed, or it is lost.
      await Promise.allSettled([...pending.current]);
      for (const [questionId, optionId] of [...failed.current]) {
        await sendAnswer(attempt.sessionId, questionId, optionId);
      }
      if (failed.current.size > 0) {
        setSubmitError(L.answersPending);
        return;
      }
      setResult(await api.submitQuiz(attempt.sessionId, timeTakenSecs));
    } catch (err) {
      // Stay on the paper. Its answers are on the server and the attempt is
      // still open, so trying again is safe -- before, this replaced the quiz
      // with a dead-end error and the finished attempt was simply lost.
      setSubmitError(isNetwork(err) ? L.submitFailed : err instanceof ApiError ? err.message : String(err));
    } finally {
      submitLock.current = false;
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
        <Loading lang={lang} label={STRINGS[lang].loading} />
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
        attempt.quizType === 'MOCK_TEST' && attempt.questions.length > 0
          ? attempt.questions.length * MOCK_SECONDS_PER_QUESTION
          : undefined
      }
      showTimer={attempt.timerOn}
      // Sent as they happen, so a killed app loses nothing — the server already
      // holds a row per question from the moment the session opened.
      onAnswer={(questionId, optionId) => {
        void sendAnswer(attempt.sessionId, questionId, optionId);
      }}
      answerFailed={answerFailed}
      submitError={submitError}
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
