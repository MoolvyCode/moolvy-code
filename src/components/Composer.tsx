import { useEffect, useRef, useState } from 'react';
import type { Attachment } from '../types';
import { fmtSize } from '../lib/attachments';
import { useT } from '../lib/i18n';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  busy: boolean;
  model: string;
  models: string[];
  online: boolean;
  backend: string;
  attachments: Attachment[];
  loading: boolean;
  onFiles: (files: File[]) => void;
  onRemoveAttachment: (id: string) => void;
  onPickModel: (m: string) => void;
  onOpenSettings: () => void;
}

export default function Composer(p: Props) {
  const t = useT();
  const ta = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const [pick, setPick] = useState(false);

  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 220) + 'px';
  }, [p.value]);

  useEffect(() => {
    if (!p.busy) ta.current?.focus();
  }, [p.busy]);

  useEffect(() => {
    if (!pick) return;
    const close = (e: MouseEvent) => {
      if (!picker.current?.contains(e.target as Node)) setPick(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setPick(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [pick]);

  const empty = p.value.length === 0;
  const canSend = p.value.trim().length > 0 || p.attachments.length > 0;

  return (
    <div className="composer" onClick={() => ta.current?.focus()}>
      {p.attachments.length > 0 && (
        <div className="chips" onClick={(e) => e.stopPropagation()}>
          {p.attachments.map((a) => (
            <div key={a.id} className="chip" title={a.name}>
              {a.kind === 'image' ? <img src={a.dataUrl} alt="" /> : <span className="chip-ico" aria-hidden>▤</span>}
              <span className="chip-name">{a.name}</span>
              <span className="chip-size">{fmtSize(a.size)}</span>
              <button className="chip-x" onClick={() => p.onRemoveAttachment(a.id)} aria-label={`${t('remove')} ${a.name}`}>×</button>
            </div>
          ))}
        </div>
      )}

      <div className="field-wrap">
        {empty && (
          <div className="ph" aria-hidden>
            <span className={`block ${focused ? 'on' : ''}`} />
            <span className="ph-text">{t('placeholder')}</span>
          </div>
        )}
        <textarea
          ref={ta}
          rows={1}
          value={p.value}
          autoFocus
          spellCheck={false}
          aria-label={t('placeholder')}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => p.onChange(e.target.value)}
          onPaste={(e) => {
            const files = Array.from(e.clipboardData.files);
            if (files.length) {
              e.preventDefault();
              p.onFiles(files);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              p.onSend();
            }
          }}
        />
      </div>

      <div className="comp-foot" onClick={(e) => e.stopPropagation()}>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            p.onFiles(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
        <button className="clipbtn" onClick={() => fileInput.current?.click()} title={t('attach')} aria-label={t('attach')}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" />
          </svg>
        </button>
        <span className="mode">{t('mode_chat')}</span>
        <span className="sep">·</span>
        <div className="picker-wrap" ref={picker}>
          <button className="modelbtn" onClick={() => setPick(!pick)} aria-haspopup="listbox" aria-expanded={pick}>
            {p.model || (p.online ? t('no_models') : t('offline'))}
          </button>
          {pick && (
            <div className="picker" role="listbox">
              {p.models.length === 0 && <div className="picker-empty">{t('picker_empty', { backend: p.backend })}</div>}
              {p.models.map((m) => (
                <button
                  key={m}
                  role="option"
                  aria-selected={m === p.model}
                  className={`picker-item ${m === p.model ? 'sel' : ''}`}
                  onClick={() => {
                    p.onPickModel(m);
                    setPick(false);
                    ta.current?.focus();
                  }}
                >
                  <span className="picker-mark">{m === p.model ? '●' : ''}</span>
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>
        <button className="backendbtn" onClick={p.onOpenSettings} title={t('backend_tip')}>{p.backend}</button>

        <span className="grow" />
        {p.busy ? (
          <button className="hint stop" onClick={p.onStop}>esc <span>{t('stop')}</span></button>
        ) : (
          <button className="hint" onClick={p.onSend} disabled={!canSend || p.loading}>enter <span>{p.loading ? '…' : t('send')}</span></button>
        )}
      </div>
    </div>
  );
}
