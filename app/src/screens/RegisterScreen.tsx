import { useEffect, useRef, useState } from 'react';
import { api, DEFAULT_EXAM_ID } from '../apiClient';
import { ApiError, type Exam, type User } from '../api';
import { STRINGS, fontFor, type Lang } from '../i18n';
import {
  cardStyle,
  ErrorNote,
  Field,
  FooterLinks,
  ICONS,
  Icon,
  LangToggle,
  LinkButton,
  PrimaryButton,
  SelectField,
  ThemeToggle,
  StickyHeader,
  txt
} from '../components/ui';

interface Props {
  lang: Lang;
  setLang: (l: Lang) => void;
  dark: boolean;
  setDark: (d: boolean) => void;
  onSignedIn: (user: User) => void;
  goLogin: () => void;
}

export function RegisterScreen({ lang, setLang, dark, setDark, onSignedIn, goLogin }: Props) {
  const L = STRINGS[lang];
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pwShown, setPwShown] = useState(false);
  // Empty until the exam list arrives: sending a hidden default when the list
  // failed to load filed the learner under an exam they never saw.
  const [targetExamId, setTargetExamId] = useState('');
  const [exams, setExams] = useState<Exam[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A ref, not the state: two taps in the same frame both read busy === false,
  // because the re-render that sets it has not happened yet.
  const inFlight = useRef(false);

  // The exam list is public, so the picker fills in before anyone signs in.
  useEffect(() => {
    api
      .exams()
      .then((list) => {
        setExams(list);
        setTargetExamId((cur) => cur || (list.find((e) => e.id === DEFAULT_EXAM_ID) ?? list[0])?.id || '');
      })
      .catch(() => setExams([]));
  }, []);

  async function submit() {
    if (inFlight.current) return;
    if (!fullName.trim() || !email.trim() || !mobile.trim() || !password.trim() || !confirm) {
      setError(L.fillEveryField);
      return;
    }
    // The server enforces this too, but its reply is English-only — checking
    // here means a Tamil user gets the reason in Tamil, without a round trip.
    if (password.length < 8) {
      setError(L.pwTooShort);
      return;
    }
    // A typo in a password nobody can see locks the learner out of a brand-new
    // account, and there is no password reset yet.
    if (password !== confirm) {
      setError(L.fpMismatch);
      return;
    }
    // Checked here rather than left to the browser: the form is noValidate,
    // because the browser's own email tooltip is English-only and the Android
    // WebView does not show it at all -- Register just silently did nothing.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(L.badEmail);
      return;
    }
    // Ten digits, as the server insists, after a +91 or leading 0 is dropped.
    // Said here in the learner's language rather than as an English 400.
    const digits = mobile.split('').filter((c) => c >= '0' && c <= '9').join('');
    const ten = digits.length > 10 ? digits.slice(-10) : digits;
    if (ten.length !== 10) {
      setError(L.badMobile);
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      onSignedIn(
        await api.register({
          fullName: fullName.trim(),
          email: email.trim(),
          // The server strips non-digits too, but the placeholder shows a space
          // and there is no reason to send it.
          mobile: ten,
          password,
          targetExamId: targetExamId || undefined
        })
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100%',
        boxSizing: 'border-box',
        padding: '18px 20px 26px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16
      }}
    >
      <StickyHeader style={{ margin: '-18px -20px 0', padding: '4px 20px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <button
          onClick={goLogin}
          aria-label={L.back}
          style={{
            all: 'unset',
            cursor: 'pointer',
            flex: 'none',
            width: 44,
            height: 44,
            marginLeft: -8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--tm-navy-ink)'
          }}
        >
          <Icon path={ICONS.back} size={20} />
        </button>
        <div
          style={{
            // Shrinks and wraps: the Tamil app name kept its full width and
            // pushed the theme and language buttons 21px off a 375px screen.
            flex: 1,
            minWidth: 0,
            textAlign: 'center',
            lineHeight: 1.25,
            overflowWrap: 'anywhere',
            fontFamily: fontFor(lang),
            fontSize: lang === 'ta' ? 15 : 17,
            fontWeight: 700,
            color: 'var(--tm-navy-ink)'
          }}
        >
          {L.appName}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
          <ThemeToggle lang={lang} dark={dark} setDark={setDark} />
          <LangToggle lang={lang} setLang={setLang} />
        </div>
      </div>
      </StickyHeader>

      <div style={cardStyle}>
        <div style={txt(lang, lang === 'ta' ? 22 : 24, 700, 'var(--tm-navy-ink)', { textAlign: 'center' })}>
          {L.regTitle}
        </div>
        <div style={txt(lang, 13, 400, 'var(--tm-muted1)', { textAlign: 'center', marginTop: 6 })}>
          {L.regSub}
        </div>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <Field
            lang={lang}
            label={L.nameLabel}
            value={fullName}
            onChange={(v) => {
              setFullName(v);
              setError(null);
            }}
            placeholder={L.namePlaceholder}
            iconPath={ICONS.user}
            autoComplete="name"
          />
          <Field
            lang={lang}
            label={L.emailLabel}
            value={email}
            onChange={(v) => {
              setEmail(v);
              setError(null);
            }}
            placeholder={L.emailPlaceholder}
            iconPath={ICONS.email}
            type="email"
            inputMode="email"
            autoComplete="email"
          />
          <Field
            lang={lang}
            label={L.mobileLabel}
            value={mobile}
            onChange={(v) => {
              setMobile(v);
              setError(null);
            }}
            placeholder={L.mobilePlaceholder}
            iconPath={ICONS.mobile}
            inputMode="tel"
            autoComplete="tel"
          />

          {exams.length > 0 && (
            <SelectField
              lang={lang}
              label={L.examLabel}
              value={targetExamId}
              onChange={setTargetExamId}
              iconPath={ICONS.exam}
              options={exams.map((e) => ({ id: e.id, label: lang === 'ta' ? e.ta : e.en }))}
            />
          )}

          <Field
            lang={lang}
            label={L.pwLabel}
            value={password}
            onChange={(v) => {
              setPassword(v);
              setError(null);
            }}
            placeholder={L.pwPlaceholder}
            iconPath={ICONS.lock}
            type={pwShown ? 'text' : 'password'}
            autoComplete="new-password"
            trailing={
              <button
                type="button"
                onClick={() => setPwShown(!pwShown)}
                aria-label={pwShown ? 'Hide password' : 'Show password'}
                style={{
                  all: 'unset',
                  cursor: 'pointer',
                  width: 44,
                  height: 44,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--tm-muted3)'
                }}
              >
                <Icon path={ICONS.eye} size={18} width={1.8} />
              </button>
            }
          />

          <Field
            lang={lang}
            label={L.confirmPwLabel}
            value={confirm}
            onChange={(v) => {
              setConfirm(v);
              setError(null);
            }}
            placeholder={L.confirmPwPlaceholder}
            iconPath={ICONS.lock}
            type={pwShown ? 'text' : 'password'}
            autoComplete="new-password"
          />

          {error && <ErrorNote lang={lang}>{error}</ErrorNote>}

          <PrimaryButton lang={lang} type="submit" disabled={busy}>
            {busy ? L.working : L.regBtn}
          </PrimaryButton>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
            <div style={txt(lang, 13, 400, 'var(--tm-muted1)')}>{L.haveAccount}</div>
            <LinkButton lang={lang} onClick={goLogin}>
              {L.loginWord}
            </LinkButton>
          </div>
        </form>
      </div>

      <FooterLinks lang={lang} items={L.regFoot} />
    </div>
  );
}
