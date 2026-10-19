import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../apiClient';
import { ApiError, type QuizType, type Topic, type Unit } from '../api';
import { STRINGS, fontFor, type Lang } from '../i18n';
import { ORANGE } from '../theme';
import { cardStyle, ErrorNote, Icon, LangToggle, txt } from '../components/ui';

/**
 * The exam -> subject -> unit -> topic drill-down the home screen used to skip.
 *
 * One component covers both levels: with `unitIndex` unset it lists the
 * subject's units, and with one set it lists that unit's topics. They share a
 * header, a back affordance, the quiz-type toggle and the row styling, and
 * splitting them into two files would have duplicated all of it.
 *
 * Units come from the server already grouped three to a unit
 * (listUnitsForSubject), so the grouping stays a server concern and this screen
 * stays a renderer — the same split every other screen here follows.
 */
export function BrowseScreen({
  subjectId,
  subjectName,
  unitIndex,
  lang,
  setLang,
  quizType,
  setQuizType,
  onOpenUnit,
  onStartTopic,
  onStartSubject,
  onBack,
  onUploadTopic
}: {
  subjectId: string;
  subjectName: { en: string; ta: string };
  /** Unset = show units. Set = show the topics inside that unit. */
  unitIndex?: number;
  lang: Lang;
  setLang: (l: Lang) => void;
  quizType: QuizType;
  setQuizType: (t: QuizType) => void;
  onOpenUnit: (index: number) => void;
  onStartTopic: (topicId: number) => void;
  onStartSubject: () => void;
  onBack: () => void;
  /**
   * Admin panel only: shows an upload button on each topic row. Learners never
   * pass it, so their topic rows are unchanged.
   */
  onUploadTopic?: (topic: Topic) => void;
}) {
  const L = STRINGS[lang];
  const [units, setUnits] = useState<Unit[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setUnits(null);
    setError(null);
    api
      .units(subjectId)
      .then((u) => {
        if (!cancelled) setUnits(u);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [subjectId]);

  const name = (o: { en: string; ta: string }) => (lang === 'ta' ? o.ta : o.en);
  const showingTopics = unitIndex !== undefined;
  const unit = showingTopics && units ? units[unitIndex] : null;
  const topics: Topic[] = unit?.topics ?? [];

  // With PYQ chosen, availability is the previous-year count, not the bank
  // size. pickPool() widens its search when a narrowing comes back empty, so
  // offering a topic with no PYQ would quietly serve another subject's paper.
  const pyq = quizType === 'PYQ';
  // ?? 0 rather than trusting the field: the app and the API ship
  // separately, and an older server omits pyq entirely — without this the
  // count renders as NaN and the row stays tappable.
  const countOf = (t: Topic) => (pyq ? (t.pyq ?? 0) : (t.q ?? 0));
  const unitTotal = (u: Unit) => u.topics.reduce((sum, t) => sum + countOf(t), 0);

  // '1 questions' / '1 topics' reads as broken English (and the Tamil
  // plural suffix is just as wrong on a count of one), so both nouns switch to
  // their singular form at n === 1 rather than always taking the plural.
  const questionsLabel = (n: number) => (n === 1 ? L.questionWord : L.questionsWord);
  const topicsLabel = (n: number) => (n === 1 ? L.topicWord : L.topicsWord);

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--tm-page-bg)',
        padding: '18px 16px 40px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14
      }}
    >
      <header style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          onClick={onBack}
          aria-label={L.back}
          style={{
            all: 'unset',
            cursor: 'pointer',
            width: 36,
            height: 36,
            marginLeft: -6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--tm-navy-ink)'
          }}
        >
          <Icon path="M19 12H5m7 7-7-7 7-7" size={20} stroke="currentColor" width={2} />
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={txt(lang, 16.5, 700, 'var(--tm-navy-ink)')}>{name(subjectName)}</div>
          <div style={txt(lang, 11.5, 400, 'var(--tm-muted2)', { marginTop: 1 })}>
            {showingTopics && unit ? name(unit) : L.chooseUnit}
          </div>
        </div>
        {/* A bilingual bank is no use if the language can only be changed two
            screens away, so the toggle follows the learner down the
            drill-down. */}
        <LangToggle lang={lang} setLang={setLang} />
      </header>

      {error && <ErrorNote lang={lang}>{error}</ErrorNote>}

      {units === null && !error && (
        <div style={{ display: 'grid', placeItems: 'center', minHeight: 160 }}>
          <div
            style={{
              height: 6,
              width: 128,
              borderRadius: 999,
              background: 'var(--tm-track-bg)',
              overflow: 'hidden'
            }}
          >
            <div style={{ height: '100%', width: '33%', borderRadius: 999, background: ORANGE }} />
          </div>
        </div>
      )}

      {units !== null && (
        <div style={cardStyle}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10
            }}
          >
            <div style={txt(lang, 15.5, 600, 'var(--tm-text)')}>
              {showingTopics ? L.topicsWord : L.unitsWord}
            </div>
            {/* The kind of paper a tap opens. Kept on both levels so the choice
                is visible at the moment it takes effect. */}
            <div
              style={{
                display: 'flex',
                background: 'var(--tm-chip-bg)',
                borderRadius: 999,
                padding: 3
              }}
            >
              {(
                [
                  { id: 'PRACTICE', label: lang === 'ta' ? 'பயிற்சி' : 'Practice' },
                  { id: 'MOCK_TEST', label: lang === 'ta' ? 'மாதிரி' : 'Mock' },
                  { id: 'PYQ', label: L.pyqLabel }
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setQuizType(t.id)}
                  style={{
                    all: 'unset',
                    cursor: 'pointer',
                    minHeight: 26,
                    padding: '0 10px',
                    borderRadius: 999,
                    fontSize: 11.5,
                    fontWeight: 700,
                    fontFamily: fontFor(lang),
                    display: 'flex',
                    alignItems: 'center',
                    background: quizType === t.id ? ORANGE : 'transparent',
                    color: quizType === t.id ? '#fff' : 'var(--tm-muted2)'
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {showingTopics
              ? topics.map((t) => {
                  const n = countOf(t);
                  return (
                    <Row
                      key={t.id}
                      lang={lang}
                      title={name(t)}
                      sub={
                        n === 0
                          ? pyq
                            ? L.noPyqHere
                            : L.emptyTopic
                          : `${n} ${questionsLabel(n)}`
                      }
                      empty={n === 0}
                      onClick={() => onStartTopic(t.id)}
                      trailing={
                        onUploadTopic && (
                          <button
                            type="button"
                            onClick={() => onUploadTopic(t)}
                            aria-label={`Upload questions to ${t.en}`}
                            title="Upload questions"
                            style={{
                              all: 'unset',
                              cursor: 'pointer',
                              flex: 'none',
                              width: 44,
                              height: 44,
                              marginRight: -8,
                              borderRadius: 10,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: 'var(--tm-navy-ink)'
                            }}
                          >
                            <Icon
                              path="M12 15V4m-4 4 4-4 4 4M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"
                              size={18}
                              stroke="currentColor"
                              width={1.9}
                            />
                          </button>
                        )
                      }
                    />
                  );
                })
              : units.map((u) => {
                  const n = unitTotal(u);
                  return (
                    <Row
                      key={u.index}
                      lang={lang}
                      title={name(u)}
                      sub={
                        n === 0
                          ? pyq
                            ? L.noPyqHere
                            : L.emptyTopic
                          : `${u.topics.length} ${topicsLabel(u.topics.length)} · ${n} ${questionsLabel(n)}`
                      }
                      empty={n === 0}
                      onClick={() => onOpenUnit(u.index)}
                    />
                  );
                })}

            {((showingTopics && topics.length === 0) || (!showingTopics && units.length === 0)) && (
              <div style={txt(lang, 13, 400, 'var(--tm-muted2)', { padding: '10px 0' })}>
                {L.noTopicsYet}
              </div>
            )}
          </div>
        </div>
      )}

      {/* The old behaviour, kept as a deliberate choice rather than the only
          one: a whole-subject paper without picking a topic. */}
      {!showingTopics && units !== null && units.length > 0 && units.some((u) => unitTotal(u) > 0) && (
        <button
          type="button"
          onClick={onStartSubject}
          style={{
            all: 'unset',
            boxSizing: 'border-box',
            cursor: 'pointer',
            width: '100%',
            minHeight: 48,
            borderRadius: 12,
            border: '1.5px solid var(--tm-navy-ink)',
            color: 'var(--tm-navy-ink)',
            fontFamily: fontFor(lang),
            fontSize: 14.5,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {L.wholeSubject}
        </button>
      )}
    </div>
  );
}

/** One tappable row — a unit or a topic; they carry the same furniture. */
function Row({
  lang,
  title,
  sub,
  empty,
  onClick,
  trailing
}: {
  lang: Lang;
  title: string;
  sub: string;
  empty: boolean;
  onClick: () => void;
  /** Extra control beside the row (the admin upload button). */
  trailing?: ReactNode;
}) {
  const row = (
    <button
      type="button"
      onClick={() => !empty && onClick()}
      disabled={empty}
      style={{
        all: 'unset',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        gap: 11,
        padding: '9px 6px',
        margin: '0 -6px',
        borderRadius: 12,
        cursor: empty ? 'default' : 'pointer',
        opacity: empty ? 0.5 : 1
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={txt(lang, 14, 600, 'var(--tm-text)')}>{title}</div>
        <div style={txt(lang, 11.5, 400, 'var(--tm-muted2)', { marginTop: 1 })}>{sub}</div>
      </div>
      {!empty && <Icon path="m9 6 6 6-6 6" size={16} stroke="var(--tm-muted3)" width={2} />}
    </button>
  );
  // Separate from the row button so an empty topic, which cannot be opened
  // for practice, can still be filled by upload.
  if (!trailing) return row;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>{row}</div>
      {trailing}
    </div>
  );
}
