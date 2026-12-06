import { useMemo, useState, type ReactNode } from 'react';
import { highlight } from '../lib/highlight';
import { useT } from '../lib/i18n';

export interface Row {
  kind: 'add' | 'del' | 'ctx' | 'hunk';
  sign: string;
  text: string;
  num?: number;
}

export function Win({ title, meta, right, children }: { title: ReactNode; meta?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="win">
      <div className="win-head">
        <span className="win-title">{title}</span>
        {meta && <span className="win-meta">{meta}</span>}
        <span className="grow" />
        {right}
      </div>
      <div className="win-body">{children}</div>
    </div>
  );
}

export function Rows({ rows }: { rows: Row[] }) {
  return (
    <div className="rows">
      {rows.map((r, i) => (
        <div key={i} className={`row-l r-${r.kind}`}>
          <span className="gut">{r.num ?? ''}</span>
          <span className="sign">{r.sign}</span>
          <span className="txt">{r.text || ' '}</span>
        </div>
      ))}
    </div>
  );
}

function diffRows(code: string): Row[] {
  let n = 0;
  return code.split('\n').map((l) => {
    n++;
    if (l.startsWith('@@')) return { kind: 'hunk', sign: ' ', text: l } as Row;
    if (l.startsWith('+') && !l.startsWith('+++')) return { kind: 'add', sign: '+', text: l.slice(1), num: n } as Row;
    if (l.startsWith('-') && !l.startsWith('---')) return { kind: 'del', sign: '-', text: l.slice(1), num: n } as Row;
    return { kind: 'ctx', sign: ' ', text: l.startsWith(' ') ? l.slice(1) : l, num: n } as Row;
  });
}

export function CodeWindow({ lang, file, code }: { lang: string; file?: string; code: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const isDiff = lang === 'diff' || lang === 'patch';
  const lines = useMemo(() => (isDiff ? null : highlight(code, lang)), [code, lang, isDiff]);
  const rows = useMemo(() => (isDiff ? diffRows(code) : null), [code, isDiff]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* ignore */
    }
  };

  const added = rows?.filter((r) => r.kind === 'add').length ?? 0;
  const removed = rows?.filter((r) => r.kind === 'del').length ?? 0;
  const count = code.split('\n').length;

  return (
    <Win
      title={file ?? (lang || 'text')}
      meta={
        isDiff ? (
          <>
            <span className="diff-add">+{added}</span> <span className="diff-del">-{removed}</span>
          </>
        ) : (
          <>
            {file && lang ? `${lang} · ` : ''}
            {count === 1 ? t('line1') : t('lines', { n: count })}
          </>
        )
      }
      right={
        <button className="ghost small" onClick={copy}>
          {copied ? t('copied') : t('copy')}
        </button>
      }
    >
      {rows ? (
        <Rows rows={rows} />
      ) : (
        <div className="rows">
          {lines!.map((tokens, i) => (
            <div key={i} className="row-l">
              <span className="gut">{i + 1}</span>
              <span className="txt">
                {tokens.length === 0
                  ? ' '
                  : tokens.map((tk, j) => (tk.c ? <span key={j} className={`tk-${tk.c}`}>{tk.t}</span> : <span key={j}>{tk.t}</span>))}
              </span>
            </div>
          ))}
        </div>
      )}
    </Win>
  );
}
