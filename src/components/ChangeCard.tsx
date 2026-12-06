import { useEffect, useMemo, useRef, useState } from 'react';
import type { FileChange } from '../types';
import { Rows, Win, type Row } from './CodeWindow';
import { useT } from '../lib/i18n';

/** "Edited charges.ts +9 -3 ›" — expandable diff card. */
export default function ChangeCard({ change, defaultOpen = false }: { change: FileChange; defaultOpen?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(defaultOpen);
  const box = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  // when the user expands a card, bring it into view
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (open) box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [open]);

  const rows = useMemo<Row[]>(
    () =>
      change.lines.map((l) => {
        if (l.kind === 'hunk') return { kind: 'hunk', sign: ' ', text: t('unchanged', { n: l.text.replace(/\D/g, '') }) };
        if (l.kind === 'add') return { kind: 'add', sign: '+', text: l.text, num: l.newNo };
        if (l.kind === 'del') return { kind: 'del', sign: '-', text: l.text, num: l.oldNo };
        return { kind: 'ctx', sign: ' ', text: l.text, num: l.newNo };
      }),
    [change, t]
  );

  return (
    <div className="change" ref={box}>
      <button className="change-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="change-verb">{t('edited')}</span>
        <span className="change-file">{change.file}</span>
        <span className="diff-add">+{change.added}</span>
        <span className="diff-del">-{change.removed}</span>
        <span className={`chev ${open ? 'open' : ''}`} aria-hidden>›</span>
      </button>
      {open && (
        <Win title={change.file} meta={<><span className="diff-add">+{change.added}</span> <span className="diff-del">-{change.removed}</span></>}>
          <Rows rows={rows} />
        </Win>
      )}
    </div>
  );
}
