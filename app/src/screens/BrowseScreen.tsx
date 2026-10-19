import { useEffect, useState } from 'react';
import { api } from '../apiClient';
import { ApiError, type QuizType, type Topic, type Unit } from '../api';
import { STRINGS, fontFor, type Lang } from '../i18n';
import { ORANGE } from '../theme';
import { cardStyle, ErrorNote, Icon, Loading, StickyHeader, txt } from '../components/ui';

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
  quizType: QuizType;
  setQuizType: (t: QuizType) => void;
  onOpenUnit: (index: number) => void;
  onStartTopic: (topicId: number, topicName: { en: string; ta: string }) => void;
  onStartSubject: () => void;
  onBack: () => void;
  /**
   * Admin panel only: tapping a topic opens its upload page instead of starting
   * a quiz, and the row shows an upload icon instead of the chevron. Learners
   * never pass it, so their topic rows are unchanged.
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
  // By the unit's own index, not its array position: the row hands over
  // u.index, and the two only agree while the server numbers units 0, 1, 2...
  const unit = showingTopics && units ? (units.find((u) => u.index === unitIndex) ?? null) : null;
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

  // '1 questions' reads as broken English (and the Tamil plural suffix is just
  // as wrong on a count of one), so the noun switches to its singular at n === 1.
  const questionsLabel = (n: number) => (n === 1 ? L.questionWord : L.questionsWord);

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
      <StickyHeader gutter={16} style={{ margin: '-18px -16px 0', padding: '4px 16px 0' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          onClick={onBack}
          aria-label={L.back}
          style={{
            all: 'unset',
            cursor: 'pointer',
            width: 44,
            height: 44,
            marginLeft: -10,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--tm-navy-ink)'
          }}
        >
          <Icon path="M19 12H5m7 7-7-7 7-7" size={20} stroke="currentColor" width={2} />
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={txt(lang, 16, 700, 'var(--tm-navy-ink)')}>{name(subjectName)}</div>
          <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 1 })}>
            {showingTopics && unit ? name(unit) : L.chooseUnit}
          </div>
        </div>
      </header>
      </StickyHeader>

      {error && <ErrorNote lang={lang}>{error}</ErrorNote>}

      {units === null && !error && <Loading lang={lang} label={L.loading} />}

      {units !== null && (
        <div style={cardStyle}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              // Wraps: the three Tamil mode labels beside the heading ran
              // past the card on a 375px screen.
              flexWrap: 'wrap',
              rowGap: 8,
              gap: 10
            }}
          >
            <div style={txt(lang, 16, 600, 'var(--tm-text)')}>
              {showingTopics ? L.topicsWord : L.unitsWord}
            </div>
            {/* The kind of paper a tap opens. Kept on both levels so the choice
                is visible at the moment it takes effect. Left out in the admin
                panel (onUploadTopic set), where a tap uploads rather than
                starting a paper, so there is no kind to choose. */}
            {!onUploadTopic && (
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
                  aria-pressed={quizType === t.id}
                  style={{
                    all: 'unset',
                    cursor: 'pointer',
                    minHeight: 44,
                    padding: '0 10px',
                    whiteSpace: 'nowrap',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 700,
                    fontFamily: fontFor(lang),
                    display: 'flex',
                    alignItems: 'center',
                    background: quizType === t.id ? ORANGE : 'transparent',
                    color: quizType === t.id ? 'var(--tm-on-orange)' : 'var(--tm-muted2)'
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
            )}
          </div>

          {/* What the chosen kind of paper means, so "Mock" and "PYQ" are not
              left for the learner to guess. */}
          {!onUploadTopic && (
            <div style={txt(lang, 12, 400, 'var(--tm-muted1)', { marginTop: 8 })}>
              {quizType === 'MOCK_TEST' ? L.modeMock : pyq ? L.modePyq : L.modePractice}
            </div>
          )}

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
                      // An empty topic can still be uploaded into.
                      empty={n === 0 && !onUploadTopic}
                      onClick={() => (onUploadTopic ? onUploadTopic(t) : onStartTopic(t.id, { en: t.en, ta: t.ta }))}
                      icon={onUploadTopic ? UPLOAD_ICON : undefined}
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
                          : // Units are numbered, not named, so say what is inside.
                            `${u.topics.map((t) => name(t)).join(', ')} · ${n} ${questionsLabel(n)}`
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
            fontSize: 15,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {quizType === 'MOCK_TEST' ? L.wholeSubjectMock : pyq ? L.wholeSubjectPyq : L.wholeSubject}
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
  icon
}: {
  lang: Lang;
  title: string;
  sub: string;
  empty: boolean;
  onClick: () => void;
  /** Drawn instead of the chevron (the admin upload icon). */
  icon?: string;
}) {
  return (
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
        <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 1 })}>{sub}</div>
      </div>
      {icon ? (
        <Icon path={icon} size={18} stroke="var(--tm-navy-ink)" width={1.9} />
      ) : (
        !empty && <Icon path="m9 6 6 6-6 6" size={16} stroke="var(--tm-muted3)" width={2} />
      )}
    </button>
  );
}

const UPLOAD_ICON = 'M12 15V4m-4 4 4-4 4 4M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3';
