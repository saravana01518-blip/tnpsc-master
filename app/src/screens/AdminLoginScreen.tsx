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
  OutlineButton,
  PrimaryButton,
  ThemeToggle,
  txt
} from '../components/ui';

/**
 * Administrator sign-in.
 *
 * There is no separate admin endpoint, and this screen does not invent one: it
 * posts to the same /api/auth/login as the aspirant form. The only thing it
 * adds is a check on the role that comes back, so arriving through this door
 * and landing on the learner home is not possible.
 *
 * A non-admin who signs in here is signed straight back out again. Without
 * that, a learner's correct password would leave a live session behind while
 * the screen claimed the login had failed.
 *
 * Bad credentials and a valid non-admin account report differently, which
 * was asked for so staff are not left guessing which of the two went wrong.
 * The cost is that someone holding a working password can learn whether that
 * account is an administrator. See alDenied / alNotAdmin in i18n.ts.
 */

interface Props {
  lang: Lang;
  setLang: (l: Lang) => void;
  dark: boolean;
  setDark: (d: boolean) => void;
  onSignedIn: (user: User) => void;
  goLogin: () => void;
}

export function AdminLoginScreen({ lang, setLang, dark, setDark, onSignedIn, goLogin }: Props) {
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
    // Same re-entry guard as LoginScreen: a ref, since the busy state lands
    // too late to stop a double submit on its own.
    if (inFlight.current) return;
    if (!identifier.trim() || !password.trim()) {
      setError(L.fillEveryField);
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const user = await api.login({ identifier: identifier.trim(), password });
      if (user.role !== 'ADMIN') {
        // The credentials were good, so a session now exists. Drop it before
        // reporting the failure, or the app would be holding a token for an
        // account it just told the user it would not let in.
        await api.logout();
        setError(L.alNotAdmin);
        return;
      }
      // App.tsx already renders AdminApp for an ADMIN user, so handing the
      // user up is the whole of the redirect. No route to push.
      onSignedIn(user);
    } catch (err) {
      // A 401 here means a bad password. It is reported with the same wording
      // as a valid learner account, so the two stay indistinguishable.
      if (err instanceof ApiError && err.status === 401) setError(L.alDenied);
      else setError(err instanceof ApiError ? err.message : String(err));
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
        <button
          type="button"
          onClick={goLogin}
          aria-label={L.back}
          style={{
            all: 'unset',
            cursor: 'pointer',
            width: 44,
            height: 44,
            marginLeft: -6,
            display: 'flex',
            alignItems: 'center',
            color: 'var(--tm-navy-ink)'
          }}
        >
          <Icon path={ICONS.back} size={20} />
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
          <ThemeToggle lang={lang} dark={dark} setDark={setDark} />
          <LangToggle lang={lang} setLang={setLang} />
        </div>
      </div>

      <div style={cardStyle}>
        {/* The badge is what tells an aspirant who wandered here that this is
            not their sign-in, before they start typing. */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 11px',
              borderRadius: 999,
              background: 'var(--tm-navy-soft, rgba(27, 54, 93, 0.08))',
              color: 'var(--tm-navy-ink)',
              fontFamily: fontFor(lang),
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: '0.1em'
            }}
          >
            <Icon path={ICONS.lock} size={12} width={2} />
            {L.alBadge}
          </div>
        </div>

        <div
          style={txt(lang, lang === 'ta' ? 21 : 23, 700, 'var(--tm-navy-ink)', {
            textAlign: 'center',
            marginTop: 12
          })}
        >
          {L.alTitle}
        </div>
        <div style={txt(lang, 13, 400, 'var(--tm-muted1)', { textAlign: 'center', marginTop: 6 })}>
          {L.alSub}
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

          {error && <ErrorNote lang={lang}>{error}</ErrorNote>}

          <PrimaryButton lang={lang} type="submit" disabled={busy}>
            {busy ? L.working : L.alBtn}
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

        <OutlineButton lang={lang} onClick={goLogin}>
          {L.alBackToUser}
        </OutlineButton>
      </div>

      <FooterLinks lang={lang} items={L.loginFoot} />
    </div>
  );
}
