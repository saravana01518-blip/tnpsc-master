import type { QuizType } from '../api';
import { STRINGS, type Lang } from '../i18n';
import { OutlineButton, PrimaryButton, Sheet, txt } from '../components/ui';

/**
 * The card between tapping a topic (or a home-page mode) and the first
 * question: what kind of paper this is, what that means, and how long it is.
 * A tap used to drop the learner straight into question 1.
 */
export function StartSheet({
  lang,
  title,
  quizType,
  questionCount,
  onStart,
  onCancel
}: {
  lang: Lang;
  /** Topic, subject or mode name. */
  title: string;
  quizType: QuizType;
  /** The most questions the paper will hold; the bank may have fewer. */
  questionCount: number;
  onStart: () => void;
  onCancel: () => void;
}) {
  const L = STRINGS[lang];
  const mode: Partial<Record<QuizType, [string, string]>> = {
    PRACTICE: [L.practiceWord, L.modePractice],
    MOCK_TEST: [L.mockWord, L.modeMock],
    PYQ: [L.pyqWord, L.modePyq],
    DAILY_CHALLENGE: [L.dailyWord, L.modeDaily],
    REVISION: [L.revisionWord, L.modeRevision]
  };
  const [modeName, modeText] = mode[quizType] ?? [L.practiceWord, L.modePractice];

  return (
    <Sheet onClose={onCancel} label={L.startTitle}>
      <div style={txt(lang, 12, 700, 'var(--tm-muted1)', { letterSpacing: '0.1em', textTransform: 'uppercase' })}>
        {L.startTitle}
      </div>
      <div style={txt(lang, 20, 700, 'var(--tm-navy-ink)', { marginTop: 4, lineHeight: 1.3 })}>{title}</div>

      <div
        style={{
          marginTop: 14,
          borderRadius: 12,
          background: 'var(--tm-chip-bg)',
          padding: '4px 14px'
        }}
      >
        {[
          [L.modeLabel, modeName],
          [L.countLabel, L.upTo.replace('{n}', String(questionCount))]
        ].map(([k, v], i) => (
          <div
            key={k}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
              padding: '10px 0',
              borderTop: i ? '1px solid var(--tm-card-border)' : 'none'
            }}
          >
            <span style={txt(lang, 13, 500, 'var(--tm-muted1)')}>{k}</span>
            <span style={txt(lang, 13, 700, 'var(--tm-text)', { textAlign: 'right' })}>{v}</span>
          </div>
        ))}
      </div>

      <div style={txt(lang, 13, 400, 'var(--tm-muted1)', { marginTop: 12, lineHeight: 1.5 })}>{modeText}</div>

      <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
        <div style={{ flex: 1 }}>
          <OutlineButton lang={lang} onClick={onCancel}>
            {L.cancel}
          </OutlineButton>
        </div>
        <div style={{ flex: 1.4 }}>
          <PrimaryButton lang={lang} onClick={onStart}>
            {L.startNow}
          </PrimaryButton>
        </div>
      </div>
    </Sheet>
  );
}
