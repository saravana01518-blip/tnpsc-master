import { useEffect, useRef, useState } from 'react';
import { api, DEFAULT_EXAM_ID } from '../apiClient';
import { ApiError, type QuizType, type RecentAttempt, type Stats, type Subject, type User } from '../api';
import { STRINGS, type Lang } from '../i18n';
import {
  Avatar,
  cardStyle,
  ErrorNote,
  Icon,
  LangToggle,
  LearnerTabs,
  Loading,
  SheetActions,
  Sheet,
  StickyHeader,
  txt,
  type LearnerTab
} from '../components/ui';

/**
 * The home screen: who you are, how you are doing, today's challenge and your
 * revision pile, the subjects under your target exam, and your last results.
 *
 * The Subjects card is deliberately unchanged from the stripped-back version
 * (it is the "admin question panel" the owner refers to); everything else is
 * built around it.
 */
export function ConnectedScreen({
  user,
  lang,
  setLang,
  onOpenProfile,
  onBrowseSubject,
  onStartMode,
  onTab
}: {
  user: User;
  lang: Lang;
  setLang: (l: Lang) => void;
  onOpenProfile: () => void;
  /** Opens the unit picker for this subject. */
  onBrowseSubject: (subjectId: string, subjectName: { en: string; ta: string }) => void;
  /** Starts an exam-wide paper: the daily challenge or a revision set. */
  onStartMode: (quizType: Extract<QuizType, 'DAILY_CHALLENGE' | 'REVISION'>) => void;
  onTab: (tab: LearnerTab) => void;
}) {
  const L = STRINGS[lang];
  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<RecentAttempt[]>([]);
  const [error, setError] = useState<string | null>(null);
  // The result waiting on "Delete this result?", and whether the delete is out.
  const [toDelete, setToDelete] = useState<RecentAttempt | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Stats and recent results are extras: the page still works without them.
  // A failed load is said, not shown as "no results yet", which told a
  // learner whose history did not arrive that they had none.
  const [extrasFailed, setExtrasFailed] = useState(false);
  // Responses that arrive after the learner has left Home are dropped rather
  // than written into a screen that is gone.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const loadExtras = () => {
    api
      .stats()
      .then((s) => alive.current && setStats(s))
      .catch(() => alive.current && setExtrasFailed(true));
    api
      .recentAttempts(3)
      .then((r) => alive.current && setRecent(r))
      .catch(() => alive.current && setExtrasFailed(true));
  };

  // A ref beside the state, so a double tap on Delete sends one request, not a
  // second that comes back "not found" as an error.
  const deleteLock = useRef(false);
  async function confirmDelete() {
    if (!toDelete || deleting || deleteLock.current) return;
    deleteLock.current = true;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteAttempt(toDelete.sessionId);
      setRecent((list) => list.filter((a) => a.sessionId !== toDelete.sessionId));
      setToDelete(null);
      // The server rebuilt the streak, count and accuracy; show the new ones,
      // and let the next older result move up into the list.
      loadExtras();
    } catch {
      setDeleteError(L.deleteFailed);
    } finally {
      deleteLock.current = false;
      setDeleting(false);
    }
  }

  useEffect(() => {
    // The target exam can change while the subjects are on their way; the
    // older answer must not land on top of the newer one.
    let cancelled = false;
    (async () => {
      try {
        // Only ask for the exam list when there is no target exam to fall back
        // from — normally the learner picked one at registration.
        // Written as an if rather than ?? because TypeScript will not narrow
        // `a ?? (await b)` -- an await in the right operand makes it give up
        // and keep the null in the union.
        let examId = user.targetExamId;
        if (!examId) {
          const list = await api.exams();
          examId = list[0]?.id ?? DEFAULT_EXAM_ID;
        }
        const list = await api.subjects(examId);
        if (!cancelled) setSubjects(list);
      } catch (err) {
        if (cancelled) return;
        setSubjects([]);
        setError(err instanceof ApiError ? err.message : String(err));
      }
    })();
    loadExtras();
    return () => {
      cancelled = true;
    };
  }, [user.targetExamId]);

  const name = (o: { en: string; ta: string }) => (lang === 'ta' ? o.ta : o.en);
  const revisionCount = stats?.revisionCount ?? 0;

  const modeWord: Partial<Record<QuizType, string>> = {
    PRACTICE: L.practiceWord,
    MOCK_TEST: L.mockWord,
    PYQ: L.pyqWord,
    DAILY_CHALLENGE: L.dailyWord,
    REVISION: L.revisionWord
  };

  const rowStyle = (enabled: boolean) =>
    ({
      all: 'unset',
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      gap: 11,
      minHeight: 52,
      padding: '8px 6px',
      margin: '0 -6px',
      borderRadius: 12,
      cursor: enabled ? 'pointer' : 'default',
      opacity: enabled ? 1 : 0.55
    }) as const;

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          flex: 1,
          boxSizing: 'border-box',
          padding: '10px 20px 26px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14
        }}
      >
        {/* Pinned: the name, language switch and profile stay in view while the page scrolls. */}
        <StickyHeader>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div style={txt(lang, 12, 700, 'var(--tm-muted2)', { letterSpacing: '0.12em', textTransform: 'uppercase' })}>
                {L.signedInAs}
              </div>
              <div style={txt(lang, 17, 700, 'var(--tm-navy-ink)', { marginTop: 2 })}>{user.fullName}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <LangToggle lang={lang} setLang={setLang} />
              {/* Theme, settings and account details all live behind this. */}
              <Avatar name={user.fullName} onClick={onOpenProfile} title={L.openProfile} />
            </div>
          </div>
        </StickyHeader>

        {error && <ErrorNote lang={lang}>{error}</ErrorNote>}

        {stats && (
          <div style={{ ...cardStyle, padding: '14px 8px', display: 'flex' }}>
            {[
              { n: String(stats.streakDays), label: L.statStreak },
              { n: String(stats.quizzesDone), label: L.statQuizzes },
              // No answers yet means no accuracy yet, not 0%.
              { n: stats.totalQuestionsAttempted ? `${stats.accuracyPct}%` : '—', label: L.statAccuracy }
            ].map((s, i) => (
              <div
                key={s.label}
                style={{
                  flex: 1,
                  textAlign: 'center',
                  borderLeft: i ? '1px solid var(--tm-card-border)' : 'none'
                }}
              >
                <div style={txt('en', 20, 700, 'var(--tm-navy-ink)')}>{s.n}</div>
                <div style={txt(lang, 12, 500, 'var(--tm-muted1)', { marginTop: 2 })}>{s.label}</div>
              </div>
            ))}
          </div>
        )}

        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <button type="button" onClick={() => onStartMode('DAILY_CHALLENGE')} style={rowStyle(true)}>
            <ModeIcon path="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1M5.6 18.4l2.1-2.1m8.6-8.6 2.1-2.1M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={txt(lang, 14, 600, 'var(--tm-text)')}>{L.dailyTitle}</div>
              <div style={txt(lang, 12, 400, 'var(--tm-muted1)', { marginTop: 1 })}>{L.dailySub}</div>
            </div>
            <Icon path="m9 6 6 6-6 6" size={16} stroke="var(--tm-muted3)" width={2} />
          </button>
          <div style={{ height: 1, background: 'var(--tm-hairline)' }} />
          <button
            type="button"
            onClick={() => revisionCount > 0 && onStartMode('REVISION')}
            disabled={revisionCount === 0}
            style={rowStyle(revisionCount > 0)}
          >
            <ModeIcon path="M4 12a8 8 0 1 0 2.3-5.6M4 4v4.5h4.5" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={txt(lang, 14, 600, 'var(--tm-text)')}>{L.revisionTitle}</div>
              <div style={txt(lang, 12, 400, 'var(--tm-muted1)', { marginTop: 1 })}>
                {revisionCount > 0 ? L.revisionSub(revisionCount) : L.revisionEmpty}
              </div>
            </div>
            {revisionCount > 0 && <Icon path="m9 6 6 6-6 6" size={16} stroke="var(--tm-muted3)" width={2} />}
          </button>
        </div>

        {subjects === null && <Loading lang={lang} label={L.loading} />}

        {subjects && subjects.length > 0 && (
          <div style={cardStyle}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10
              }}
            >
              <div style={txt(lang, 16, 600, 'var(--tm-text)')}>
                {name({ en: 'Subjects', ta: 'பாடங்கள்' })}
              </div>
            </div>

            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {subjects.map((s) => {
                const empty = s.q === 0;
                return (
                  <button
                    key={s.id}
                    onClick={() => !empty && onBrowseSubject(s.id, { en: s.en, ta: s.ta })}
                    disabled={empty}
                    style={{
                      all: 'unset',
                      boxSizing: 'border-box',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 11,
                      padding: '8px 6px',
                      margin: '0 -6px',
                      borderRadius: 12,
                      cursor: empty ? 'default' : 'pointer',
                      opacity: empty ? 0.5 : 1
                    }}
                  >
                    {s.path && (
                      <Icon path={s.path} size={20} stroke="var(--tm-navy2-ink)" width={1.7} />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={txt(lang, 14, 600, 'var(--tm-text)')}>{name(s)}</div>
                      <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 1 })}>
                        {s.q} {L.questionsWord}
                      </div>
                    </div>
                    {!empty && (
                      <Icon path="m9 6 6 6-6 6" size={16} stroke="var(--tm-muted3)" width={2} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div style={cardStyle}>
          <div style={txt(lang, 16, 600, 'var(--tm-text)')}>{L.recentTitle}</div>
          {extrasFailed && recent.length === 0 ? (
            <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={txt(lang, 13, 400, 'var(--tm-wrong)')}>{L.recentFailed}</div>
              <button
                type="button"
                onClick={() => {
                  setExtrasFailed(false);
                  loadExtras();
                }}
                style={{
                  all: 'unset',
                  cursor: 'pointer',
                  minHeight: 44,
                  padding: '0 4px',
                  display: 'flex',
                  alignItems: 'center',
                  ...txt(lang, 13, 700, 'var(--tm-navy-ink)')
                }}
              >
                {L.retrySubmit}
              </button>
            </div>
          ) : recent.length === 0 ? (
            <div style={txt(lang, 13, 400, 'var(--tm-muted1)', { marginTop: 8 })}>{L.recentEmpty}</div>
          ) : (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column' }}>
              {recent.map((a, i) => {
                const title =
                  (lang === 'ta' ? a.topicTa ?? a.subjectTa : a.topicEn ?? a.subjectEn) ??
                  modeWord[a.quizType] ??
                  '';
                const when = new Date(a.createdAt).toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', {
                  day: 'numeric',
                  month: 'short'
                });
                return (
                  <div
                    key={a.sessionId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '10px 0',
                      borderTop: i ? '1px solid var(--tm-hairline)' : 'none'
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={txt(lang, 14, 600, 'var(--tm-text)', {
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        })}
                      >
                        {title}
                      </div>
                      <div style={txt(lang, 12, 400, 'var(--tm-muted1)', { marginTop: 1 })}>
                        {modeWord[a.quizType] ?? ''} · {when}
                      </div>
                    </div>
                    <div style={txt('en', 15, 700, 'var(--tm-navy-ink)', { flex: 'none' })}>
                      {a.correct}/{a.total}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setToDelete(a);
                      }}
                      aria-label={`${L.deleteResult}: ${title}`}
                      title={L.deleteResult}
                      style={{
                        all: 'unset',
                        cursor: 'pointer',
                        flex: 'none',
                        width: 44,
                        height: 44,
                        margin: '-6px -10px -6px -4px',
                        borderRadius: 12,
                        display: 'grid',
                        placeItems: 'center'
                      }}
                    >
                      <Icon
                        path="M4 7h16M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"
                        size={18}
                        stroke="var(--tm-muted2)"
                        width={1.8}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <LearnerTabs lang={lang} active="home" go={onTab} />

      {toDelete && (
        <Sheet onClose={() => !deleting && setToDelete(null)} label={L.deleteResult}>
          <div style={txt(lang, 15, 500, 'var(--tm-text)', { lineHeight: 1.5 })}>{L.deleteResultConfirm}</div>
          {deleteError && (
            <div style={{ marginTop: 12 }}>
              <ErrorNote lang={lang}>{deleteError}</ErrorNote>
            </div>
          )}
          <SheetActions
            lang={lang}
            cancelLabel={L.cancel}
            onCancel={() => !deleting && setToDelete(null)}
            confirmLabel={deleting ? L.loading : L.deleteWord}
            onConfirm={confirmDelete}
            disabled={deleting}
          />
        </Sheet>
      )}
    </div>
  );
}

function ModeIcon({ path }: { path: string }) {
  return (
    <span
      style={{
        width: 36,
        height: 36,
        flex: 'none',
        borderRadius: 12,
        background: 'var(--tm-chip-bg)',
        display: 'grid',
        placeItems: 'center'
      }}
    >
      <Icon path={path} size={18} stroke="var(--tm-navy-ink)" width={1.8} />
    </span>
  );
}
