import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Question, QuizType } from '../api';
import { STRINGS, type Lang } from '../i18n';
import {
  Card,
  ExplainPanel,
  Kicker,
  OptionRow,
  ProgressBar,
  Timer,
  formatClock,
  formatQuestion,
  langFont,
  type OptionState
} from './components';
import { LangToggle } from '../components/ui';

/** questionId -> chosen optionId, or null once deliberately skipped. */
export type AnswerMap = Record<number, number | null>;

export interface QuizScreenProps {
  /** The paper, in order. Empty is handled, not assumed away. */
  questions: Question[];
  lang: Lang;
  /** Optional: when given, the paper carries its own language switch. */
  setLang?: (l: Lang) => void;
  quizType: QuizType;
  /**
   * Whether the answer key may be shown as the learner goes. False for a mock
   * test, where the questions arrive without `ok` flags at all.
   */
  reveal: boolean;
  /** Counts down when set; counts up when omitted. Only a mock test sets it. */
  durationSecs?: number;
  /** The learner can turn the clock off; the deadline still applies. */
  showTimer?: boolean;
  /** Fired on every pick so the attempt survives the app being killed. */
  onAnswer?: (questionId: number, optionId: number | null) => void;
  /** Fired once, with the elapsed seconds the server should record. */
  onSubmit: (answers: AnswerMap, timeTakenSecs: number) => void;
  onExit?: () => void;
  submitting?: boolean;
  /** True once an answer failed to reach the server, so the learner is told. */
  answerFailed?: boolean;
  /** Why the last submit failed; the paper stays open so it can be retried. */
  submitError?: string | null;
}

export function QuizScreen({
  questions,
  lang,
  setLang,
  quizType,
  reveal,
  durationSecs,
  showTimer = true,
  onAnswer,
  onSubmit,
  onExit,
  submitting = false,
  answerFailed = false,
  submitError = null
}: QuizScreenProps) {
  const L = STRINGS[lang];
  const font = langFont(lang);

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [elapsed, setElapsed] = useState(0);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);

  const total = questions.length;
  const question = questions[index];

  // One interval for the whole attempt. Storing the start time rather than
  // counting ticks keeps the clock honest when the WebView throttles timers in
  // the background, which Android does aggressively.
  const startedAt = useRef(Date.now());
  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt.current) / 1000));
    }, 500);
    return () => clearInterval(id);
  }, []);

  const answeredCount = useMemo(
    () => Object.values(answers).filter((v) => v !== null && v !== undefined).length,
    [answers]
  );

  const submit = useCallback(() => {
    if (submitting) return;
    setConfirmSubmit(false);
    onSubmit(answers, Math.floor((Date.now() - startedAt.current) / 1000));
  }, [answers, onSubmit, submitting]);

  // Submitting is final, so a paper with unanswered questions asks first.
  // (Running out of time on a mock test still submits straight away.)
  const unanswered = total - answeredCount;
  const requestSubmit = () => (unanswered > 0 ? setConfirmSubmit(true) : submit());

  // A timed paper submits itself. The learner does not get to sit past the bell.
  // total > 0: an empty paper has a duration of 0, which counted as out of
  // time on the first render and submitted nothing.
  const outOfTime = total > 0 && typeof durationSecs === 'number' && elapsed >= durationSecs;
  const submittedRef = useRef(false);
  useEffect(() => {
    if (outOfTime && !submittedRef.current) {
      submittedRef.current = true;
      submit();
    }
  }, [outOfTime, submit]);

  // Escape closes whichever of the three dialogs is open.
  const anyDialog = mapOpen || confirmExit || confirmSubmit;
  useEffect(() => {
    if (!anyDialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMapOpen(false);
      setConfirmExit(false);
      setConfirmSubmit(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [anyDialog]);

  if (total === 0) {
    return (
      <Shell lang={lang}>
        <Card className="mt-6 text-center">
          <p className={`text-[14px] text-muted-1 ${font}`}>{L.noQuestions}</p>
          {onExit && (
            <button
              onClick={onExit}
              className={`mt-4 min-h-12 w-full rounded-xl border-[1.5px] border-ink-navy text-[15px] font-semibold text-ink-navy ${font}`}
            >
              {L.backHome}
            </button>
          )}
        </Card>
      </Shell>
    );
  }

  const selected = answers[question.id];
  const hasAnswered = selected !== undefined && selected !== null;
  // A practice question locks once answered — re-picking after seeing the key
  // would make the score meaningless.
  const correctOption = question.opts.find((o) => o.ok);
  // Needs a correct option to show: the validator allows a question with
  // none, and locking it gave a red pick, no explanation and no way to change.
  const showKey = reveal && hasAnswered && !!correctOption;

  const stateFor = (optionId: number): OptionState => {
    if (!showKey) return selected === optionId ? 'selected' : 'idle';
    if (correctOption?.id === optionId) return 'correct';
    if (selected === optionId) return 'wrong';
    return 'muted';
  };

  function pick(optionId: number) {
    if (showKey) return;
    setAnswers((prev) => ({ ...prev, [question.id]: optionId }));
    onAnswer?.(question.id, optionId);
  }

  function skip() {
    if (answers[question.id] === undefined) {
      setAnswers((prev) => ({ ...prev, [question.id]: null }));
      onAnswer?.(question.id, null);
    }
    goNext();
  }

  const goNext = () => setIndex((i) => Math.min(total - 1, i + 1));
  const goPrev = () => setIndex((i) => Math.max(0, i - 1));
  const isLast = index === total - 1;

  // Falls back to the other language rather than rendering an empty string:
  // a question with no Tamil is still worth reading in English.
  // || rather than ??: an empty string is as missing as a null here.
  const text = (en?: string | null, ta?: string | null) =>
    (lang === 'ta' ? ta || en : en || ta) || '';

  return (
    <Shell lang={lang}>
      {/* Pinned: question counter, clock, language switch and progress stay in view while a
          long question scrolls under them. */}
      <div className="sticky top-[env(safe-area-inset-top,0px)] z-20 -mx-5 -mt-4 bg-page px-5 pt-2 pb-1">
      <header className="flex items-center justify-between gap-3">
        <button
          onClick={() => (onExit ? setConfirmExit(true) : undefined)}
          aria-label={L.exitQuiz}
          className="-ml-3 grid size-11 place-items-center text-ink-navy"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5m7 7-7-7 7-7" />
          </svg>
        </button>

        {/* The counter opens the question map: jump to any question, and see
            which are still unanswered. */}
        <button
          onClick={() => setMapOpen(true)}
          aria-haspopup="dialog"
          className={`flex min-h-11 items-center gap-1 rounded-lg px-2 text-[13px] font-semibold tabular-nums text-muted-1 ${font}`}
        >
          {L.questionOf} {index + 1} {L.of} {total}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>

        {showTimer ? (
          <Timer elapsedSecs={elapsed} durationSecs={durationSecs} label={L.timeLeft} lang={lang} />
        ) : (
          <span className="size-10" />
        )}
      </header>
      {/* Questions are bilingual, so the switch has to be reachable while one
          is on screen. It shares the progress row rather than taking a row of
          its own above the question. */}
      <div className="mt-1 flex items-center gap-3">
        <div className="flex-1">
          <ProgressBar
            current={index + 1}
            total={total}
            valueText={`${L.questionOf} ${index + 1} ${L.of} ${total}`}
          />
        </div>
        {setLang && <LangToggle lang={lang} setLang={setLang} />}
      </div>
      </div>

      {answerFailed && (
        <div
          role="alert"
          className={`mt-3 rounded-xl px-3 py-2 text-[13px] ${font}`}
          style={{ background: 'var(--tm-error-bg)', color: 'var(--tm-wrong)' }}
        >
          {L.answerNotSaved}
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className={`mt-3 flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] ${font}`}
          style={{ background: 'var(--tm-error-bg)', color: 'var(--tm-wrong)' }}
        >
          <span className="flex-1">{submitError}</span>
          <button
            onClick={submit}
            disabled={submitting}
            className={`min-h-11 flex-none rounded-lg bg-orange px-3 text-[13px] font-bold text-on-orange disabled:opacity-60 ${font}`}
          >
            {submitting ? L.submitting : L.retrySubmit}
          </button>
        </div>
      )}


      <Card className="mt-4">
        <Kicker>{text(question.topicEn, question.topicTa)}</Kicker>
        <h1 className={`mt-2 text-[16px] leading-relaxed font-medium whitespace-pre-line text-ink ${font}`}>
          {formatQuestion(text(question.en, question.ta))}
        </h1>

        <div className="mt-4 flex flex-col gap-2.5">
          {question.opts.map((opt, i) => (
            <OptionRow
              key={opt.id}
              letter={String.fromCharCode(65 + i)}
              label={text(opt.en, opt.ta)}
              state={stateFor(opt.id)}
              disabled={showKey || submitting}
              onSelect={() => pick(opt.id)}
              lang={lang}
            />
          ))}
        </div>

        {showKey && correctOption && (
          <ExplainPanel
            lang={lang}
            correctAnswer={text(correctOption.en, correctOption.ta)}
            explanation={text(question.expEn, question.expTa)}
            samacheerRef={question.ref}
            memoryTip={text(question.tipEn, question.tipTa)}
            verdict={{
              correct: selected === correctOption.id,
              title: selected === correctOption.id ? L.fbCorrect : L.fbWrong
            }}
            labels={{
              correctAnswer: L.correctAnswer,
              explanation: L.explanation,
              samacheer: L.samacheer,
              memory: L.memory
            }}
          />
        )}
      </Card>

      {/* Pinned to the bottom of the screen so a long question or an open
          explanation never pushes Previous / Next out of reach. The page colour
          behind it hides content scrolling underneath, and the extra bottom
          padding keeps it clear of the Android gesture bar. */}
      <div className="sticky bottom-0 z-10 -mx-5 mt-4 border-t border-edge bg-page px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
        <nav className="flex items-center gap-2.5">
          <button
            onClick={goPrev}
            disabled={index === 0}
            className={`min-h-12 flex-1 rounded-xl border-[1.5px] border-edge bg-card text-[15px] font-semibold text-ink-navy disabled:opacity-40 ${font}`}
          >
            {L.previous}
          </button>

          {isLast ? (
            <button
              onClick={requestSubmit}
              disabled={submitting}
              className={`min-h-12 flex-1 rounded-xl bg-orange text-[15px] font-bold text-on-orange shadow-[0_6px_16px_rgba(240,145,45,0.3)] disabled:opacity-60 ${font}`}
            >
              {submitting ? L.submitting : L.submitQuiz}
            </button>
          ) : (
            <button
              onClick={hasAnswered ? goNext : skip}
              className={`min-h-12 flex-1 rounded-xl bg-orange text-[15px] font-bold text-on-orange shadow-[0_6px_16px_rgba(240,145,45,0.3)] ${font}`}
            >
              {L.next}
            </button>
          )}
        </nav>

        {/* Mock papers hide the count of what's left; practice papers show it. */}
        {quizType !== 'MOCK_TEST' && (
          <p className={`mt-2 text-center text-[12px] text-muted-1 ${font}`}>
            {L.answeredOf.replace('{n}', String(answeredCount)).replace('{t}', String(total))}
          </p>
        )}
      </div>

      {mapOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-black/40 p-4 sm:place-items-center"
          onClick={() => setMapOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[20px] border border-edge bg-card p-5"
            role="dialog"
            aria-modal="true"
            aria-label={L.mapTitle}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className={`text-[16px] font-bold text-ink ${font}`}>{L.mapTitle}</p>
              <button
                onClick={() => setMapOpen(false)}
                aria-label={L.close}
                className="-mr-2 grid size-11 place-items-center text-muted-1"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Answered / not answered only: never right or wrong, so a mock
                test's map gives nothing away. */}
            <div className="mt-3 grid max-h-[50vh] grid-cols-5 gap-2 overflow-auto p-1">
              {questions.map((q, i) => {
                const done = answers[q.id] !== undefined && answers[q.id] !== null;
                const here = i === index;
                return (
                  <button
                    key={q.id}
                    onClick={() => {
                      setIndex(i);
                      setMapOpen(false);
                    }}
                    aria-current={here ? 'step' : undefined}
                    aria-label={`${L.questionOf} ${i + 1}, ${done ? L.mapAnswered : L.mapNotAnswered}`}
                    className={`grid min-h-11 place-items-center rounded-lg text-[14px] font-semibold tabular-nums ${
                      done ? 'bg-ink-navy text-[var(--tm-on-navy)]' : 'bg-chip text-ink'
                    } ${here ? 'ring-2 ring-orange ring-offset-2 ring-offset-card' : ''}`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>

            <div className={`mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted-1 ${font}`}>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded bg-ink-navy" />
                {L.mapAnswered}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded bg-chip ring-1 ring-edge" />
                {L.mapNotAnswered}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded ring-2 ring-orange" />
                {L.mapCurrent}
              </span>
            </div>
          </div>
        </div>
      )}

      {confirmExit && onExit && (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/40 p-4 sm:place-items-center">
          <div
            className="w-full max-w-md rounded-[20px] border border-edge bg-card p-5"
            role="dialog"
            aria-modal="true"
            aria-label={L.exitQuiz}
          >
            <p className={`text-[15px] leading-relaxed text-ink ${font}`}>{L.exitConfirm}</p>
            <div className="mt-4 flex gap-2.5">
              <button
                onClick={() => setConfirmExit(false)}
                className={`min-h-12 flex-1 rounded-xl bg-navy text-[15px] font-bold text-white ${font}`}
              >
                {L.stay}
              </button>
              <button
                onClick={onExit}
                className={`min-h-12 flex-1 rounded-xl border-[1.5px] border-edge bg-card text-[15px] font-semibold text-muted-1 ${font}`}
              >
                {L.leave}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmSubmit && (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/40 p-4 sm:place-items-center">
          <div
            className="w-full max-w-md rounded-[20px] border border-edge bg-card p-5"
            role="dialog"
            aria-modal="true"
            aria-label={L.submitQuiz}
          >
            <p className={`text-[15px] leading-relaxed text-ink ${font}`}>
              {L.submitConfirm.replace('{n}', String(unanswered))}
            </p>
            <div className="mt-4 flex gap-2.5">
              <button
                onClick={() => setConfirmSubmit(false)}
                className={`min-h-12 flex-1 rounded-xl bg-navy text-[15px] font-bold text-white ${font}`}
              >
                {L.keepAnswering}
              </button>
              <button
                onClick={submit}
                className={`min-h-12 flex-1 rounded-xl border-[1.5px] border-edge bg-card text-[15px] font-semibold text-muted-1 ${font}`}
              >
                {L.submitAnyway}
              </button>
            </div>
          </div>
        </div>
      )}

      {outOfTime && (
        <p className={`mt-3 text-center text-[13px] font-semibold text-wrong ${font}`}>
          {L.timeUp} · {formatClock(durationSecs ?? 0)}
        </p>
      )}
    </Shell>
  );
}

function Shell({ children, lang }: { children: React.ReactNode; lang: Lang }) {
  return (
    <div className={`mx-auto min-h-full w-full max-w-md px-5 pt-4 pb-8 ${langFont(lang)}`}>
      {children}
    </div>
  );
}
