import { Fragment, useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { ORANGE, RED } from '../theme';
import { STRINGS, fontFor, lineHeightFor, type Lang } from '../i18n';

/** Shared atoms, styled to match the prototype's `a` object exactly. */

export function txt(
  lang: Lang,
  size: number,
  weight: number,
  color: string,
  extra: CSSProperties = {}
): CSSProperties {
  return {
    fontFamily: fontFor(lang),
    fontSize: size,
    fontWeight: weight,
    color,
    lineHeight: lineHeightFor(lang),
    ...extra
  };
}

export const cardStyle: CSSProperties = {
  background: 'var(--tm-card-bg)',
  border: '1px solid var(--tm-card-border)',
  borderRadius: 20,
  boxShadow: '0 4px 18px rgba(16,36,82,0.06)',
  padding: '22px 20px'
};

export function Label({
  lang,
  children,
  htmlFor
}: {
  lang: Lang;
  children: ReactNode;
  /** The control this names. Without it the label is only a heading. */
  htmlFor?: string;
}) {
  const Tag = htmlFor ? 'label' : 'div';
  return (
    <Tag
      htmlFor={htmlFor}
      style={{
        display: 'block',
        fontFamily: fontFor(lang),
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: 'var(--tm-navy-ink)'
      }}
    >
      {children}
    </Tag>
  );
}

const fieldBox: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  marginTop: 7,
  minHeight: 52,
  boxSizing: 'border-box',
  padding: '0 12px',
  background: 'var(--tm-field-bg)',
  border: '1.5px solid var(--tm-card-border)',
  borderRadius: 12
};

interface FieldProps {
  lang: Lang;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  iconPath: string;
  type?: string;
  inputMode?: 'text' | 'email' | 'tel' | 'numeric';
  autoComplete?: string;
  trailing?: ReactNode;
}

export function Field({
  lang,
  label,
  value,
  onChange,
  placeholder,
  iconPath,
  type = 'text',
  inputMode,
  autoComplete,
  trailing
}: FieldProps) {
  // The label names the input, so a screen reader announces "Email" rather
  // than an unnamed text box.
  const id = useId();
  return (
    <div>
      <Label lang={lang} htmlFor={id}>
        {label}
      </Label>
      <div style={fieldBox}>
        <Icon path={iconPath} size={18} stroke="var(--tm-muted3)" width={1.8} />
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          type={type}
          inputMode={inputMode}
          autoComplete={autoComplete}
          style={{
            all: 'unset',
            flex: 1,
            minWidth: 0,
            fontFamily: fontFor(lang),
            fontSize: 15,
            color: 'var(--tm-text)',
            minHeight: 48
          }}
        />
        {trailing}
      </div>
    </div>
  );
}

export function SelectField({
  lang,
  label,
  value,
  onChange,
  options,
  iconPath
}: {
  lang: Lang;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { id: string; label: string }[];
  iconPath: string;
}) {
  const id = useId();
  return (
    <div>
      <Label lang={lang} htmlFor={id}>
        {label}
      </Label>
      <div style={fieldBox}>
        <Icon path={iconPath} size={18} stroke="var(--tm-muted3)" width={1.8} />
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{
            all: 'unset',
            flex: 1,
            minWidth: 0,
            cursor: 'pointer',
            fontFamily: fontFor(lang),
            fontSize: 15,
            color: 'var(--tm-text)',
            minHeight: 48
          }}
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export function Icon({
  path,
  size = 18,
  stroke = 'currentColor',
  width = 2,
  children
}: {
  path?: string;
  size?: number;
  stroke?: string;
  width?: number;
  children?: ReactNode;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: 'none' }}
    >
      {path ? <path d={path} /> : children}
    </svg>
  );
}

export function PrimaryButton({
  lang,
  onClick,
  disabled,
  children,
  // A button inside a <form> defaults to type="submit". Left implicit, a
  // click ran BOTH onClick and the form's onSubmit — two POST /register
  // calls from one tap, the second coming back 409 "already registered".
  // Callers inside a form pass type="submit" and no onClick, so Enter still
  // works; everything else stays a plain button.
  type = 'button',
  flush = false
}: {
  lang: Lang;
  onClick?: () => void;
  disabled?: boolean;
  children: ReactNode;
  type?: 'button' | 'submit';
  /** No top margin: for a button that sits in a row rather than a form. */
  flush?: boolean;
}) {
  return (
    <button
      className="tm-cta"
      type={type}
      onClick={onClick}
      disabled={disabled}
      style={{
        all: 'unset',
        boxSizing: 'border-box',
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
        textAlign: 'center',
        padding: '0 12px',
        marginTop: flush ? 0 : 4,
        cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? 0.6 : 1
      }}
    >
      {children}
    </button>
  );
}

export function OutlineButton({
  lang,
  onClick,
  children,
  flush = false
}: {
  lang: Lang;
  onClick: () => void;
  children: ReactNode;
  /** No top margin: for a button that sits in a row rather than a form. */
  flush?: boolean;
}) {
  return (
    <button
      className="tm-ghost"
      type="button"
      onClick={onClick}
      style={{
        all: 'unset',
        boxSizing: 'border-box',
        width: '100%',
        minHeight: 48,
        borderRadius: 12,
        background: 'var(--tm-card-bg)',
        color: 'var(--tm-navy-ink)',
        border: '1.5px solid var(--tm-navy-ink)',
        fontFamily: fontFor(lang),
        fontSize: 15,
        fontWeight: 600,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: flush ? 0 : 10,
        cursor: 'pointer'
      }}
    >
      {children}
    </button>
  );
}

export function LinkButton({
  lang,
  onClick,
  children
}: {
  lang: Lang;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        all: 'unset',
        cursor: 'pointer',
        fontFamily: fontFor(lang),
        fontSize: 13,
        fontWeight: 700,
        color: 'var(--tm-orange-ink)',
        // 44px is the smallest reliable touch target; the text keeps its size
        // and is centred in the taller box rather than growing with it.
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 44,
        // A short label ("Login") would otherwise make a target narrower than a thumb.
        minWidth: 44
      }}
    >
      {children}
    </button>
  );
}

export function ErrorNote({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <div
      role="alert"
      style={txt(lang, 13, 500, RED, {
        background: 'var(--tm-error-bg)',
        borderRadius: 12,
        padding: '9px 11px'
      })}
    >
      {children}
    </div>
  );
}

export function LangToggle({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  const pill = (active: boolean): CSSProperties => ({
    all: 'unset',
    cursor: 'pointer',
    boxSizing: 'border-box',
    minHeight: 44,
    padding: '0 14px',
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    background: active ? ORANGE : 'transparent',
    color: active ? 'var(--tm-on-orange)' : 'var(--tm-muted2)'
  });
  return (
    <div
      role="group"
      aria-label={STRINGS[lang].languageLabel}
      style={{ display: 'flex', background: 'var(--tm-chip-bg)', borderRadius: 999, padding: 1 }}
    >
      <button type="button" onClick={() => setLang('en')} aria-pressed={lang === 'en'} lang="en" style={pill(lang === 'en')}>
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('ta')}
        aria-pressed={lang === 'ta'}
        lang="ta"
        style={{ ...pill(lang === 'ta'), fontFamily: fontFor('ta') }}
      >
        தமிழ்
      </button>
    </div>
  );
}

export function ThemeToggle({
  dark,
  setDark,
  lang = 'en'
}: {
  dark: boolean;
  setDark: (d: boolean) => void;
  lang?: Lang;
}) {
  // Sun when the app is dark (tap to lighten), moon when it is light.
  const path = dark
    ? 'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6l1.4 1.4m10 10 1.4 1.4m0-12.8-1.4 1.4m-10 10-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z'
    : 'M20 14.5A8 8 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z';
  return (
    <button
      type="button"
      onClick={() => setDark(!dark)}
      aria-label={STRINGS[lang].toggleTheme}
      style={{
        all: 'unset',
        cursor: 'pointer',
        width: 44,
        height: 44,
        borderRadius: 999,
        background: 'var(--tm-chip-bg)',
        color: 'var(--tm-muted2)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <Icon path={path} size={16} />
    </button>
  );
}

export function FooterLinks({ lang, items }: { lang: Lang; items: readonly string[] }) {
  // One centred, balanced run of text rather than flex items: the longer Tamil
  // labels wrapped as two-plus-one, leaving a lone item on the second line.
  return (
    <p
      style={{
        margin: 0,
        marginTop: 'auto',
        paddingTop: 8,
        textAlign: 'center',
        textWrap: 'balance',
        lineHeight: 1.9,
        fontFamily: fontFor(lang),
        fontSize: 12,
        fontWeight: 500,
        color: 'var(--tm-muted2)'
      }}
    >
      {items.map((label, i) => (
        <Fragment key={label}>
          <span style={{ whiteSpace: 'nowrap' }}>
            {label}
            {i < items.length - 1 && <span aria-hidden="true">{'  ·'}</span>}
          </span>
          {/* The break point sits outside the no-wrap span: inside it, the
              trailing space stopped the row from ever wrapping, and the
              longer footers ran off a 375px screen. */}
          {i < items.length - 1 && ' '}
        </Fragment>
      ))}
    </p>
  );
}

/** Initials in a navy disc — the profile entry point and the profile header. */
export function Avatar({
  name,
  size = 34,
  onClick,
  title
}: {
  name: string;
  size?: number;
  onClick?: () => void;
  title?: string;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const style: CSSProperties = {
    all: 'unset',
    boxSizing: 'border-box',
    flex: 'none',
    width: size,
    height: size,
    borderRadius: 999,
    background: 'var(--tm-navy-ink)',
    color: 'var(--tm-on-navy)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: fontFor('en'),
    fontSize: size * 0.4,
    fontWeight: 700,
    letterSpacing: '0.02em',
    cursor: onClick ? 'pointer' : 'default'
  };

  // The circle stays at `size` so nothing shifts on screen; the button around
  // it is what grows to a 44px target, with negative margin to cancel the
  // extra room so surrounding layout is unchanged.
  const hit = Math.max(size, 44);
  const pad = (hit - size) / 2;
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-label={title}
      title={title}
      style={{
        all: 'unset',
        boxSizing: 'border-box',
        flex: 'none',
        width: hit,
        height: hit,
        margin: -pad,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer'
      }}
    >
      <span style={style}>{initials}</span>
    </button>
  ) : (
    <div style={style}>{initials}</div>
  );
}

/** A label and a value on one line, hairline-separated in a list. */
export function DetailRow({
  lang,
  label,
  value,
  last
}: {
  lang: Lang;
  label: string;
  value: ReactNode;
  last?: boolean;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: 14,
        padding: '11px 0',
        borderBottom: last ? 'none' : '1px solid var(--tm-hairline)'
      }}
    >
      <div style={txt(lang, 13, 500, 'var(--tm-muted2)', { flex: 'none' })}>{label}</div>
      <div
        style={txt(lang, 14, 600, 'var(--tm-text)', {
          textAlign: 'right',
          minWidth: 0,
          overflowWrap: 'anywhere'
        })}
      >
        {value}
      </div>
    </div>
  );
}

/** iOS-style switch, sized for a thumb. */
export function Switch({
  checked,
  onChange,
  label
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      style={{
        all: 'unset',
        cursor: 'pointer',
        flex: 'none',
        boxSizing: 'border-box',
        height: 44,
        display: 'flex',
        alignItems: 'center'
      }}
    >
      <span
        style={{
          boxSizing: 'border-box',
          width: 44,
          height: 26,
          borderRadius: 999,
          background: checked ? ORANGE : 'var(--tm-track-bg)',
          border: `1.5px solid ${checked ? ORANGE : 'var(--tm-card-border)'}`,
          position: 'relative',
          transition: 'background 160ms ease, border-color 160ms ease'
        }}
      >
      <span
        style={{
          position: 'absolute',
          top: 2,
          left: checked ? 20 : 2,
          width: 19,
          height: 19,
          borderRadius: 999,
          background: '#fff',
          boxShadow: '0 1px 3px rgba(16,36,82,0.3)',
          transition: 'left 160ms cubic-bezier(.3,.8,.3,1)'
        }}
      />
      </span>
    </button>
  );
}

export function SettingRow({
  lang,
  label,
  hint,
  control,
  last
}: {
  lang: Lang;
  label: string;
  hint?: string;
  control: ReactNode;
  last?: boolean;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 14,
        padding: '11px 0',
        borderBottom: last ? 'none' : '1px solid var(--tm-hairline)'
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={txt(lang, 14, 500, 'var(--tm-text)')}>{label}</div>
        {hint && <div style={txt(lang, 12, 400, 'var(--tm-muted3)', { marginTop: 2 })}>{hint}</div>}
      </div>
      <div style={{ flex: 'none' }}>{control}</div>
    </div>
  );
}

export const ICONS = {
  user: 'M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5 20c0-3.6 3.1-5.5 7-5.5s7 1.9 7 5.5',
  email: 'M3 6h18v12H3zM3 7l9 6 9-6',
  mobile:
    'M7 3h4l2 5-3 2a10 10 0 0 0 5 5l2-3 5 2v4a1.8 1.8 0 0 1-2 1.8C10 19 5 14 4.2 5A1.8 1.8 0 0 1 6 3Z',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11Z',
  eye: 'M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12S18 17.5 12 17.5 2.5 12 2.5 12Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  exam: 'M12 3 3 7.5 12 12l9-4.5L12 3ZM3 7.5V16l9 4.5 9-4.5V7.5',
  back: 'M19 12H5m7 7-7-7 7-7'
} as const;

/** Centred spinner with a word under it, for any screen still fetching. */
export function Loading({ lang, label }: { lang: Lang; label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '48px 0' }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 28,
          height: 28,
          borderRadius: 999,
          border: '3px solid var(--tm-track-bg)',
          borderTopColor: 'var(--tm-navy-ink)',
          animation: 'tm-spin 0.8s linear infinite'
        }}
        className="tm-spinner"
      />
      <span style={txt(lang, 13, 500, 'var(--tm-muted1)')}>{label}</span>
    </div>
  );
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A sheet that rises from the bottom over a dimmed page: confirmations and the
 * quiz start card. Tapping the dimmed area closes it, and so does Escape.
 *
 * It behaves as the modal it says it is: focus moves into it on open, Tab
 * cycles inside it rather than wandering to the dimmed page behind, and focus
 * goes back to the button that opened it on close.
 */
export function Sheet({
  onClose,
  label,
  children
}: {
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  // The latest onClose without re-running the effect: callers pass a new
  // arrow each render, and re-running would pull focus back to the panel.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panel.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close.current();
        return;
      }
      if (e.key !== 'Tab' || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panel.current.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      // Back to where the learner was, if that control is still on screen.
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  return (
    <div
      className="tm-sheet-overlay"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(0,0,0,0.4)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        padding: 16
      }}
    >
      <div
        ref={panel}
        tabIndex={-1}
        className="tm-sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        style={{ ...cardStyle, width: '100%', maxWidth: 448, boxSizing: 'border-box', padding: 20, outline: 'none' }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * The Cancel / confirm pair at the foot of a sheet. The two buttons carry
 * different top margins for stacked forms (4 and 10), which put the confirm
 * button 6px higher than Cancel when they sat side by side; here both sit on
 * one line at the same height.
 */
export function SheetActions({
  lang,
  cancelLabel,
  onCancel,
  confirmLabel,
  onConfirm,
  disabled,
  confirmGrow = 1
}: {
  lang: Lang;
  cancelLabel: string;
  onCancel: () => void;
  confirmLabel: ReactNode;
  onConfirm: () => void;
  disabled?: boolean;
  /** How much wider the confirm button is than Cancel. */
  confirmGrow?: number;
}) {
  return (
    <div className="tm-sheet-actions" style={{ display: 'flex', alignItems: 'stretch', gap: 10, marginTop: 18 }}>
      <div style={{ flex: 1, display: 'flex' }}>
        <OutlineButton lang={lang} onClick={onCancel} flush>
          {cancelLabel}
        </OutlineButton>
      </div>
      <div style={{ flex: confirmGrow, display: 'flex' }}>
        <PrimaryButton lang={lang} onClick={onConfirm} disabled={disabled} flush>
          {confirmLabel}
        </PrimaryButton>
      </div>
    </div>
  );
}

export type LearnerTab = 'home' | 'profile';

/** The learner's bottom bar: Home and Profile, the two places to come back to. */
export function LearnerTabs({
  lang,
  active,
  go
}: {
  lang: Lang;
  active: LearnerTab;
  go: (tab: LearnerTab) => void;
}) {
  const L = STRINGS[lang];
  const tabs: { id: LearnerTab; label: string; path: string }[] = [
    { id: 'home', label: L.tabHome, path: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z' },
    { id: 'profile', label: L.tabProfile, path: ICONS.user }
  ];
  return (
    <nav
      style={{
        position: 'sticky',
        bottom: 0,
        zIndex: 10,
        display: 'flex',
        background: 'var(--tm-card-bg)',
        borderTop: '1px solid var(--tm-card-border)',
        padding: '7px 10px calc(6px + env(safe-area-inset-bottom))'
      }}
    >
      {tabs.map((t) => {
        const on = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => go(t.id)}
            aria-current={on ? 'page' : undefined}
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
              color: on ? 'var(--tm-navy-ink)' : 'var(--tm-muted2)'
            }}
          >
            <Icon path={t.path} size={20} stroke="currentColor" width={1.9} />
            <span style={{ fontFamily: fontFor(lang), fontSize: 12, fontWeight: on ? 700 : 500, lineHeight: 1.3 }}>
              {t.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

/**
 * A top bar that stays put while the page scrolls under it.
 *
 * The screens pad themselves ("gutter" px each side), so the bar pulls itself
 * out to the screen edges with a negative margin and paints the page colour
 * across the full width; otherwise scrolled content would show in the gutters
 * beside it.
 *
 * It sticks just below the status bar, not at `top: 0`. On current Android
 * the web view is drawn edge to edge, underneath the status bar, so a bar
 * stuck at 0 slid behind the clock and battery as soon as the page scrolled:
 * 40px of a 46px header were hidden. `env(safe-area-inset-top)` is the status
 * bar's height there, and 0 in a desktop browser. The strip above the bar is
 * painted by `body::before` in index.css so scrolled content does not show
 * through it.
 */
export function StickyHeader({
  children,
  gutter = 20,
  style
}: {
  children: ReactNode;
  /** The horizontal padding of the screen this sits in, in px. */
  gutter?: number;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        position: 'sticky',
        top: 'env(safe-area-inset-top, 0px)',
        zIndex: 20,
        background: 'var(--tm-page-bg)',
        margin: `0 -${gutter}px`,
        padding: `0 ${gutter}px`,
        ...style
      }}
    >
      {children}
    </div>
  );
}
