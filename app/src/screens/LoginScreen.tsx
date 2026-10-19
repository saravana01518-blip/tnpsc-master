import { useRef, useState } from 'react';
import { api } from '../apiClient';
import { ApiError, type User } from '../api';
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
  OutlineButton,
  PrimaryButton,
  ThemeToggle,
  txt
} from '../components/ui';

interface Props {
  lang: Lang;
  setLang: (l: Lang) => void;
  dark: boolean;
  setDark: (d: boolean) => void;
  onSignedIn: (user: User) => void;
  goRegister: () => void;
  goForgot: () => void;
  goAdmin: () => void;
}

export function LoginScreen({ lang, setLang, dark, setDark, onSignedIn, goRegister, goForgot, goAdmin }: Props) {
  const L = STRINGS[lang];
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [pwShown, setPwShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A ref, not the state: two taps in the same frame both read busy === false,
  // because the re-render that sets it has not happened yet.
  const inFlight = useRef(false);

  async function submit() {
    // Guard re-entry: a double-fire would otherwise get two requests away
    // before the busy state lands.
    if (inFlight.current) return;
    if (!identifier.trim() || !password.trim()) {
      setError(L.fillEveryField);
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await api.login({ identifier: identifier.trim(), password }));
    } catch (err) {
      // The server's messages are already written for a learner to read; only
      // network trouble needs wording of our own.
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
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <img
          src="/tnpsc-master-logo.png"
          alt={L.appName}
          // The PNG has a solid white background (no transparency), so it is shown
          // as a rounded app-icon tile rather than a bare white square, which in
          // dark mode looked like a hole in the page.
          style={{
            width: 88,
            height: 88,
            objectFit: 'contain',
            borderRadius: 22,
            background: '#FFFFFF',
            border: '1px solid var(--tm-card-border)',
            boxShadow: '0 6px 18px rgba(15, 22, 38, 0.10)'
          }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
          <ThemeToggle lang={lang} dark={dark} setDark={setDark} />
          <LangToggle lang={lang} setLang={setLang} />
        </div>
      </div>

      <div style={cardStyle}>
        <div style={txt(lang, lang === 'ta' ? 22 : 24, 700, 'var(--tm-navy-ink)', { textAlign: 'center' })}>
          {L.loginTitle}
        </div>
        <div style={txt(lang, 13, 400, 'var(--tm-muted1)', { textAlign: 'center', marginTop: 6 })}>
          {L.loginSub}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <Field
            lang={lang}
            label={L.idLabel}
            value={identifier}
            onChange={(v) => {
              setIdentifier(v);
              setError(null);
            }}
            placeholder={L.idPlaceholder}
            iconPath={ICONS.user}
            autoComplete="username"
          />

          <Field
            lang={lang}
            label={L.pwLabel}
            value={password}
            onChange={(v) => {
              setPassword(v);
              setError(null);
            }}
            placeholder={L.pwEnter}
            iconPath={ICONS.lock}
            type={pwShown ? 'text' : 'password'}
            autoComplete="current-password"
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

          {/* Above the error, so a failed login does not push it off the fold. */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -6 }}>
            <LinkButton lang={lang} onClick={goForgot}>
              {L.forgot}
            </LinkButton>
          </div>

          {error && <ErrorNote lang={lang}>{error}</ErrorNote>}

          <PrimaryButton lang={lang} type="submit" disabled={busy}>
            {busy ? L.working : L.loginBtn}
          </PrimaryButton>
        </form>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 20 }}>
          <div style={{ flex: 1, height: 1, background: 'var(--tm-card-border)' }} />
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: '0.12em',
              color: 'var(--tm-muted3)',
              fontFamily: fontFor(lang)
            }}
          >
            {L.or}
          </div>
          <div style={{ flex: 1, height: 1, background: 'var(--tm-card-border)' }} />
        </div>

        <div style={txt(lang, 13, 400, 'var(--tm-muted1)', { textAlign: 'center', marginTop: 14 })}>
          {L.noAccount}
        </div>
        <OutlineButton lang={lang} onClick={goRegister}>
          {L.createBtn}
        </OutlineButton>

      </div>

      <FooterLinks lang={lang} items={L.loginFoot} />

      {/* Out of the login card and below the footer, in plain grey: staff know
          to look for it, and aspirants are not invited to try it. */}
      <button
        type="button"
        onClick={goAdmin}
        style={{
          all: 'unset',
          cursor: 'pointer',
          alignSelf: 'center',
          minHeight: 44,
          padding: '0 12px',
          display: 'flex',
          alignItems: 'center',
          ...txt(lang, 12, 500, 'var(--tm-muted2)'),
          textDecoration: 'underline'
        }}
      >
        {L.adminLink}
      </button>
    </div>
  );
}
