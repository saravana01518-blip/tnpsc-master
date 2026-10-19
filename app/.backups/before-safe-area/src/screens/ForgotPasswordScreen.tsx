import { useRef, useState } from 'react';
import { api } from '../apiClient';
import { ApiError } from '../api';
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
  StickyHeader,
  txt
} from '../components/ui';

/**
 * Password reset, in three steps.
 *
 * The code step is separate from the new-password step on purpose: it means the
 * new password is never typed until the code has been proved good, so it is not
 * sitting in a request that gets rejected and retried.
 *
 * The server half of this does not exist yet — see the note on
 * ForgotPasswordRequest in api/types.ts. Every call here answers 404 until
 * /api/auth/forgot-password is written, which `describe()` below turns into the
 * one message an aspirant can act on ("not switched on yet, contact support")
 * rather than a bare "Request failed (404)".
 */

type Step = 'request' | 'code' | 'reset' | 'done';

interface Props {
  lang: Lang;
  setLang: (l: Lang) => void;
  dark: boolean;
  setDark: (d: boolean) => void;
  goLogin: () => void;
}

export function ForgotPasswordScreen({ lang, setLang, dark, setDark, goLogin }: Props) {
  const L = STRINGS[lang];
  const [step, setStep] = useState<Step>('request');
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pwShown, setPwShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A ref, not the state: two taps in the same frame both read busy === false,
  // because the re-render that sets it has not happened yet.
  const inFlight = useRef(false);

  /**
   * A 404 here means the route is absent, not that the aspirant mistyped
   * anything, so it must not read as their mistake.
   */
  function describe(err: unknown): string {
    if (err instanceof ApiError && err.status === 404) return L.fpUnavailable;
    return err instanceof ApiError ? err.message : String(err);
  }

  /** Guards re-entry the same way LoginScreen does: a ref, because the busy state lands too late to stop a double-fire. */
  async function run(fn: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(describe(err));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const sendCode = () =>
    run(async () => {
      if (!identifier.trim()) {
        setError(L.fillEveryField);
        return;
      }
      await api.requestPasswordReset({ identifier: identifier.trim() });
      setCode('');
      setStep('code');
    });

  const verify = () =>
    run(async () => {
      // Six digits is the shape the screen promises; anything else is caught
      // here rather than spending a round trip to be told the same thing.
      if (!/^\d{6}$/.test(code.trim())) {
        setError(L.fpCodeInvalid);
        return;
      }
      const { resetToken: token } = await api.verifyResetCode({
        identifier: identifier.trim(),
        code: code.trim()
      });
      setResetToken(token);
      setStep('reset');
    });

  const save = () =>
    run(async () => {
      if (!password || !confirm) {
        setError(L.fillEveryField);
        return;
      }
      // Same floor the register screen enforces, checked before the request so
      // the two screens cannot disagree about what a valid password is.
      if (password.length < 8) {
        setError(L.pwTooShort);
        return;
      }
      if (password !== confirm) {
        setError(L.fpMismatch);
        return;
      }
      await api.resetPassword({ resetToken, password });
      setStep('done');
    });

  const titles: Record<Step, { title: string; sub: string }> = {
    request: { title: L.fpTitle, sub: L.fpSub },
    code: { title: L.fpCodeTitle, sub: L.fpCodeSub },
    reset: { title: L.fpNewTitle, sub: L.fpNewSub },
    done: { title: L.fpDoneTitle, sub: L.fpDoneSub }
  };

  const eyeToggle = (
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
  );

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
      </StickyHeader>

      <div style={cardStyle}>
        <div style={txt(lang, lang === 'ta' ? 22 : 24, 700, 'var(--tm-navy-ink)', { textAlign: 'center' })}>
          {titles[step].title}
        </div>
        <div style={txt(lang, 13, 400, 'var(--tm-muted1)', { textAlign: 'center', marginTop: 6 })}>
          {titles[step].sub}
        </div>

        {step === 'done' ? (
          <div style={{ marginTop: 22 }}>
            <PrimaryButton lang={lang} onClick={goLogin}>
              {L.fpBackToLogin}
            </PrimaryButton>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (step === 'request') void sendCode();
              else if (step === 'code') void verify();
              else void save();
            }}
            style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            {step === 'request' && (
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
            )}

            {step === 'code' && (
              <Field
                lang={lang}
                label={L.fpCodeLabel}
                value={code}
                onChange={(v) => {
                  // Digits only: a pasted code often arrives with spaces or a
                  // dash, and rejecting that would be the screen being fussy
                  // about something it can simply fix.
                  setCode(v.replace(/\D/g, '').slice(0, 6));
                  setError(null);
                }}
                placeholder={L.fpCodePlaceholder}
                iconPath={ICONS.lock}
                autoComplete="one-time-code"
              />
            )}

            {step === 'reset' && (
              <>
                <Field
                  lang={lang}
                  label={L.fpNewLabel}
                  value={password}
                  onChange={(v) => {
                    setPassword(v);
                    setError(null);
                  }}
                  placeholder={L.pwPlaceholder}
                  iconPath={ICONS.lock}
                  type={pwShown ? 'text' : 'password'}
                  autoComplete="new-password"
                  trailing={eyeToggle}
                />
                <Field
                  lang={lang}
                  label={L.fpConfirmLabel}
                  value={confirm}
                  onChange={(v) => {
                    setConfirm(v);
                    setError(null);
                  }}
                  placeholder="••••••••"
                  iconPath={ICONS.lock}
                  type={pwShown ? 'text' : 'password'}
                  autoComplete="new-password"
                />
              </>
            )}

            {error && <ErrorNote lang={lang}>{error}</ErrorNote>}

            <PrimaryButton lang={lang} type="submit" disabled={busy}>
              {busy
                ? L.working
                : step === 'request'
                  ? L.fpSendBtn
                  : step === 'code'
                    ? L.fpVerifyBtn
                    : L.fpSaveBtn}
            </PrimaryButton>
          </form>
        )}

        {step === 'code' && (
          <div style={{ textAlign: 'center', marginTop: 4 }}>
            <LinkButton lang={lang} onClick={() => void sendCode()}>
              {L.fpResend}
            </LinkButton>
          </div>
        )}

        {step !== 'done' && (
          <>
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
              {L.fpBackToLogin}
            </OutlineButton>
          </>
        )}
      </div>

      <FooterLinks lang={lang} items={L.loginFoot} />
    </div>
  );
}
