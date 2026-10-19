import { useEffect, useRef, useState } from 'react';
import { api } from '../apiClient';
import { ApiError, type QuestionImportReport, type Subject } from '../api';
import { type Lang } from '../i18n';
import { GREEN, RED } from '../theme';
import { cardStyle, ErrorNote, Icon, OutlineButton, PrimaryButton, Switch, txt, StickyHeader } from '../components/ui';

/**
 * Bulk upload into one topic, opened from the upload button on a topic row
 * (Questions -> subject -> unit -> topics). Every row lands in that topic; a
 * subject-wide upload (no topic) is also supported for files that span topics.
 *
 * Choosing a file runs a dry run straight away -- the server parses and checks
 * every row and writes nothing -- so the admin always sees what an import will
 * do before doing it. Nothing is written until they press Import, and then
 * only rows that passed (or every row, if all passed). The rules are the same
 * ones the command-line importer applies; both run server/src/importer.js.
 */

const ACCEPT = '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Problems listed on screen; a file with more says how many it left out. */
const SHOW_PROBLEMS = 40;

interface Picked {
  name: string;
  /** The file's bytes, base64. */
  data: string;
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    // A data: URL is "data:<type>;base64,<bytes>"; only the bytes are sent.
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });
}

export function QuestionUpload({
  subject,
  topic,
  lang,
  onClose,
  onImported
}: {
  subject: Pick<Subject, 'id' | 'en' | 'ta'>;
  /** When set, every row goes into this topic and topic_en may be left blank. */
  topic?: { id: number; en: string; ta: string };
  lang: Lang;
  onClose: () => void;
  /** Called after a successful import, so the panel can refresh its counts. */
  onImported: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [createTopics, setCreateTopics] = useState(false);
  const [report, setReport] = useState<QuestionImportReport | null>(null);
  const [done, setDone] = useState<QuestionImportReport | null>(null);
  const [busy, setBusy] = useState<'checking' | 'importing' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const subjectName = lang === 'ta' ? subject.ta : subject.en;
  const target = topic ? (lang === 'ta' ? topic.ta : topic.en) : subjectName;

  // Re-check whenever the file or the create-topics choice changes: the
  // preview has to describe exactly what Import would then do.
  useEffect(() => {
    if (!picked) return;
    let cancelled = false;
    setBusy('checking');
    setError(null);
    setReport(null);
    api.admin
      .importQuestions({ subjectId: subject.id, topicId: topic?.id, fileName: picked.name, data: picked.data, createTopics })
      .then((r) => !cancelled && setReport(r))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : String(e)))
      .finally(() => !cancelled && setBusy(null));
    return () => {
      cancelled = true;
    };
  }, [picked, createTopics, subject.id, topic?.id]);

  async function choose(file: File | undefined) {
    if (!file) return;
    setDone(null);
    try {
      setPicked({ name: file.name, data: await readAsBase64(file) });
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
  }

  // While an import is being written, nothing on this screen may change what
  // it is importing or leave before the result is shown: toggling "create
  // topics" re-ran the preview mid-commit and re-enabled every button.
  const importing = busy === 'importing';
  const importLock = useRef(false);

  async function runImport() {
    if (!picked || !report || busy || importLock.current) return;
    importLock.current = true;
    setBusy('importing');
    setError(null);
    try {
      const result = await api.admin.importQuestions({
        subjectId: subject.id,
        topicId: topic?.id,
        fileName: picked.name,
        data: picked.data,
        createTopics,
        commit: true,
        // Only needed when some rows have problems; with none it changes nothing.
        skipInvalid: report.problems.length > 0
      });
      if (result.committed) {
        setDone(result);
        setPicked(null);
        setReport(null);
        onImported();
      } else {
        // The bank changed between preview and import (or the server found
        // more); show the fresh report instead of claiming success.
        setReport(result);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      importLock.current = false;
      setBusy(null);
    }
  }

  const problemLines = report ? new Set(report.problems.map((p) => p.line)).size : 0;
  const hasNewTopicProblem = report?.problems.some((p) => /does not exist under/.test(p.msg)) ?? false;

  return (
    <div style={{ padding: '16px 16px 32px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <StickyHeader gutter={16} style={{ margin: '-16px -16px 0', padding: '4px 16px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          onClick={onClose}
          disabled={importing}
          aria-label="Back"
          style={{
            all: 'unset',
            cursor: importing ? 'default' : 'pointer',
            opacity: importing ? 0.4 : 1,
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
        <div style={{ minWidth: 0 }}>
          <div style={txt(lang, 16, 700, 'var(--tm-navy-ink)')}>Upload questions</div>
          <div style={txt(lang, 12, 400, 'var(--tm-muted2)')}>
            into {target}
            {topic ? ` · ${subjectName}` : ''}
          </div>
        </div>
      </div>
      </StickyHeader>

      {done && (
        <div style={{ ...cardStyle, borderColor: GREEN }}>
          <div style={txt(lang, 16, 700, GREEN)}>Imported</div>
          <div style={txt(lang, 13, 400, 'var(--tm-text)', { marginTop: 8, display: 'flex', flexDirection: 'column', gap: 3 })}>
            <span>{done.inserted ?? 0} question(s) added to {target}</span>
            {!!done.skippedExisting && <span>{done.skippedExisting} already in the bank, left alone</span>}
            {!!done.topicsCreated && <span>{done.topicsCreated} new topic(s) created</span>}
            {!!done.skippedInvalid && <span>{done.skippedInvalid} row(s) with problems left out</span>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0, marginTop: 6 }}>
            <PrimaryButton lang={lang} onClick={onClose}>
              Done
            </PrimaryButton>
            <OutlineButton lang={lang} onClick={() => fileInput.current?.click()}>
              Upload another file
            </OutlineButton>
          </div>
        </div>
      )}

      {!done && (
        <div style={cardStyle}>
          <div style={txt(lang, 14, 600, 'var(--tm-text)')}>Choose a CSV or Excel file</div>
          <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 4 })}>
            Same columns as the question template. Every row goes into {target}
            {topic ? ', so subject_id and topic_en can be left blank.' : '; the subject_id column can be left blank.'}
            {' '}Required: {topic ? '' : 'topic_en, '}question_en, question_ta, at least two option_N_en / option_N_ta pairs,
            correct_option (1–6).
          </div>
          <div style={{ marginTop: 6 }}>
            <PrimaryButton lang={lang} onClick={() => fileInput.current?.click()} disabled={busy !== null}>
              {picked ? 'Choose a different file' : 'Choose file'}
            </PrimaryButton>
          </div>
          {picked && (
            <div style={txt(lang, 12, 500, 'var(--tm-muted1)', { marginTop: 10, overflowWrap: 'anywhere' })}>
              {picked.name}
            </div>
          )}
          {!topic && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              marginTop: 12,
              paddingTop: 12,
              borderTop: '1px solid var(--tm-hairline)'
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={txt(lang, 14, 500, 'var(--tm-text)')}>Create missing topics</div>
              <div style={txt(lang, 12, 400, 'var(--tm-muted3)', { marginTop: 2 })}>
                New topic names need a topic_ta column
              </div>
            </div>
            <Switch
              checked={createTopics}
              onChange={(v) => !importing && setCreateTopics(v)}
              label="Create missing topics"
            />
          </div>
          )}
        </div>
      )}

      {/* Hidden: the buttons above open it, so it can be styled like the rest. */}
      <input
        ref={fileInput}
        type="file"
        accept={ACCEPT}
        style={{ display: 'none' }}
        onChange={(e) => {
          if (!importing) void choose(e.target.files?.[0]);
          // Cleared so choosing the same file again still fires onChange.
          e.target.value = '';
        }}
      />

      {error && <ErrorNote lang={lang}>{error}</ErrorNote>}

      {busy === 'checking' && (
        <div style={txt(lang, 13, 500, 'var(--tm-muted2)', { textAlign: 'center', padding: 8 })}>Checking the file…</div>
      )}

      {report && !done && (
        <div style={cardStyle}>
          <div style={txt(lang, 14, 600, 'var(--tm-text)')}>Preview — nothing saved yet</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            {[
              { n: report.rowsRead, label: 'rows read', ink: 'var(--tm-navy-ink)' },
              { n: report.ready, label: 'ready', ink: GREEN },
              { n: problemLines, label: 'with problems', ink: problemLines ? RED : 'var(--tm-muted2)' }
            ].map((s) => (
              <div
                key={s.label}
                style={{
                  flex: 1,
                  border: '1px solid var(--tm-card-border)',
                  borderRadius: 12,
                  padding: '10px 6px',
                  textAlign: 'center'
                }}
              >
                <div style={txt(lang, 20, 700, s.ink)}>{s.n}</div>
                <div style={txt(lang, 12, 500, 'var(--tm-muted2)')}>{s.label}</div>
              </div>
            ))}
          </div>

          {report.newTopics.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={txt(lang, 12, 600, 'var(--tm-text)')}>New topics to be created</div>
              {report.newTopics.map((t) => (
                <div key={t} style={txt(lang, 12, 400, 'var(--tm-muted1)', { marginTop: 2 })}>
                  + {t.split(' / ').slice(1).join(' / ')}
                </div>
              ))}
            </div>
          )}

          {report.problems.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={txt(lang, 12, 600, RED)}>Problems</div>
              {hasNewTopicProblem && !createTopics && (
                <div style={txt(lang, 12, 400, 'var(--tm-muted2)', { marginTop: 2 })}>
                  Some topics don't exist yet. Turn on “Create missing topics” to add them.
                </div>
              )}
              <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {report.problems.slice(0, SHOW_PROBLEMS).map((p, i) => (
                  <div key={i} style={txt(lang, 12, 400, 'var(--tm-text)', { overflowWrap: 'anywhere' })}>
                    <span style={{ fontWeight: 700, color: RED }}>Line {p.line}</span> · {p.msg}
                  </div>
                ))}
                {report.problems.length > SHOW_PROBLEMS && (
                  <div style={txt(lang, 12, 400, 'var(--tm-muted2)')}>
                    …and {report.problems.length - SHOW_PROBLEMS} more
                  </div>
                )}
              </div>
            </div>
          )}

          <div style={{ marginTop: 6 }}>
            <PrimaryButton lang={lang} onClick={() => void runImport()} disabled={busy !== null || report.ready === 0}>
              {busy === 'importing'
                ? 'Importing…'
                : report.ready === 0
                  ? 'Nothing to import'
                  : report.problems.length
                    ? `Import the ${report.ready} good row(s), skip ${problemLines}`
                    : `Import ${report.ready} question(s)`}
            </PrimaryButton>
          </div>
        </div>
      )}
    </div>
  );
}
