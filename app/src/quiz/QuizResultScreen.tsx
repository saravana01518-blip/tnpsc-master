import { useState } from 'react';
import type { QuizResult, ReviewQuestion, TopicBreakdown } from '../api';
import { STRINGS, type Lang } from '../i18n';
import {
  Card,
  ExplainPanel,
  Kicker,
  ScoreRing,
  SectionTitle,
  StatTile,
  formatClock,
  formatQuestion,
  langFont
} from './components';

export interface QuizResultScreenProps {
  /** The submission summary, exactly as the server returned it. */
  result: QuizResult;
  lang: Lang;
  onRetry?: () => void;
  onHome: () => void;
}

export function QuizResultScreen({ result, lang, onRetry, onHome }: QuizResultScreenProps) {
  const L = STRINGS[lang];
  const font = langFont(lang);

  return (
    <div className={`mx-auto min-h-full w-full max-w-md px-5 pt-4 pb-8 ${font}`}>
      {/* Pinned so the title stays while the review list scrolls. */}
      <header className="sticky top-[env(safe-area-inset-top,0px)] z-20 -mx-5 -mt-4 bg-page px-5 pt-3 pb-1">
        <h1 className={`text-[20px] font-bold text-ink-navy ${font}`}>{L.result}</h1>
        <p className={`mt-0.5 text-[13px] text-muted-2 ${font}`}>{L.resultSub}</p>
      </header>

      <Card className="mt-4 flex flex-col items-center">
        <ScoreRing
          correct={result.correct}
          total={result.total}
          pct={result.accuracyPct}
          caption={L.score}
          lang={lang}
        />
        <div className={`mt-3 text-[13px] font-semibold text-muted-1 ${font}`}>
          {L.timeTaken} · <span className="tabular-nums">{formatClock(result.timeTakenSecs)}</span>
        </div>
      </Card>

      <div className="mt-3 flex gap-2.5">
        <StatTile lang={lang} label={L.correct} value={String(result.correct)} tone="correct" />
        <StatTile lang={lang} label={L.wrong} value={String(result.wrong)} tone="wrong" />
        <StatTile lang={lang} label={L.skipped} value={String(result.skipped)} tone="muted" />
      </div>

      {(result.strong.length > 0 || result.weak.length > 0) && (
        <Card className="mt-3">
          {result.strong.length > 0 && (
            <TopicList lang={lang} title={L.strongTopics} topics={result.strong} tone="correct" />
          )}
          {result.weak.length > 0 && (
            <div className={result.strong.length > 0 ? 'mt-4' : ''}>
              <TopicList lang={lang} title={L.weakTopics} topics={result.weak} tone="wrong" />
            </div>
          )}
        </Card>
      )}

      <div className="mt-5">
        <SectionTitle lang={lang}>{L.reviewAnswers}</SectionTitle>
        <p className={`mt-0.5 text-[12px] text-muted-3 ${font}`}>{L.reviewSub}</p>

        <div className="mt-3 flex flex-col gap-2.5">
          {result.review.map((q, i) => (
            <ReviewCard key={q.id} question={q} position={i + 1} lang={lang} />
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-2.5">
        {onRetry && (
          <button
            onClick={onRetry}
            className={`min-h-12 w-full rounded-xl bg-orange text-[15px] font-bold text-on-orange shadow-[0_6px_16px_rgba(240,145,45,0.3)] ${font}`}
          >
            {L.retry}
          </button>
        )}
        <button
          onClick={onHome}
          className={`min-h-12 w-full rounded-xl border-[1.5px] border-edge bg-card text-[15px] font-semibold text-ink-navy ${font}`}
        >
          {L.backHome}
        </button>
      </div>
    </div>
  );
}

function TopicList({
  lang,
  title,
  topics,
  tone
}: {
  lang: Lang;
  title: string;
  topics: TopicBreakdown[];
  tone: 'correct' | 'wrong';
}) {
  const font = langFont(lang);
  const dot = tone === 'correct' ? 'bg-correct' : 'bg-wrong';
  const pctClass = tone === 'correct' ? 'text-correct' : 'text-wrong';

  return (
    <div>
      <Kicker>{title}</Kicker>
      <ul className="mt-2 flex flex-col gap-1.5">
        {topics.map((t) => (
          <li key={t.en} className="flex items-center gap-2.5">
            <span className={`size-1.5 flex-none rounded-full ${dot}`} aria-hidden="true" />
            <span className={`min-w-0 flex-1 truncate text-[13px] text-ink ${font}`}>
              {(lang === 'ta' ? t.ta || t.en : t.en || t.ta) || ''}
            </span>
            <span className={`flex-none font-sans text-[13px] font-bold tabular-nums ${pctClass}`}>
              {t.pct}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * One reviewed question. Collapsed it shows the verdict; expanded it shows the
 * options as answered, plus the explanation — the same panel the practice
 * screen uses, so the two never drift apart.
 */
function ReviewCard({
  question,
  position,
  lang
}: {
  question: ReviewQuestion;
  position: number;
  lang: Lang;
}) {
  const L = STRINGS[lang];
  const font = langFont(lang);
  const [open, setOpen] = useState(false);

  // Either language will do when the chosen one is missing or empty: a blank
  // question or option in a review is worse than one in the other language.
  const text = (en?: string | null, ta?: string | null) => (lang === 'ta' ? ta || en : en || ta) || '';
  const correctOption = question.opts.find((o) => o.ok);
  const chosen = question.opts.find((o) => o.id === question.selectedOptionId);
  const skipped = question.selectedOptionId === null;

  const verdict = skipped
    ? { label: L.skipped, chip: 'bg-chip text-muted-2' }
    : question.isCorrect
      ? { label: L.correct, chip: 'bg-correct/12 text-correct' }
      : { label: L.incorrect, chip: 'bg-wrong/12 text-wrong' };

  const panelId = `review-panel-${question.id}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-edge bg-card">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-start gap-3 p-3.5 text-left"
      >
        <span className="mt-0.5 grid size-6 flex-none place-items-center rounded-md bg-chip font-sans text-[12px] font-bold text-ink-navy-2 tabular-nums">
          {position}
        </span>

        <span className="min-w-0 flex-1">
          <span className={`line-clamp-2 block text-[14px] leading-snug font-medium text-ink ${font}`}>
            {text(question.en, question.ta)}
          </span>
          <span
            className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[12px] font-bold ${verdict.chip} ${font}`}
          >
            {verdict.label}
          </span>
        </span>

        <svg
          className={`mt-1 size-[18px] flex-none text-muted-3 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div id={panelId} className="border-t border-hairline px-3.5 pt-3 pb-4">
          <p className={`text-[14px] leading-relaxed font-medium whitespace-pre-line text-ink ${font}`}>
            {formatQuestion(text(question.en, question.ta))}
          </p>

          <div className="mt-3 flex flex-col gap-1.5">
            {question.opts.map((opt, i) => {
              const isCorrect = opt.ok === true;
              const isChosen = opt.id === question.selectedOptionId;
              const shell = isCorrect
                ? 'border-correct bg-correct/10'
                : isChosen
                  ? 'border-wrong bg-wrong/10'
                  : 'border-edge opacity-70';
              return (
                <div
                  key={opt.id}
                  className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 ${shell}`}
                >
                  <span className="font-sans text-[12px] font-bold text-muted-2">
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span className={`min-w-0 flex-1 text-[13px] text-ink ${font}`}>
                    {text(opt.en, opt.ta)}
                  </span>
                </div>
              );
            })}
          </div>

          <p className={`mt-2.5 text-[12px] text-muted-2 ${font}`}>
            {L.yourAnswer}: {skipped ? L.notAnswered : text(chosen?.en, chosen?.ta)}
          </p>

          {correctOption && (
            <ExplainPanel
              lang={lang}
              correctAnswer={text(correctOption.en, correctOption.ta)}
              explanation={text(question.expEn, question.expTa)}
              samacheerRef={question.ref}
              memoryTip={text(question.tipEn, question.tipTa)}
              labels={{
                correctAnswer: L.correctAnswer,
                explanation: L.explanation,
                samacheer: L.samacheer,
                memory: L.memory
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
