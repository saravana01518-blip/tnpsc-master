import { useEffect, useRef, type ReactNode } from 'react';
import type { Lang } from '../i18n';

/**
 * Presentational pieces shared by QuizScreen and QuizResultScreen.
 *
 * Every one is pure: props in, markup out, no data fetching and no app state.
 * Colours come from the Tailwind theme in index.css, which points at the same
 * --tm-* variables the rest of the app themes with, so these track light/dark
 * without knowing anything about it.
 */

/** Tamil needs a different face and more leading than Latin at the same size. */
export const langFont = (lang: Lang) => (lang === 'ta' ? 'font-tamil leading-relaxed' : 'font-sans');

export interface TimerProps {
  /** Seconds elapsed since the attempt opened. */
  elapsedSecs: number;
  /** When set, the timer counts down from here and warns as it runs out. */
  durationSecs?: number;
  label: string;
  lang: Lang;
}

export function formatClock(totalSecs: number): string {
  const safe = Math.max(0, Math.floor(totalSecs));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function Timer({ elapsedSecs, durationSecs, label, lang }: TimerProps) {
  const counting = typeof durationSecs === 'number';
  const remaining = counting ? Math.max(0, durationSecs - elapsedSecs) : elapsedSecs;
  // Under a minute is the point where a candidate needs to feel it.
  const urgent = counting && remaining <= 60;

  return (
    <div
      className={[
        'flex items-center gap-1.5 rounded-full px-3 py-1.5 tabular-nums transition-colors',
        urgent ? 'bg-wrong/12 text-wrong' : 'bg-chip text-muted-2'
      ].join(' ')}
      role="timer"
      aria-label={label}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      <span className={`text-[13px] font-bold ${langFont(lang)}`}>{formatClock(remaining)}</span>
    </div>
  );
}

export interface ProgressBarProps {
  /** 1-based position of the question on screen. */
  current: number;
  total: number;
  /** Announced to screen readers; caller supplies it already translated. */
  valueText: string;
}

export function ProgressBar({ current, total, valueText }: ProgressBarProps) {
  const pct = total > 0 ? (current / total) * 100 : 0;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={current}
      aria-valuetext={valueText}
      className="h-1.5 w-full overflow-hidden rounded-full bg-edge"
    >
      <div
        className="h-full rounded-full bg-orange transition-[width] duration-300 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/** How an option should be drawn once the paper decides to show the truth. */
export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'muted';

export interface OptionRowProps {
  label: string;
  letter: string;
  state: OptionState;
  disabled?: boolean;
  onSelect?: () => void;
  lang: Lang;
}

const OPTION_SHELL: Record<OptionState, string> = {
  idle: 'border-edge bg-card',
  selected: 'border-orange bg-orange/8',
  correct: 'border-correct bg-correct/10',
  wrong: 'border-wrong bg-wrong/10',
  muted: 'border-edge bg-card opacity-60'
};

const OPTION_LETTER: Record<OptionState, string> = {
  idle: 'bg-chip text-ink-navy-2',
  selected: 'bg-orange text-on-orange',
  correct: 'bg-correct text-on-status',
  wrong: 'bg-wrong text-on-status',
  muted: 'bg-chip text-muted-3'
};

export function OptionRow({ label, letter, state, disabled, onSelect, lang }: OptionRowProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={state === 'selected'}
      className={[
        'flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left transition-colors',
        'min-h-12 active:scale-[0.995]',
        OPTION_SHELL[state],
        disabled ? 'cursor-default' : 'cursor-pointer'
      ].join(' ')}
    >
      <span
        className={[
          'flex size-7 flex-none items-center justify-center rounded-lg text-[13px] font-bold font-sans',
          OPTION_LETTER[state]
        ].join(' ')}
        aria-hidden="true"
      >
        {letter}
      </span>
      <span className={`min-w-0 flex-1 text-[15px] text-ink ${langFont(lang)}`}>{label}</span>
      {state === 'correct' && <Tick className="text-correct" />}
      {state === 'wrong' && <Cross className="text-wrong" />}
    </button>
  );
}

function Tick({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`size-[18px] flex-none ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m4.5 12.5 5 5 10-11" />
    </svg>
  );
}

function Cross({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`size-[18px] flex-none ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export interface ExplainPanelProps {
  lang: Lang;
  correctAnswer: string;
  explanation?: string | null;
  samacheerRef?: string | null;
  memoryTip?: string | null;
  /**
   * During a quiz: how the learner's own pick went, shown as a headline.
   * Omitted on the review list, where each row already says so.
   */
  verdict?: { correct: boolean; title: string };
  labels: {
    correctAnswer: string;
    explanation: string;
    samacheer: string;
    memory: string;
  };
}

/** The teaching half of a practice question — shown only once answered. */
export function ExplainPanel({
  lang,
  correctAnswer,
  explanation,
  samacheerRef,
  memoryTip,
  verdict,
  labels
}: ExplainPanelProps) {
  const font = langFont(lang);
  const ref = useRef<HTMLDivElement>(null);

  // The panel opens under the options, often below the fold and behind the
  // pinned Previous / Next bar; bring it into view once, as it appears.
  // Keyed on presence, not the object: the quiz re-renders every clock tick.
  const hasVerdict = verdict !== undefined;
  useEffect(() => {
    if (!hasVerdict) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    ref.current?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [hasVerdict]);

  // A right answer needs no "the correct answer was" line repeating it.
  const showAnswer = !verdict?.correct;

  return (
    <div
      ref={ref}
      // Leaves room for the pinned bar when scrolled into view.
      className={`mt-3 scroll-mb-36 rounded-xl border p-3.5 ${
        verdict ? (verdict.correct ? 'border-correct bg-correct/8' : 'border-wrong bg-wrong/8') : 'border-edge bg-card'
      }`}
    >
      {verdict && (
        <div className="flex items-center gap-2.5" role="status" aria-live="polite">
          <span
            className={`grid size-7 flex-none place-items-center rounded-full text-on-status ${
              verdict.correct ? 'bg-correct' : 'bg-wrong'
            }`}
          >
            {verdict.correct ? <Tick className="size-4!" /> : <Cross className="size-4!" />}
          </span>
          <p className={`text-[16px] font-bold text-ink ${font}`}>{verdict.title}</p>
        </div>
      )}

      {showAnswer && (
        <>
          <Kicker className={verdict ? 'mt-3' : ''}>{labels.correctAnswer}</Kicker>
          <p className={`mt-1 text-[15px] font-semibold text-ink-navy ${font}`}>{correctAnswer}</p>
        </>
      )}

      {explanation && (
        <>
          <Kicker className="mt-3.5">{labels.explanation}</Kicker>
          <p className={`mt-1 text-[14px] leading-relaxed text-ink ${font}`}>{explanation}</p>
        </>
      )}

      {samacheerRef && (
        <p className={`mt-3 text-[12px] font-medium text-muted-2 ${font}`}>
          {labels.samacheer} · {samacheerRef}
        </p>
      )}

      {memoryTip && (
        <div className="mt-3 rounded-lg bg-orange/10 p-2.5">
          <Kicker className="text-orange-ink">{labels.memory}</Kicker>
          <p className={`mt-1 text-[13px] leading-snug text-ink ${font}`}>{memoryTip}</p>
        </div>
      )}
    </div>
  );
}

export function Kicker({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`font-sans text-[12px] font-bold tracking-[0.14em] text-muted-3 uppercase ${className}`}
    >
      {children}
    </div>
  );
}

export interface ScoreRingProps {
  correct: number;
  total: number;
  pct: number;
  caption: string;
  lang: Lang;
}

export function ScoreRing({ correct, total, pct, caption, lang }: ScoreRingProps) {
  const RADIUS = 47;
  const circumference = 2 * Math.PI * RADIUS;
  const filled = circumference * (Math.min(100, Math.max(0, pct)) / 100);

  return (
    <div className="relative grid size-[124px] place-items-center">
      <svg className="absolute -rotate-90" width="124" height="124" viewBox="0 0 124 124" aria-hidden="true">
        <circle cx="62" cy="62" r={RADIUS} fill="none" stroke="var(--color-track)" strokeWidth="10" />
        <circle
          cx="62"
          cy="62"
          r={RADIUS}
          fill="none"
          stroke="var(--color-orange)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
          className="transition-[stroke-dasharray] duration-700 ease-out"
        />
      </svg>
      <div className="text-center">
        <div className="font-sans text-[26px] leading-none font-bold tabular-nums text-ink">
          {correct}
          <span className="text-[17px] text-muted-2">/{total}</span>
        </div>
        <div className={`mt-1 text-[12px] font-bold tracking-[0.14em] text-muted-3 uppercase ${langFont(lang)}`}>
          {caption}
        </div>
      </div>
    </div>
  );
}

export function StatTile({
  label,
  value,
  tone = 'ink',
  lang
}: {
  label: string;
  value: string;
  tone?: 'ink' | 'correct' | 'wrong' | 'muted';
  lang: Lang;
}) {
  const toneClass = {
    ink: 'text-ink',
    correct: 'text-correct',
    wrong: 'text-wrong',
    muted: 'text-muted-2'
  }[tone];

  return (
    <div className="flex-1 rounded-2xl border border-edge bg-card px-3 py-3.5 text-center">
      <div className={`font-sans text-[20px] font-bold tabular-nums ${toneClass}`}>{value}</div>
      <div className={`mt-0.5 text-[12px] font-medium text-muted-2 ${langFont(lang)}`}>{label}</div>
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[20px] border border-edge bg-card p-5 shadow-[0_4px_18px_rgba(16,36,82,0.06)] ${className}`}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, lang }: { children: ReactNode; lang: Lang }) {
  return <div className={`text-[16px] font-semibold text-ink ${langFont(lang)}`}>{children}</div>;
}

/**
 * Puts each numbered statement of a multi-statement question on its own line.
 * The bank stores "(i) ... (ii) ... (iii) ..." and "Assertion [A]: ... Reason
 * [R]: ..." as one run of text, which reads as a wall. Render the result with
 * `whitespace-pre-line`. Only a marker that follows a space is split, so
 * "(i) only" at the very start, or "(1802)" inside a sentence, stays put.
 */
export function formatQuestion(text: string): string {
  return text
    .replace(/\s+(\((?:i{1,3}|iv|v|vi{0,3}|[1-9])\)\s)/g, '\n$1')
    // Tamil papers write the same labels as கூற்று / காரணம்.
    .replace(/\s+((?:Assertion|Reason|கூற்று|காரணம்)\s*[[(][AR][\])])/g, '\n$1')
    .trim();
}
