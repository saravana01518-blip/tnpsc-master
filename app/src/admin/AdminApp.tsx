import { useCallback, useEffect, useRef, useState } from 'react';
import { api, DEFAULT_EXAM_ID } from '../apiClient';
import {
  ApiError,
  type AdminMetrics,
  type AdminQuestionSummary,
  type AdminReports,
  type AdminUser,
  type QuizType,
  type Subject,
  type User
} from '../api';
import { STRINGS, fontFor, type Lang } from '../i18n';
import { GREEN, ORANGE, RED } from '../theme';
import { Avatar, cardStyle, ErrorNote, Icon, Loading as SharedLoading, StickyHeader, Switch, txt } from '../components/ui';
import { BrowseScreen } from '../screens/BrowseScreen';
import { QuizFlow } from '../quiz/QuizFlow';
import { QuestionUpload } from './QuestionUpload';

/**
 * The admin panel: dashboard, question bank, aspirants, reports.
 *
 * Reached by signing in with an account whose role is ADMIN — there is no
 * separate admin login, because a second credential store is a second thing to
 * get wrong. App.tsx routes here instead of the learner home.
 *
 * Every screen reads the live API. Where the design showed invented figures
 * (14,250 questions, 24,850 users, 18 pending reviews) this shows the real
 * ones, which are currently much smaller.
 *
 * English only, deliberately: the panel is for staff, and keeping it
 * monolingual avoids doubling the translation surface for an audience of one
 * or two people. `lang` is still threaded through for the shared components.
 */

type Screen = 'dash' | 'questions' | 'users' | 'reports';

const PAGE_SIZE = 20;

export function AdminApp({
  user,
  lang,
  setLang,
  onOpenProfile,
  onLogout
}: {
  user: User;
  lang: Lang;
  setLang: (l: Lang) => void;
  onOpenProfile: () => void;
  onLogout: () => void;
}) {
  const [screen, setScreen] = useState<Screen>('dash');

  return (
    <div
      style={{
        // A fixed height, not min-height: the tab bar is pinned to the bottom
        // and the area above it scrolls. With min-height the shell grows with
        // its content and the bar is pushed below the fold. dvh tracks mobile
        // browser chrome as it hides.
        height: '100dvh',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--tm-page-bg)'
      }}
    >
      <AdminHeader
        screen={screen}
        user={user}
        lang={lang}
        onOpenProfile={onOpenProfile}
      />

      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', paddingBottom: 8 }}>
        {screen === 'dash' && <Dashboard lang={lang} user={user} go={setScreen} onLogout={onLogout} />}
        {screen === 'questions' && (
          <QuestionBank lang={lang} setLang={setLang} examId={user.targetExamId ?? DEFAULT_EXAM_ID} />
        )}
        {screen === 'users' && <Aspirants lang={lang} selfId={user.id} />}
        {screen === 'reports' && <Reports lang={lang} />}
      </div>

      <TabBar screen={screen} go={setScreen} lang={lang} />
    </div>
  );
}

/* ---------------------------------------------------------------- chrome -- */

/** Magnifier shown inside the admin search fields; the field pads 38px on the left for it. */
const SEARCH_ICON = (
  <span
    aria-hidden
    style={{
      position: 'absolute',
      left: 12,
      top: 0,
      bottom: 0,
      display: 'flex',
      alignItems: 'center',
      color: 'var(--tm-muted3)',
      pointerEvents: 'none'
    }}
  >
    <Icon path="m21 21-4.3-4.3M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14z" size={17} width={1.9} />
  </span>
);

const HEADINGS: Record<Screen, [string, string]> = {
  dash: ['TNPSC Master', 'Administrator · control panel'],
  questions: ['Manage questions', 'Add, edit and retire'],
  users: ['Aspirants', 'Roster and account status'],
  reports: ['Reports', 'Engagement and accuracy']
};

function AdminHeader({
  screen,
  user,
  lang,
  onOpenProfile
}: {
  screen: Screen;
  user: User;
  lang: Lang;
  onOpenProfile: () => void;
}) {
  const [title, sub] = HEADINGS[screen];
  return (
    <header
      style={{
        flex: 'none',
        background: 'var(--tm-card-bg)',
        borderBottom: '1px solid var(--tm-card-border)',
        padding: '11px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
        {/* No back arrow: these are tab roots, and the tab bar is the way between them. */}
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <div style={txt(lang, 16, 700, 'var(--tm-navy-ink)')}>{title}</div>
            {screen === 'dash' && (
              <span
                style={{
                  background: 'var(--tm-navy-ink)',
                  color: 'var(--tm-on-navy)',
                  fontSize: 12,
                  fontWeight: 600,
                  padding: '2px 6px',
                  borderRadius: 8,
                  letterSpacing: '0.04em',
                  fontFamily: fontFor('en')
                }}
              >
                Admin
              </span>
            )}
          </div>
          <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 1 })}>{sub}</div>
        </div>
      </div>
      <Avatar name={user.fullName} onClick={onOpenProfile} title="Account" />
    </header>
  );
}

const TABS: { id: Screen; label: string; path: string }[] = [
  { id: 'dash', label: 'Dashboard', path: 'M4 13h7V4H4ZM13 9h7V4h-7ZM13 20h7v-9h-7ZM4 20h7v-5H4Z' },
  { id: 'questions', label: 'Questions', path: 'M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.7v.5M12 17.5h.01M4 5h16v14H4z' },
  { id: 'users', label: 'Aspirants', path: 'M16 20v-2a4 4 0 0 0-8 0v2M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM20 20v-2a3.5 3.5 0 0 0-3-3.4' },
  { id: 'reports', label: 'Reports', path: 'M4 19V9M10 19V5M16 19v-7M22 19H2' }
];

function TabBar({ screen, go, lang }: { screen: Screen; go: (s: Screen) => void; lang: Lang }) {
  return (
    <nav
      style={{
        flex: 'none',
        display: 'flex',
        background: 'var(--tm-card-bg)',
        borderTop: '1px solid var(--tm-card-border)',
        padding: '7px 10px 6px'
      }}
    >
      {TABS.map((t) => {
        const active = screen === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => go(t.id)}
            aria-current={active ? 'page' : undefined}
            style={{
              all: 'unset',
              boxSizing: 'border-box',
              cursor: 'pointer',
              flex: 1,
              minHeight: 48,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              color: active ? 'var(--tm-navy-ink)' : 'var(--tm-muted3)'
            }}
          >
            <Icon path={t.path} size={20} stroke="currentColor" width={1.9} />
            <span
              style={{
                fontFamily: fontFor(lang),
                fontSize: 12,
                fontWeight: active ? 700 : 500,
                lineHeight: 1.3
              }}
            >
              {t.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

const card = {
  background: 'var(--tm-card-bg)',
  border: '1px solid var(--tm-card-border)',
  borderRadius: 20,
  padding: 14
} as const;

const sectionLabel = (lang: Lang) =>
  txt(lang, 12, 700, 'var(--tm-muted2)', {
    letterSpacing: '0.12em',
    textTransform: 'uppercase' as const
  });

/** Shown while a screen's first load is in flight. */
function Loading() {
  return <SharedLoading lang="en" label="Loading…" />;
}

const message = (err: unknown) => (err instanceof ApiError ? err.message : String(err));

/* ------------------------------------------------------------- dashboard -- */

function Dashboard({
  lang,
  user,
  go,
  onLogout
}: {
  lang: Lang;
  user: User;
  go: (s: Screen) => void;
  onLogout: () => void;
}) {
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.admin
      .metrics()
      .then((m) => !cancelled && setMetrics(m))
      .catch((e) => !cancelled && setError(message(e)));
    return () => {
      cancelled = true;
    };
  }, []);

  // The design pairs each figure with a tinted icon square. The deltas it also
  // shows ("+140 wk", "+12%") are not derivable -- nothing stores a history to
  // compare against -- so they are left out rather than invented.
  const tiles = metrics
    ? [
        {
          value: metrics.questions, label: 'Active questions', ink: 'var(--tm-navy-ink)',
          tint: 'var(--tm-chip-bg)', icon: 'var(--tm-navy-ink)',
          path: 'M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.7v.5M12 17.5h.01M4 5h16v14H4z'
        },
        {
          value: metrics.users, label: 'Active aspirants', ink: 'var(--tm-navy-ink)',
          tint: 'var(--tm-chip-bg)', icon: 'var(--tm-navy-ink)',
          path: 'M16 20v-2a4 4 0 0 0-8 0v2M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM20 20v-2a3.5 3.5 0 0 0-3-3.4'
        },
        // Was "Flagged for review", which nothing in the app can set, so it
        // was always 0. Missing explanations is a real, actionable gap.
        {
          value: metrics.noExplanation ?? 0, label: 'Missing explanations',
          ink: metrics.noExplanation ? 'var(--tm-orange-ink)' : 'var(--tm-navy-ink)',
          tint: metrics.noExplanation ? 'rgba(240,145,45,0.14)' : 'var(--tm-chip-bg)',
          icon: metrics.noExplanation ? 'var(--tm-orange-ink)' : 'var(--tm-navy-ink)',
          path: 'M4 5h16v11H8l-4 4zM12 8v3m0 2.5h.01'
        },
        {
          value: metrics.attemptsToday, label: "Today's attempts", ink: 'var(--tm-navy-ink)',
          tint: 'var(--tm-chip-bg)', icon: 'var(--tm-navy-ink)',
          path: 'm4.5 12.5 3 3 6-7M14 19h6M14 14h6M14 9h6'
        }
      ]
    : [];

  return (
    <div style={{ padding: '18px 16px 32px', display: 'flex', flexDirection: 'column', gap: 20 }}>
      {error && <ErrorNote lang={lang}>{error}</ErrorNote>}

      <div
        style={{
          ...card,
          padding: 15,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={txt(lang, 12, 600, 'var(--tm-muted2)', {
              letterSpacing: '0.12em',
              textTransform: 'uppercase' as const
            })}
          >
            Control panel
          </div>
          <div style={txt(lang, 17, 700, 'var(--tm-navy-ink)', { lineHeight: 1.25, marginTop: 3 })}>
            Administrator overview
          </div>
          <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 3 })}>{user.email}</div>
        </div>
        {/* No avatar here: the header already shows it, one line above. */}
      </div>

      <div>
        <div style={sectionLabel(lang)}>Key metrics</div>
        <div style={{ marginTop: 11, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 11 }}>
          {metrics === null && !error && <Loading />}
          {tiles.map((t) => (
            <div key={t.label} style={card}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: t.tint,
                  color: t.icon,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Icon path={t.path} size={17} stroke="currentColor" width={1.9} />
              </div>
              <div
                style={{
                  fontFamily: fontFor('en'),
                  fontSize: 22,
                  fontWeight: 700,
                  color: t.ink,
                  lineHeight: 1,
                  marginTop: 12,
                  fontVariant: 'tabular-nums'
                }}
              >
                {t.value.toLocaleString()}
              </div>
              <div style={txt(lang, 12, 500, 'var(--tm-muted2)', { marginTop: 6 })}>{t.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div style={sectionLabel(lang)}>Quick actions</div>
        <div
          style={{
            marginTop: 11,
            background: 'var(--tm-card-bg)',
            border: '1px solid var(--tm-card-border)',
            borderRadius: 20,
            overflow: 'hidden'
          }}
        >
          <ActionRow
            lang={lang}
            title="Manage questions"
            sub="Add, edit, retire and search the bank"
            tint="var(--tm-chip-bg)"
            path="M4 6h9M4 12h6M4 18h6M18.5 4.5 21 7l-7.5 7.5-3 .5.5-3Z"
            onClick={() => go('questions')}
          />
          <ActionRow
            lang={lang}
            title="Aspirants"
            sub="Roster, accuracy and account status"
            tint="var(--tm-chip-bg)"
            path="M16 20v-2a4 4 0 0 0-8 0v2M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM20 20v-2a3.5 3.5 0 0 0-3-3.4"
            onClick={() => go('users')}
          />
          <ActionRow
            lang={lang}
            title="Reports"
            sub="Weekly attempts and subject accuracy"
            tint="var(--tm-chip-bg)"
            path="M4 19V9M10 19V5M16 19v-7M22 19H2"
            onClick={() => go('reports')}
            last
          />
        </div>
      </div>

      {/* A quiet text button at the end, not a bordered call to action in the
          middle of the dashboard. */}
      <button
        type="button"
        onClick={onLogout}
        style={{
          all: 'unset',
          boxSizing: 'border-box',
          cursor: 'pointer',
          alignSelf: 'center',
          minHeight: 44,
          padding: '0 16px',
          color: 'var(--tm-muted1)',
          fontFamily: fontFor(lang),
          fontSize: 14,
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: 8
        }}
      >
        <Icon path="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4" size={17} stroke="currentColor" width={1.9} />
        {STRINGS[lang].logout}
      </button>
    </div>
  );
}

function ActionRow({
  lang,
  title,
  sub,
  path,
  tint,
  onClick,
  last = false
}: {
  lang: Lang;
  title: string;
  sub: string;
  path: string;
  tint: string;
  onClick: () => void;
  last?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        all: 'unset',
        boxSizing: 'border-box',
        cursor: 'pointer',
        width: '100%',
        minHeight: 62,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '13px 15px',
        borderBottom: last ? 'none' : '1px solid var(--tm-hairline)'
      }}
    >
      <div
        style={{
          flex: 'none',
          width: 38,
          height: 38,
          borderRadius: 12,
          background: tint,
          color: 'var(--tm-navy-ink)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <Icon path={path} size={19} stroke="currentColor" width={1.9} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={txt(lang, 14, 600, 'var(--tm-text)')}>{title}</div>
        <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 2 })}>{sub}</div>
      </div>
      <Icon path="m9 6 6 6-6 6" size={16} stroke="var(--tm-muted3)" width={2} />
    </button>
  );
}

/* ---------------------------------------------------------- question bank -- */

function QuestionBank({
  lang,
  setLang,
  examId
}: {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** The admin's own target exam, used for quizzes the same way a learner's is. */
  examId: string;
}) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ total: number; questions: AdminQuestionSummary[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  // Its own error: sharing the search's slot, the debounced search cleared a
  // failed subjects load 250ms later and the panel just stayed empty.
  const [subjectsError, setSubjectsError] = useState<string | null>(null);

  // The learner flow, reused as-is: subject -> units -> topics -> quiz. Same
  // state shape App.tsx keeps for a learner, and the same BrowseScreen and
  // QuizFlow components, so the admin walks exactly what a learner walks.
  const [browse, setBrowse] = useState<{
    subjectId: string;
    subjectName: { en: string; ta: string };
    unitIndex?: number;
  } | null>(null);
  const [quiz, setQuiz] = useState<{ subjectId: string; topicId?: number | null; quizType: QuizType } | null>(null);
  const [quizType, setQuizType] = useState<QuizType>('PRACTICE');
  // Where an upload is going, when the upload screen is open: a topic, from
  // the upload button on a topic row.
  const [uploading, setUploading] = useState<{
    subject: { id: string; en: string; ta: string };
    topic: { id: number; en: string; ta: string };
  } | null>(null);
  // Bumped after an import, a save or a retire so the panel re-reads its
  // question counts (a save can move a question, retire or restore it).
  const [subjectsKey, setSubjectsKey] = useState(0);

  // The "admin question panel": the Subjects card from the learner home
  // (ConnectedScreen), copied here rather than shared so the learner page is
  // left exactly as it is. A learner sees one exam's subjects; an admin sees
  // every subject in the bank, so this merges the lists across exams and keeps
  // each subject's largest count.
  useEffect(() => {
    let cancelled = false;
    api
      .exams()
      .then(async (exams) => {
        const all = await Promise.all(exams.map((e) => api.subjects(e.id)));
        if (cancelled) return;
        const merged = new Map<string, Subject>();
        for (const list of all) {
          for (const sub of list) {
            const prev = merged.get(sub.id);
            if (!prev || sub.q > prev.q) merged.set(sub.id, sub);
          }
        }
        setSubjects([...merged.values()]);
        setSubjectsError(null);
      })
      .catch((e) => !cancelled && setSubjectsError(message(e)));
    return () => {
      cancelled = true;
    };
  }, [subjectsKey]);

  const name = (o: { en: string; ta: string }) => (lang === 'ta' ? o.ta : o.en);
  // Typing in the search box swaps the subjects panel for the matches; clearing
  // it brings the panel back.
  const term = search.trim();

  // Debounced so typing does not fire a request per keystroke.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setError(null);
      api.admin
        .questions({ search, page, pageSize: PAGE_SIZE })
        .then((d) => !cancelled && setData({ total: d.total, questions: d.questions }))
        .catch((e) => !cancelled && setError(message(e)));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, page, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  if (uploading) {
    return (
      <QuestionUpload
        subject={uploading.subject}
        topic={uploading.topic}
        lang={lang}
        onClose={() => setUploading(null)}
        onImported={() => {
          setSubjectsKey((k) => k + 1);
          reload();
        }}
      />
    );
  }

  if (quiz) {
    return (
      <QuizFlow
        examId={examId}
        subjectId={quiz.subjectId}
        topicId={quiz.topicId ?? null}
        quizType={quiz.quizType}
        lang={lang}
        setLang={setLang}
        // Like a learner's "Back to home": out of the quiz and the browse
        // trail, back to the subjects panel.
        onExit={() => {
          setQuiz(null);
          setBrowse(null);
        }}
      />
    );
  }

  if (browse) {
    return (
      <BrowseScreen
        subjectId={browse.subjectId}
        subjectName={browse.subjectName}
        unitIndex={browse.unitIndex}
        lang={lang}
        quizType={quizType}
        setQuizType={setQuizType}
        onOpenUnit={(unitIndex) => setBrowse({ ...browse, unitIndex })}
        onStartTopic={(topicId) => setQuiz({ subjectId: browse.subjectId, topicId, quizType })}
        onStartSubject={() => setQuiz({ subjectId: browse.subjectId, quizType })}
        onUploadTopic={(t) =>
          setUploading({
            subject: { id: browse.subjectId, ...browse.subjectName },
            topic: { id: t.id, en: t.en, ta: t.ta }
          })
        }
        onBack={() =>
          browse.unitIndex === undefined
            ? setBrowse(null)
            : setBrowse({ subjectId: browse.subjectId, subjectName: browse.subjectName })
        }
      />
    );
  }

  if (editing !== null) {
    return (
      <QuestionEditor
        lang={lang}
        questionId={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          setSubjectsKey((k) => k + 1);
          reload();
        }}
      />
    );
  }

  return (
    <div>
      <div
        style={{
          position: 'sticky',
          // Below the status bar, not under it (see StickyHeader).
          top: 'env(safe-area-inset-top, 0px)',
          zIndex: 5,
          background: 'var(--tm-card-bg)',
          borderBottom: '1px solid var(--tm-card-border)',
          padding: '12px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10
        }}
      >
        <div style={{ position: 'relative' }}>
          {SEARCH_ICON}
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
              // Drop the last term's rows at once: they sat under the new
              // "for <term>" heading until the debounced request came back.
              setData(null);
            }}
            placeholder="Search text, or #Q-123"
            style={{
              all: 'unset',
              boxSizing: 'border-box',
              width: '100%',
              minHeight: 44,
              padding: '0 12px 0 38px',
              background: 'var(--tm-field-bg)',
              border: '1px solid var(--tm-card-border)',
              borderRadius: 12,
              fontFamily: fontFor(lang),
              fontSize: 13,
              color: 'var(--tm-text)',
            paddingRight: 44
            }}
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearch('');
                setPage(0);
                setData(null);
              }}
              style={{
                all: 'unset',
                cursor: 'pointer',
                position: 'absolute',
                right: 0,
                top: 0,
                width: 44,
                height: 44,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--tm-muted3)'
              }}
            >
              <Icon path="M6 6l12 12M18 6 6 18" size={16} stroke="currentColor" width={2} />
            </button>
          )}
        </div>
      </div>

      {/* Bottom padding clears the floating Add button, which would otherwise
          sit on top of the last card. */}
      <div style={{ padding: '14px 16px 96px', display: 'flex', flexDirection: 'column', gap: 11 }}>
        {error && <ErrorNote lang={lang}>{error}</ErrorNote>}
        {!term && subjectsError && <ErrorNote lang={lang}>{subjectsError}</ErrorNote>}
        {data === null && !error && (term || (subjects.length === 0 && !subjectsError)) && <Loading />}

        {!term && subjects.length > 0 && (
          <div style={cardStyle}>
            <div style={txt(lang, 16, 600, 'var(--tm-text)')}>
              {name({ en: 'Subjects', ta: 'பாடங்கள்' })}
            </div>
            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {subjects.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  disabled={sub.q === 0}
                  onClick={() => setBrowse({ subjectId: sub.id, subjectName: { en: sub.en, ta: sub.ta } })}
                  style={{
                    all: 'unset',
                    boxSizing: 'border-box',
                    flex: 1,
                    minWidth: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 11,
                    minHeight: 44,
                    padding: '8px 6px',
                    margin: '0 -6px',
                    borderRadius: 12,
                    cursor: sub.q === 0 ? 'default' : 'pointer',
                    opacity: sub.q === 0 ? 0.5 : 1
                  }}
                >
                  {sub.path && <Icon path={sub.path} size={20} stroke="var(--tm-navy2-ink)" width={1.7} />}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={txt(lang, 14, 600, 'var(--tm-text)')}>{name(sub)}</div>
                    <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 1 })}>
                      {sub.q} {STRINGS[lang].questionsWord}
                    </div>
                  </div>
                  {sub.q > 0 && <Icon path="m9 6 6 6-6 6" size={16} stroke="var(--tm-muted3)" width={2} />}
                </button>
              ))}
            </div>
          </div>
        )}

        {term && data && data.questions.length > 0 && (
          <div style={cardStyle}>
            <div style={txt(lang, 16, 600, 'var(--tm-text)')}>
              {data.total.toLocaleString()} {data.total === 1 ? 'result' : 'results'}
            </div>
            <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 2 })}>
              for “{term}”
            </div>
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column' }}>
              {data.questions.map((q, i) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setEditing(q.id)}
                  style={{
                    all: 'unset',
                    boxSizing: 'border-box',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    minHeight: 44,
                    padding: '10px 0',
                    borderTop: i === 0 ? 'none' : '1px solid var(--tm-hairline)',
                    opacity: q.isActive ? 1 : 0.55
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={txt(lang, 14, 600, 'var(--tm-text)', {
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden'
                      })}
                    >
                      {name(q)}
                    </div>
                    <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 3 })}>
                      {[q.code, q.subject, q.topic, q.isActive ? null : 'Retired'].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <Icon path="m9 6 6 6-6 6" size={16} stroke="var(--tm-muted3)" width={2} />
                </button>
              ))}
            </div>
            {/* Every match is reachable: before, only the newest page was shown
                and the rest could not be opened at all. */}
            {data.total > PAGE_SIZE && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 12 }}>
                <div style={txt(lang, 12, 400, 'var(--tm-muted2)')}>
                  {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, data.total)} of {data.total.toLocaleString()}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <PageButton label="Prev" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))} lang={lang} />
                  <PageButton
                    label="Next"
                    disabled={(page + 1) * PAGE_SIZE >= data.total}
                    onClick={() => setPage((p) => p + 1)}
                    lang={lang}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {term && data?.questions.length === 0 && (
          <div style={txt(lang, 13, 400, 'var(--tm-muted2)', { padding: '28px 4px', textAlign: 'center' })}>
            No questions match that search.
          </div>
        )}

      </div>

      <button
        type="button"
        onClick={() => setEditing('new')}
        style={{
          all: 'unset',
          position: 'fixed',
          right: 18,
          bottom: 74,
          zIndex: 20,
          cursor: 'pointer',
          boxSizing: 'border-box',
          minHeight: 48,
          padding: '0 18px',
          borderRadius: 999,
          background: 'var(--tm-navy-ink)',
          color: 'var(--tm-on-navy)',
          fontFamily: fontFor(lang),
          fontSize: 14,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          boxShadow: '0 8px 20px rgba(16,36,82,0.26)'
        }}
      >
        <Icon path="M12 5v14M5 12h14" size={17} stroke="currentColor" width={2.2} />
        Add question
      </button>

    </div>
  );
}

/* ------------------------------------------------------------- aspirants -- */

function Aspirants({ lang, selfId }: { lang: Lang; selfId: string }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ total: number; users: AdminUser[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<AdminUser | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setError(null);
      api.admin
        // "Staff" is a role, not a status: it lists administrators, who are
        // otherwise left out of an aspirants roster.
        .users(status === 'STAFF' ? { search, role: 'ADMIN', page, pageSize: PAGE_SIZE } : { search, status, page, pageSize: PAGE_SIZE })
        .then((d) => {
          if (cancelled) return;
          // A suspend or restore can empty the last page of a filtered list.
          // The pager hides once the total fits on one page, which left the
          // admin on "No aspirants match" with no way back: step back instead.
          if (d.users.length === 0 && page > 0) {
            setPage(Math.max(0, Math.ceil(d.total / PAGE_SIZE) - 1));
            return;
          }
          setData({ total: d.total, users: d.users });
        })
        .catch((e) => !cancelled && setError(message(e)));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, status, page, reloadKey]);

  const lastPage = data ? Math.max(0, Math.ceil(data.total / PAGE_SIZE) - 1) : 0;

  return (
    <div>
      <div
        style={{
          position: 'sticky',
          // Below the status bar, not under it (see StickyHeader).
          top: 'env(safe-area-inset-top, 0px)',
          zIndex: 5,
          background: 'var(--tm-card-bg)',
          borderBottom: '1px solid var(--tm-card-border)',
          padding: '12px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10
        }}
      >
        <div style={{ position: 'relative' }}>
          {SEARCH_ICON}
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search name, email or mobile"
            style={{
              all: 'unset',
              boxSizing: 'border-box',
              width: '100%',
              minHeight: 44,
              padding: '0 12px 0 38px',
              background: 'var(--tm-field-bg)',
              border: '1px solid var(--tm-card-border)',
              borderRadius: 12,
              fontFamily: fontFor(lang),
              fontSize: 13,
              color: 'var(--tm-text)'
            }}
          />
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <Chip label="All" active={!status} onClick={() => { setStatus(''); setPage(0); }} lang={lang} />
          <Chip label="Active" active={status === 'ACTIVE'} onClick={() => { setStatus('ACTIVE'); setPage(0); }} lang={lang} />
          <Chip label="Suspended" active={status === 'SUSPENDED'} onClick={() => { setStatus('SUSPENDED'); setPage(0); }} lang={lang} />
          <Chip label="Staff" active={status === 'STAFF'} onClick={() => { setStatus('STAFF'); setPage(0); }} lang={lang} />
        </div>
      </div>

      <div style={{ padding: '14px 16px 32px' }}>
        {error && <ErrorNote lang={lang}>{error}</ErrorNote>}
        {data === null && !error && <Loading />}

        {data && data.users.length > 0 && (
          <div
            style={{
              background: 'var(--tm-card-bg)',
              border: '1px solid var(--tm-card-border)',
              borderRadius: 20,
              overflow: 'hidden'
            }}
          >
            {data.users.map((u, i) => {
              const suspended = u.status === 'SUSPENDED';
              return (
                <div
                  key={u.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '13px 14px',
                    borderBottom: i === data.users.length - 1 ? 'none' : '1px solid var(--tm-hairline)'
                  }}
                >
                  <Avatar name={u.fullName} size={38} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                      <div
                        style={txt(lang, 13, 700, 'var(--tm-text)', {
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        })}
                      >
                        {u.fullName}
                      </div>
                      {u.role === 'ADMIN' && (
                        <span
                          style={{
                            flex: 'none',
                            background: 'var(--tm-chip-bg)',
                            color: 'var(--tm-navy-ink)',
                            fontSize: 12,
                            fontWeight: 700,
                            letterSpacing: '0.06em',
                            padding: '2px 6px',
                            borderRadius: 999,
                            fontFamily: fontFor('en')
                          }}
                        >
                          ADMIN
                        </span>
                      )}
                      {suspended && (
                        <span
                          style={{
                            flex: 'none',
                            background: 'var(--tm-error-bg)',
                            color: RED,
                            fontSize: 12,
                            fontWeight: 700,
                            letterSpacing: '0.06em',
                            padding: '2px 6px',
                            borderRadius: 999,
                            fontFamily: fontFor('en')
                          }}
                        >
                          SUSPENDED
                        </span>
                      )}
                    </div>
                    <div
                      style={txt(lang, 12, 400, 'var(--tm-muted2)', {
                        marginTop: 2,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      })}
                    >
                      {u.email}
                    </div>
                    <div style={txt(lang, 12, 400, 'var(--tm-muted3)', { marginTop: 3 })}>
                      {u.quizzesDone === 0
                        ? 'No quizzes yet'
                        : `${u.quizzesDone} ${u.quizzesDone === 1 ? 'quiz' : 'quizzes'} · ${u.accuracyPct}% accuracy`}
                    </div>
                  </div>
                  {/* The server refuses self-suspension; do not offer it. */}
                  {u.id !== selfId && (
                  <button
                    type="button"
                    onClick={() => setConfirm(u)}
                    style={{
                      all: 'unset',
                      boxSizing: 'border-box',
                      cursor: 'pointer',
                      flex: 'none',
                      minHeight: 44,
                      padding: '0 12px',
                      borderRadius: 8,
                      border: '1px solid var(--tm-card-border)',
                      // Neutral until it matters: the red belongs in the
                      // confirmation, not on every row of the roster.
                      color: suspended ? GREEN : 'var(--tm-muted1)',
                      fontFamily: fontFor(lang),
                      fontSize: 12,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center'
                    }}
                  >
                    {suspended ? 'Restore' : 'Suspend'}
                  </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {data?.users.length === 0 && (
          <div style={txt(lang, 13, 400, 'var(--tm-muted2)', { padding: '28px 4px', textAlign: 'center' })}>
            No aspirants match that search.
          </div>
        )}

        {data && data.total > PAGE_SIZE && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 14 }}>
            <div style={txt(lang, 12, 400, 'var(--tm-muted2)')}>
              {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, data.total)} of {data.total.toLocaleString()}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <PageButton label="Prev" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))} lang={lang} />
              <PageButton label="Next" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)} lang={lang} />
            </div>
          </div>
        )}
      </div>

      {confirm && (
        <ConfirmSheet
          lang={lang}
          title={confirm.status === 'SUSPENDED' ? 'Restore this account?' : 'Suspend this account?'}
          body={
            confirm.status === 'SUSPENDED'
              ? `${confirm.fullName} will be able to sign in again. Their history is unchanged.`
              : `${confirm.fullName} will be signed out and unable to log in. Their account and history are kept, and you can restore it at any time.`
          }
          confirmLabel={confirm.status === 'SUSPENDED' ? 'Restore access' : 'Suspend account'}
          danger={confirm.status !== 'SUSPENDED'}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            try {
              await api.admin.setUserStatus(confirm.id, confirm.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED');
              setConfirm(null);
              setReloadKey((k) => k + 1);
            } catch (e) {
              setError(message(e));
              setConfirm(null);
            }
          }}
        />
      )}
    </div>
  );
}

/* --------------------------------------------------------------- reports -- */

function Reports({ lang }: { lang: Lang }) {
  const [data, setData] = useState<AdminReports | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.admin
      .reports(7)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(message(e)));
    return () => {
      cancelled = true;
    };
  }, []);

  // A flat zero week would divide by zero; 1 keeps every bar at height 0.
  const peak = data ? Math.max(1, ...data.attempts.map((a) => a.count)) : 1;
  const quietWeek = data ? data.attempts.every((a) => a.count === 0) : false;

  return (
    <div style={{ padding: '18px 16px 32px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {error && <ErrorNote lang={lang}>{error}</ErrorNote>}
      {data === null && !error && <Loading />}

      {data && (
        <>
          <div style={sectionLabel(lang)}>Attempts this week</div>
          <div style={card}>
            {/* A row of seven zeros reads like a broken chart; say what it means. */}
            {quietWeek ? (
              <div style={txt(lang, 13, 400, 'var(--tm-muted1)', { padding: '20px 4px', textAlign: 'center' })}>
                No quizzes were finished in the last 7 days.
              </div>
            ) : (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 9, height: 132 }}>
              {data.attempts.map((a) => (
                <div
                  key={a.date}
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 7,
                    height: '100%',
                    justifyContent: 'flex-end'
                  }}
                >
                  <div style={txt(lang, 12, 600, 'var(--tm-muted2)')}>{a.count}</div>
                  <div
                    style={{
                      width: '100%',
                      borderRadius: '6px 6px 0 0',
                      background: a.count === peak && peak > 0 ? ORANGE : 'var(--tm-chip-bg)',
                      height: Math.round((a.count / peak) * 88)
                    }}
                  />
                  <div style={txt(lang, 12, 400, 'var(--tm-muted3)')}>
                    {new Date(a.date + 'T00:00:00').toLocaleDateString('en', { weekday: 'short' })}
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>

          <div style={sectionLabel(lang)}>Subject accuracy</div>
          <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 13 }}>
            {data.accuracy.length === 0 && (
              <div style={txt(lang, 13, 400, 'var(--tm-muted2)')}>
                No subjects yet.
              </div>
            )}
            {data.accuracy.map((a) => (
              <div key={a.subjectId}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                  <div style={txt(lang, 13, 500, 'var(--tm-text)')}>{a.subject}</div>
                  <div style={txt(lang, 12, 700, a.answered ? 'var(--tm-orange-ink)' : 'var(--tm-muted2)')}>
                    {a.answered ? `${a.pct}%` : '—'}
                  </div>
                </div>
                <div
                  style={{
                    height: 6,
                    borderRadius: 999,
                    background: 'var(--tm-chip-bg)',
                    marginTop: 6,
                    overflow: 'hidden'
                  }}
                >
                  <div style={{ height: 6, borderRadius: 999, background: ORANGE, width: `${a.pct}%` }} />
                </div>
                <div style={txt(lang, 12, 400, 'var(--tm-muted3)', { marginTop: 4 })}>
                  {a.answered === 0
                    ? 'No answers yet'
                    : `${a.answered.toLocaleString()} ${a.answered === 1 ? 'answer' : 'answers'}`}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------- shared controls -- */

function Chip({
  label,
  active,
  onClick,
  lang
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  lang: Lang;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        all: 'unset',
        boxSizing: 'border-box',
        cursor: 'pointer',
        flex: 'none',
        minHeight: 44,
        padding: '0 14px',
        borderRadius: 8,
        fontFamily: fontFor(lang),
        fontSize: 12,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        display: 'flex',
        alignItems: 'center',
        background: active ? 'var(--tm-navy-ink)' : 'var(--tm-card-bg)',
        border: active ? '1px solid var(--tm-navy-ink)' : '1px solid var(--tm-card-border)',
        color: active ? 'var(--tm-on-navy)' : 'var(--tm-muted1)'
      }}
    >
      {label}
    </button>
  );
}

function PageButton({
  label,
  disabled,
  onClick,
  lang
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  lang: Lang;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        all: 'unset',
        boxSizing: 'border-box',
        cursor: disabled ? 'default' : 'pointer',
        minHeight: 44,
        padding: '0 14px',
        borderRadius: 8,
        border: '1px solid var(--tm-card-border)',
        background: 'var(--tm-card-bg)',
        fontFamily: fontFor(lang),
        fontSize: 12,
        fontWeight: 600,
        display: 'flex',
        alignItems: 'center',
        color: disabled ? 'var(--tm-muted3)' : 'var(--tm-navy-ink)',
        opacity: disabled ? 0.6 : 1
      }}
    >
      {label}
    </button>
  );
}

/** The design's bottom-sheet confirmation, used for retire and suspend. */
function ConfirmSheet({
  lang,
  title,
  body,
  confirmLabel,
  danger = false,
  onCancel,
  onConfirm
}: {
  lang: Lang;
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 40,
        background: 'rgba(15,23,42,0.42)',
        display: 'flex',
        alignItems: 'flex-end'
      }}
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          background: 'var(--tm-card-bg)',
          borderRadius: '20px 20px 0 0',
          padding: '20px 18px 22px'
        }}
      >
        <div style={{ width: 38, height: 4, borderRadius: 999, background: 'var(--tm-card-border)', margin: '0 auto 16px' }} />
        <div style={txt(lang, 16, 700, 'var(--tm-text)', { lineHeight: 1.3 })}>{title}</div>
        <div style={txt(lang, 13, 400, 'var(--tm-muted1)', { marginTop: 5, lineHeight: 1.6 })}>{body}</div>
        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button
            type="button"
            onClick={onCancel}
            style={{
              all: 'unset',
              boxSizing: 'border-box',
              cursor: 'pointer',
              flex: 1,
              minHeight: 46,
              borderRadius: 12,
              border: '1.5px solid var(--tm-card-border)',
              background: 'var(--tm-card-bg)',
              color: 'var(--tm-navy-ink)',
              fontFamily: fontFor(lang),
              fontSize: 14,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              onConfirm();
            }}
            style={{
              all: 'unset',
              boxSizing: 'border-box',
              cursor: busy ? 'default' : 'pointer',
              flex: 1.3,
              minHeight: 46,
              borderRadius: 12,
              background: danger ? RED : 'var(--tm-navy-ink)',
              color: danger ? 'var(--tm-on-status)' : 'var(--tm-on-navy)',
              fontFamily: fontFor(lang),
              fontSize: 14,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: busy ? 0.6 : 1
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- editor -- */

interface DraftOption {
  id?: number;
  en: string;
  ta: string;
  isCorrect: boolean;
}

const BLANK_OPTIONS: DraftOption[] = [
  { en: '', ta: '', isCorrect: false },
  { en: '', ta: '', isCorrect: false },
  { en: '', ta: '', isCorrect: false },
  { en: '', ta: '', isCorrect: false }
];

/**
 * The bilingual composer. Both languages are required for the question and for
 * every option, because the collection validator types them as `string`, not
 * `['string','null']` — a blank Tamil field is rejected by the database, so it
 * is caught here with a message that says what to do instead.
 */
function QuestionEditor({
  lang,
  questionId,
  onClose,
  onSaved
}: {
  lang: Lang;
  questionId: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(questionId !== null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // An edit whose question never arrived. The form would open blank, and
  // saving it would overwrite the stored question with whatever was typed.
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadKey, setLoadKey] = useState(0);

  const [topicId, setTopicId] = useState<number | ''>('');
  const [topics, setTopics] = useState<{ id: number; label: string }[]>([]);
  // Without the list the topic box is empty while the question still holds its
  // stored topic, so Save would file it somewhere the admin cannot see.
  const [topicsFailed, setTopicsFailed] = useState(false);
  // A ref beside busy: two taps in one frame both read busy as false.
  const saveLock = useRef(false);
  const [en, setEn] = useState('');
  const [ta, setTa] = useState('');
  const [difficulty, setDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [pyqYear, setPyqYear] = useState('');
  const [explanationEn, setExplanationEn] = useState('');
  const [explanationTa, setExplanationTa] = useState('');
  const [options, setOptions] = useState<DraftOption[]>(BLANK_OPTIONS);
  // Live = shown to learners. Off is "retired": kept for past attempts but
  // left out of new quizzes. This switch is how a retired question comes back.
  const [isActive, setIsActive] = useState(true);

  // Every topic across every subject, so the composer can file a question
  // anywhere without first choosing a subject.
  useEffect(() => {
    api
      .exams()
      .then(async (exams) => {
        const subjectLists = await Promise.all(exams.map((e) => api.subjects(e.id)));
        const subjects = new Map<string, string>();
        for (const list of subjectLists) for (const s of list) subjects.set(s.id, s.en);
        const all = await Promise.all(
          [...subjects.keys()].map(async (sid) => {
            const list = await api.topics(sid);
            return list.map((t) => ({ id: t.id, label: `${subjects.get(sid)} · ${t.en}` }));
          })
        );
        setTopics(all.flat().sort((a, b) => a.label.localeCompare(b.label)));
      })
      .catch((e) => {
        setTopicsFailed(true);
        setError(`Could not load the topic list: ${message(e)}`);
      });
  }, []);

  useEffect(() => {
    if (questionId === null) return;
    let cancelled = false;
    api.admin
      .question(questionId)
      .then((q) => {
        if (cancelled) return;
        setTopicId(q.topicId);
        setEn(q.en);
        setTa(q.ta);
        setDifficulty(q.difficulty);
        setPyqYear(q.pyqYear ? String(q.pyqYear) : '');
        setExplanationEn(q.explanationEn ?? '');
        setExplanationTa(q.explanationTa ?? '');
        setOptions(q.options.map((o) => ({ id: o.id, en: o.en, ta: o.ta, isCorrect: o.isCorrect })));
        setIsActive(q.isActive);
        setLoading(false);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(message(e));
          setLoadFailed(true);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [questionId, loadKey]);

  const isBlank = (o: DraftOption) => !o.en.trim() && !o.ta.trim();

  // A blank option is dropped on save, so it cannot stay the correct one:
  // clearing the text of the marked option clears its mark too. Before, the
  // badge stayed on and save answered "Mark one option as correct."
  const setOption = (index: number, patch: Partial<DraftOption>) =>
    setOptions((prev) =>
      prev.map((o, i) => {
        if (i !== index) return o;
        const next = { ...o, ...patch };
        return isBlank(next) ? { ...next, isCorrect: false } : next;
      })
    );

  // Exactly one correct option, enforced by the database too — picking one
  // clears the rest rather than letting the server reject the save. A blank
  // option cannot be picked; its button is disabled.
  const markCorrect = (index: number) =>
    setOptions((prev) => (isBlank(prev[index]) ? prev : prev.map((o, i) => ({ ...o, isCorrect: i === index }))));

  async function save() {
    if (busy || loadFailed || saveLock.current) return;
    setError(null);

    if (topicsFailed) return setError('The topic list did not load, so this cannot be saved. Go back and open the question again.');
    if (topicId === '') return setError('Choose a topic.');
    const year = pyqYear.trim() ? Number(pyqYear) : null;
    const maxYear = new Date().getFullYear() + 1;
    if (year !== null && (!Number.isInteger(year) || year < 1950 || year > maxYear)) {
      return setError(`PYQ year must be between 1950 and ${maxYear}, or left empty.`);
    }
    if (!en.trim()) return setError('English question text is required.');
    if (!ta.trim()) return setError('Tamil question text is required. Repeat the English if there is no translation yet.');
    const filled = options.filter((o) => o.en.trim() || o.ta.trim());
    if (filled.length < 2) return setError('At least two options are required.');
    const half = options.findIndex((o) => (o.en.trim() || o.ta.trim()) && !(o.en.trim() && o.ta.trim()));
    if (half >= 0) return setError(`Option ${String.fromCharCode(65 + half)} needs both English and Tamil text.`);
    if (!filled.some((o) => o.isCorrect)) return setError('Mark one option as correct.');

    const body = {
      topicId: Number(topicId),
      en: en.trim(),
      ta: ta.trim(),
      difficulty,
      pyqYear: year,
      explanationEn: explanationEn.trim() || null,
      explanationTa: explanationTa.trim() || null,
      options: filled.map((o) => ({ id: o.id, en: o.en.trim(), ta: o.ta.trim(), isCorrect: o.isCorrect })),
      isActive
    };

    saveLock.current = true;
    setBusy(true);
    try {
      if (questionId === null) await api.admin.createQuestion(body);
      else await api.admin.updateQuestion(questionId, body);
      onSaved();
    } catch (e) {
      setError(message(e));
      setBusy(false);
    } finally {
      saveLock.current = false;
    }
  }

  if (loading) return <Loading />;

  if (loadFailed) {
    return (
      <div style={{ padding: '16px 16px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={txt(lang, 16, 700, 'var(--tm-navy-ink)')}>{`Edit #Q-${questionId}`}</div>
        <ErrorNote lang={lang}>{`Could not load this question: ${error ?? 'unknown error'}`}</ErrorNote>
        <div style={{ display: 'flex', gap: 10 }}>
          <PageButton label="Back" disabled={false} onClick={onClose} lang={lang} />
          <PageButton label="Try again" disabled={false} onClick={() => {
              setLoadFailed(false);
              setError(null);
              setLoading(true);
              setLoadKey((k) => k + 1);
            }} lang={lang} />
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '16px 16px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <StickyHeader gutter={16} style={{ margin: '-16px -16px 0', padding: '4px 16px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cancel"
          style={{
            all: 'unset',
            cursor: 'pointer',
            width: 44,
            height: 44,
            marginLeft: -10,
            borderRadius: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--tm-text)'
          }}
        >
          <Icon path="M19 12H5m7 7-7-7 7-7" size={19} stroke="currentColor" width={2} />
        </button>
        <div style={txt(lang, 16, 700, 'var(--tm-navy-ink)')}>
          {questionId === null ? 'New question' : `Edit #Q-${questionId}`}
        </div>
      </div>
      </StickyHeader>

      {error && <ErrorNote lang={lang}>{error}</ErrorNote>}

      <Labelled lang={lang} label="Topic">
        <select
          value={topicId}
          onChange={(e) => setTopicId(e.target.value ? Number(e.target.value) : '')}
          style={fieldStyle(lang)}
        >
          <option value="">Choose a topic…</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </Labelled>

      <Labelled lang={lang} label="Question — English">
        <textarea value={en} onChange={(e) => setEn(e.target.value)} rows={3} style={fieldStyle(lang, true)} />
      </Labelled>

      <Labelled lang={lang} label="Question — Tamil">
        <textarea value={ta} onChange={(e) => setTa(e.target.value)} rows={3} style={fieldStyle('ta', true)} />
      </Labelled>

      <div style={sectionLabel(lang)}>Options — mark one correct</div>
      {options.map((o, i) => (
        <div key={i} style={{ ...card, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={txt(lang, 12, 700, 'var(--tm-muted2)', { letterSpacing: '0.08em' })}>
              {String.fromCharCode(65 + i)}
            </div>
            <button
              type="button"
              onClick={() => markCorrect(i)}
              disabled={isBlank(o)}
              title={isBlank(o) ? 'Type the option first' : undefined}
              style={{
                all: 'unset',
                boxSizing: 'border-box',
                cursor: isBlank(o) ? 'default' : 'pointer',
                opacity: isBlank(o) ? 0.45 : 1,
                minHeight: 44,
                padding: '0 14px',
                borderRadius: 999,
                border: `1.5px solid ${o.isCorrect ? GREEN : 'var(--tm-card-border)'}`,
                background: o.isCorrect ? GREEN : 'transparent',
                color: o.isCorrect ? 'var(--tm-on-status)' : 'var(--tm-muted2)',
                fontFamily: fontFor(lang),
                fontSize: 12,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center'
              }}
            >
              {o.isCorrect ? 'Correct' : 'Mark correct'}
            </button>
          </div>
          <input
            value={o.en}
            onChange={(e) => setOption(i, { en: e.target.value })}
            placeholder="English"
            style={fieldStyle(lang)}
          />
          <input
            value={o.ta}
            onChange={(e) => setOption(i, { ta: e.target.value })}
            placeholder="Tamil"
            style={fieldStyle('ta')}
          />
        </div>
      ))}

      <Labelled lang={lang} label="Explanation — English (optional)">
        <textarea
          value={explanationEn}
          onChange={(e) => setExplanationEn(e.target.value)}
          rows={2}
          style={fieldStyle(lang, true)}
        />
      </Labelled>

      <Labelled lang={lang} label="Explanation — Tamil (optional)">
        <textarea
          value={explanationTa}
          onChange={(e) => setExplanationTa(e.target.value)}
          rows={2}
          style={fieldStyle('ta', true)}
        />
      </Labelled>

      <div style={{ display: 'flex', gap: 10 }}>
        <Labelled lang={lang} label="Difficulty">
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as 'EASY' | 'MEDIUM' | 'HARD')}
            style={fieldStyle(lang)}
          >
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
        </Labelled>
        <Labelled lang={lang} label="PYQ year (optional)">
          <input
            value={pyqYear}
            onChange={(e) => setPyqYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="2025"
            inputMode="numeric"
            style={fieldStyle(lang)}
          />
        </Labelled>
      </div>

      <div style={{ ...card, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={txt(lang, 14, 600, 'var(--tm-text)')}>Live</div>
          <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 2 })}>
            {isActive ? 'Shown to learners in new quizzes' : 'Retired: kept for past attempts, left out of new quizzes'}
          </div>
        </div>
        <Switch checked={isActive} onChange={setIsActive} label="Live" />
      </div>

      <button
        type="button"
        onClick={save}
        disabled={busy}
        style={{
          all: 'unset',
          boxSizing: 'border-box',
          cursor: busy ? 'default' : 'pointer',
          width: '100%',
          minHeight: 48,
          borderRadius: 12,
          background: 'var(--tm-navy-ink)',
          color: 'var(--tm-on-navy)',
          fontFamily: fontFor(lang),
          fontSize: 15,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 4,
          opacity: busy ? 0.6 : 1
        }}
      >
        {busy ? 'Saving…' : questionId === null ? 'Create question' : 'Save changes'}
      </button>
    </div>
  );
}

function Labelled({ lang, label, children }: { lang: Lang; label: string; children: React.ReactNode }) {
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div
        style={txt(lang, 12, 700, 'var(--tm-navy-ink)', {
          letterSpacing: '0.07em',
          textTransform: 'uppercase' as const,
          marginBottom: 6
        })}
      >
        {label}
      </div>
      {children}
    </div>
  );
}

function fieldStyle(lang: Lang, multiline = false): React.CSSProperties {
  return {
    all: 'unset',
    boxSizing: 'border-box',
    width: '100%',
    minHeight: multiline ? 64 : 44,
    padding: multiline ? '10px 12px' : '0 12px',
    background: 'var(--tm-field-bg)',
    border: '1.5px solid var(--tm-card-border)',
    borderRadius: 12,
    fontFamily: fontFor(lang),
    fontSize: 14,
    lineHeight: 1.5,
    color: 'var(--tm-text)',
    display: 'block'
  };
}
