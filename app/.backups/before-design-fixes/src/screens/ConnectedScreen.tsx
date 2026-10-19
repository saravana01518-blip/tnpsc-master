import { useEffect, useState } from 'react';
import { api } from '../apiClient';
import { ApiError, type Subject, type User } from '../api';
import { STRINGS, type Lang } from '../i18n';
import { Avatar, cardStyle, ErrorNote, Icon, LangToggle, txt } from '../components/ui';

/**
 * The home screen: who you are, and the subjects under your target exam.
 *
 * It began as a connection proof and grew a banner naming the API it had
 * reached, a streak/quizzes/accuracy row, and cards for the daily challenge
 * and revision. All of it has been stripped back to the subject list, which
 * is the thing worth landing on. The stats still live on the profile screen.
 *
 * The DAILY_CHALLENGE and REVISION quiz types still work server-side, but
 * nothing in the app can start one any more -- this screen held the only
 * entry point for both. Re-adding one means a card here (see the git history
 * for ModeCard) or a new control elsewhere.
 */
export function ConnectedScreen({
  user,
  lang,
  setLang,
  onOpenProfile,
  onBrowseSubject
}: {
  user: User;
  lang: Lang;
  setLang: (l: Lang) => void;
  onOpenProfile: () => void;
  /** Opens the unit picker for this subject. */
  onBrowseSubject: (subjectId: string, subjectName: { en: string; ta: string }) => void;
}) {
  const L = STRINGS[lang];
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
          examId = list[0]?.id ?? 'g4';
        }
        setSubjects(await api.subjects(examId));
      } catch (err) {
        setError(err instanceof ApiError ? err.message : String(err));
      }
    })();
  }, [user.targetExamId]);

  const name = (o: { en: string; ta: string }) => (lang === 'ta' ? o.ta : o.en);

  return (
    <div
      style={{
        minHeight: '100%',
        boxSizing: 'border-box',
        padding: '18px 20px 26px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={txt(lang, 11, 700, 'var(--tm-muted3)', { letterSpacing: '0.12em', textTransform: 'uppercase' })}>
            {L.signedInAs}
          </div>
          <div style={txt(lang, 18, 700, 'var(--tm-navy-ink)', { marginTop: 2 })}>{user.fullName}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <LangToggle lang={lang} setLang={setLang} />
          {/* Theme, settings and account details all live behind this. */}
          <Avatar name={user.fullName} onClick={onOpenProfile} title={L.openProfile} />
        </div>
      </div>

      {error && <ErrorNote lang={lang}>{error}</ErrorNote>}


      {subjects.length > 0 && (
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
                    <div style={txt(lang, 11.5, 400, 'var(--tm-muted2)', { marginTop: 1 })}>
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
    </div>
  );
}
