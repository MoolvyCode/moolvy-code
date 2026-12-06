import { useEffect, useRef, useState } from 'react';
import { useT } from '../lib/i18n';

const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

/** Shown while we wait for the first token: spinner + live timer so it never looks frozen. */
export function Thinking() {
  const t = useT();
  const [tick, setTick] = useState(0);
  const start = useRef(performance.now());
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 90);
    return () => clearInterval(t);
  }, []);
  const secs = (performance.now() - start.current) / 1000;
  return (
    <div className="think">
      <span className="spin">{FRAMES[tick % FRAMES.length]}</span> {t('thinking')} {secs.toFixed(1)}s
    </div>
  );
}

/** Streams the model's reasoning (for thinking models) in a small live window, then collapses. */
export function Reasoning({ text, live }: { text: string; live: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (live && box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [text, live]);

  if (live) {
    return (
      <div className="reason live">
        <div className="reason-head"><Thinking /></div>
        <div className="reason-body" ref={box}>{text}</div>
      </div>
    );
  }
  return (
    <div className="reason">
      <button className="reason-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className={`chev ${open ? 'open' : ''}`} aria-hidden>›</span> {t('thought')}
      </button>
      {open && <div className="reason-body full">{text}</div>}
    </div>
  );
}
