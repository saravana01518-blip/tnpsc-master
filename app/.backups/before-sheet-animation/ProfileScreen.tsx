import { useEffect, useState } from 'react';
import { api } from '../apiClient';
import { ApiError, type Exam, type Preferences, type Stats, type User } from '../api';
import { STRINGS, fontFor, type Lang } from '../i18n';
import { ORANGE } from '../theme';
import {
  Avatar,
  DetailRow,
  ErrorNote,
  Icon,
  ICONS,
  LearnerTabs,
  OutlineButton,
  PrimaryButton,
  SettingRow,
  Sheet,
  StickyHeader,
  Switch,
  cardStyle,
  txt,
  type LearnerTab
} from '../components/ui';

interface Props {
  user: User;
  lang: Lang;
  setLang: (l: Lang) => void;
  dark: boolean;
  setDark: (d: boolean) => void;
  /** Admin only: Profile is a page above the admin panel, so it has a way back. */
  onBack?: () => void;
  /** Learner only: Profile is a tab, reached and left through the bottom bar. */
  onTab?: (tab: LearnerTab) => void;
  onLogout: () => void;
}

export function ProfileScreen({ user, lang, setLang, dark, setDark, onBack, onTab, onLogout }: Props) {
  const L = STRINGS[lang];
  const [stats, setStats] = useState<Stats | null>(null);
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  // What is currently typed in the questions-per-quiz box, while it differs
  // from the saved value. Kept out of `prefs` so a half-typed or out-of-range
  // number never masquerades as a saved preference: null means "show the saved
  // one".
  const [countDraft, setCountDraft] = useState<string | null>(null);
  const [exams, setExams] = useState<Exam[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [s, p, e] = await Promise.all([api.stats(), api.preferences(), api.exams()]);
        setStats(s);
        setPrefs(p);
        setExams(e);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : String(err));
      }
    })();
  }, []);

  /**
   * Optimistic: the switch moves at once and the server catches up. If the save
   * fails the value goes back and the learner is told, rather than the UI
   * quietly disagreeing with the database.
   */
  async function save(patch: Partial<Preferences>) {
    if (!prefs) return;
    const previous = prefs;
    setPrefs({ ...prefs, ...patch });
    setError(null);
    try {
      setPrefs(await api.savePreferences(patch));
    } catch {
      setPrefs(previous);
      setError(L.saveFailed);
    }
  }

  const targetExam = exams.find((e) => e.id === user.targetExamId);
  const examName = targetExam ? (lang === 'ta' ? targetExam.ta : targetExam.en) : L.notSet;

  const memberSince = new Date(user.createdAt).toLocaleDateString(
    lang === 'ta' ? 'ta-IN' : 'en-IN',
    { day: 'numeric', month: 'short', year: 'numeric' }
  );

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
    <div
      style={{
        flex: 1,
        boxSizing: 'border-box',
        padding: '18px 20px 26px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14
      }}
    >
      <StickyHeader>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 44 }}>
        {onBack && (
        <button
          onClick={onBack}
          aria-label="Back"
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
          <Icon path={ICONS.back} size={20} />
        </button>
        )}
        <div>
          <div style={txt(lang, 17, 700, 'var(--tm-navy-ink)')}>{L.profile}</div>
          <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 1 })}>{L.profileSub}</div>
        </div>
      </div>
      </StickyHeader>

      {error && <ErrorNote lang={lang}>{error}</ErrorNote>}

      <div style={{ ...cardStyle, display: 'flex', alignItems: 'center', gap: 14 }}>
        <Avatar name={user.fullName} size={56} />
        <div style={{ minWidth: 0 }}>
          <div style={txt(lang, 17, 700, 'var(--tm-text)', { overflowWrap: 'anywhere' })}>
            {user.fullName}
          </div>
          <div
            style={txt(lang, 13, 400, 'var(--tm-muted2)', {
              marginTop: 2,
              overflowWrap: 'anywhere'
            })}
          >
            {user.email}
          </div>
        </div>
      </div>

      {stats && (
        <div style={{ display: 'flex', gap: 10 }}>
          {[
            { label: L.statStreak, value: String(stats.streakDays) },
            { label: L.statQuizzes, value: String(stats.quizzesDone) },
            // No answers yet means no accuracy yet, not 0%.
            { label: L.statAccuracy, value: stats.totalQuestionsAttempted ? `${stats.accuracyPct}%` : '—' }
          ].map((s) => (
            <div
              key={s.label}
              style={{ ...cardStyle, flex: 1, padding: '14px 12px', textAlign: 'center' }}
            >
              <div style={{ fontFamily: fontFor('en'), fontSize: 22, fontWeight: 700, color: 'var(--tm-orange-ink)' }}>
                {s.value}
              </div>
              <div style={txt(lang, 12, 500, 'var(--tm-muted2)', { marginTop: 3 })}>{s.label}</div>
            </div>
          ))}
        </div>
      )}
      {/* A quiz scored 1/6 with five skipped shows 100% here; say why. */}
      {stats && stats.totalQuestionsAttempted > 0 && (
        <div style={txt(lang, 12, 400, 'var(--tm-muted1)', { marginTop: -6, padding: '0 4px' })}>
          {L.accuracyNote}
        </div>
      )}

      <div style={cardStyle}>
        <div style={txt(lang, 16, 600, 'var(--tm-text)', { marginBottom: 4 })}>
          {L.accountDetails}
        </div>
        <DetailRow lang={lang} label={L.emailRow} value={user.email} />
        <DetailRow lang={lang} label={L.mobileRow} value={user.mobile} />
        <DetailRow lang={lang} label={L.targetExamRow} value={examName} />
        <DetailRow lang={lang} label={L.memberSince} value={memberSince} last />
      </div>

      {prefs && (
        <div style={cardStyle}>
          <div style={txt(lang, 16, 600, 'var(--tm-text)', { marginBottom: 4 })}>{L.settings}</div>

          <SettingRow
            lang={lang}
            label={L.settingLanguage}
            control={
              <div
                style={{
                  display: 'flex',
                  background: 'var(--tm-chip-bg)',
                  borderRadius: 999,
                  padding: 3
                }}
              >
                {(['en', 'ta'] as const).map((code) => (
                  <button
                    key={code}
                    onClick={() => setLang(code)}
                    style={{
                      all: 'unset',
                      cursor: 'pointer',
                      minHeight: 44,
                      padding: '0 14px',
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: 700,
                      fontFamily: fontFor(code),
                      display: 'flex',
                      alignItems: 'center',
                      background: lang === code ? ORANGE : 'transparent',
                      color: lang === code ? 'var(--tm-on-orange)' : 'var(--tm-muted2)'
                    }}
                  >
                    {code === 'en' ? 'EN' : 'தமிழ்'}
                  </button>
                ))}
              </div>
            }
          />

          <SettingRow
            lang={lang}
            label={L.settingDark}
            control={<Switch checked={dark} onChange={setDark} label={L.settingDark} />}
          />

          <SettingRow
            lang={lang}
            label={L.settingTimer}
            control={
              <Switch
                checked={prefs.timerDefault}
                onChange={(v) => void save({ timerDefault: v })}
                label={L.settingTimer}
              />
            }
          />

          <SettingRow
            lang={lang}
            label={L.settingReveal}
            control={
              <Switch
                checked={prefs.revealAfterAnswer}
                onChange={(v) => void save({ revealAfterAnswer: v })}
                label={L.settingReveal}
              />
            }
          />

          <SettingRow
            lang={lang}
            label={L.settingCount}
            hint={L.settingCountHint}
            last
            control={
              <input
                type="number"
                min={1}
                max={200}
                value={countDraft ?? String(prefs.defaultQuestionCount)}
                onChange={(e) => {
                  setCountDraft(e.target.value);
                  setError(null);
                }}
                // Saved on blur, not on every keystroke — typing "25" would
                // otherwise send a 2 first, and the server rejects nothing in
                // range but the round trips are pointless.
                //
                // Dropping the draft on blur is what puts the saved value back
                // in the box when the number was out of range. The server
                // enforces the same 1..200, so silently keeping a rejected
                // number on screen would have the box disagree with the
                // database until the next reload.
                onBlur={(e) => {
                  const n = Number(e.target.value);
                  setCountDraft(null);
                  if (Number.isInteger(n) && n >= 1 && n <= 200) {
                    if (n !== prefs.defaultQuestionCount) void save({ defaultQuestionCount: n });
                  } else {
                    setError(L.countOutOfRange);
                  }
                }}
                style={{
                  all: 'unset',
                  width: 56,
                  textAlign: 'center',
                  minHeight: 44,
                  borderRadius: 12,
                  background: 'var(--tm-field-bg)',
                  border: '1.5px solid var(--tm-card-border)',
                  fontFamily: fontFor('en'),
                  fontSize: 14,
                  fontWeight: 600,
                  color: 'var(--tm-text)'
                }}
              />
            }
          />
        </div>
      )}

      <OutlineButton lang={lang} onClick={() => setConfirmLogout(true)}>
        {L.logout}
      </OutlineButton>
    </div>

      {onTab && <LearnerTabs lang={lang} active="profile" go={onTab} />}

      {confirmLogout && (
        <Sheet onClose={() => setConfirmLogout(false)} label={L.logout}>
          <div style={txt(lang, 15, 500, 'var(--tm-text)', { lineHeight: 1.5 })}>{L.logoutConfirm}</div>
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <div style={{ flex: 1 }}>
              <OutlineButton lang={lang} onClick={() => setConfirmLogout(false)}>
                {L.cancel}
              </OutlineButton>
            </div>
            <div style={{ flex: 1 }}>
              <PrimaryButton lang={lang} onClick={onLogout}>
                {L.logout}
              </PrimaryButton>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
