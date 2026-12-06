import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Attachment, ChatMessage, Settings, UiMessage } from './types';
import { loadSettings, saveSettings } from './lib/settings';
import { PRESETS } from './lib/backends';
import { estimateTokens } from './lib/tokens';
import { I18nProvider, makeT } from './lib/i18n';
import { MAX_BYTES, MAX_FILES, buildContent, estimateContent, fmtSize, readAttachment } from './lib/attachments';
import { allBlocks, blockKey, blockLabel, computeChanges } from './lib/changes';
import { diffText } from './lib/diff';
import Markdown from './components/Markdown';
import ChangeCard from './components/ChangeCard';
import Composer from './components/Composer';
import StatusBar from './components/StatusBar';
import SettingsPanel from './components/SettingsPanel';
import WindowControls from './components/WindowControls';
import { Reasoning, Thinking } from './components/Thinking';

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

// Model-facing hint, only added when text files are attached: lets us show real "Edited file +N -M" cards.
const FILE_HINT =
  'The user may attach files, shown inside <attached_file name="..."> tags. When you return a modified version of an attached file, output the complete file in a single fenced code block whose info string is language:filename, for example ```python:main.py';

type Conn = { state: 'connecting' } | { state: 'ok'; count: number } | { state: 'offline'; error: string };

/** Everything about the response that is currently streaming. Lives in a ref, not state. */
interface Stream {
  id: string;
  text: string; // everything received
  shown: number; // how much of it is revealed on screen
  reasoning: string;
  lastShown: number;
  lastReasoning: number;
  firstAt: number | null;
  lastAt: number | null;
  usage: { prompt: number; completion: number } | null;
  finished: boolean;
  error: string | null;
  promptEstimate: number;
  raf: number;
}

const emptyStream = (): Stream => ({
  id: '', text: '', shown: 0, reasoning: '', lastShown: -1, lastReasoning: -1,
  firstAt: null, lastAt: null, usage: null, finished: false, error: null, promptEstimate: 0, raf: 0,
});

const IconGear = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
);
const IconSun = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
const IconMoon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);

function AttachmentList({ items }: { items: Attachment[] }) {
  return (
    <div className="att-row">
      {items.map((a) =>
        a.kind === 'image' ? (
          <img key={a.id} className="att-img" src={a.dataUrl} alt={a.name} title={`${a.name} · ${a.width}×${a.height}`} />
        ) : (
          <span key={a.id} className="chip static" title={a.name}>
            <span className="chip-ico" aria-hidden>▤</span>
            <span className="chip-name">{a.name}</span>
            <span className="chip-size">{fmtSize(a.size)}</span>
          </span>
        )
      )}
    </div>
  );
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [models, setModels] = useState<string[]>([]);
  const [conn, setConn] = useState<Conn>({ state: 'connecting' });
  const [detectedCtx, setDetectedCtx] = useState<number | null>(null);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState<Attachment[]>([]);
  const [toast, setToast] = useState('');
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(0); // attachments still being read
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const isMac = window.api.platform === 'darwin';

  const [ctxUsed, setCtxUsed] = useState(0);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [tokPerSec, setTokPerSec] = useState<number | null>(null);
  const [estimated, setEstimated] = useState(false);

  const streamRef = useRef<Stream>(emptyStream());
  const pendingRef = useRef<Attachment[]>([]);
  const toastTimer = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const t = useMemo(() => makeT(settings.lang), [settings.lang]);
  const patch = useCallback((p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p })), []);

  const connText = (c: Conn) =>
    c.state === 'connecting' ? t('conn_connecting') : c.state === 'ok' ? t('conn_ok', { n: c.count }) : t('conn_offline', { error: c.error });
  const online = conn.state === 'ok';

  const notify = useCallback((text: string) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 5000);
  }, []);

  const setPendingBoth = useCallback((list: Attachment[]) => {
    pendingRef.current = list;
    setPending(list);
  }, []);

  // ---- persist + theme + language ----
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.lang = settings.lang;
    saveSettings(settings);
  }, [settings]);

  // ---- window state (for the custom title bar) ----
  useEffect(() => {
    window.api.win.isMaximized().then(setMaximized);
    return window.api.win.onState(setMaximized);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('maxed', maximized);
  }, [maximized]);

  // ---- models list ----
  const refreshModels = useCallback(async () => {
    setConn({ state: 'connecting' });
    const res = await window.api.listModels(settings.baseUrl);
    if (res.ok) {
      setModels(res.models);
      setConn({ state: 'ok', count: res.models.length });
      setSettings((s) => (res.models.length && !res.models.includes(s.model) ? { ...s, model: res.models[0] } : s));
    } else {
      setModels([]);
      setConn({ state: 'offline', error: res.error ?? '' });
    }
  }, [settings.baseUrl]);

  useEffect(() => {
    const id = setTimeout(refreshModels, 350);
    return () => clearTimeout(id);
  }, [refreshModels]);

  // ---- context window ----
  useEffect(() => {
    let cancelled = false;
    setDetectedCtx(null);
    if (!settings.model) return;
    window.api.getContext(settings.backend, settings.baseUrl, settings.model).then((n) => {
      if (!cancelled) setDetectedCtx(n);
    });
    return () => {
      cancelled = true;
    };
  }, [settings.backend, settings.baseUrl, settings.model]);

  const contextMax = settings.manualContext || detectedCtx;

  // ---- attachments: picker, paste, drag & drop ----
  const addFiles = useCallback(
    async (files: File[]) => {
      setLoading((n) => n + 1);
      try {
        for (const f of files) {
          if (pendingRef.current.length >= MAX_FILES) {
            notify(t('att_limit', { n: MAX_FILES }));
            break;
          }
          const r = await readAttachment(f);
          if ('error' in r) {
            notify(r.error === 'big' ? t('att_big', { name: f.name, limit: fmtSize(MAX_BYTES) }) : t('att_binary', { name: f.name }));
            continue;
          }
          setPendingBoth([...pendingRef.current, r]);
        }
      } finally {
        setLoading((n) => n - 1);
      }
    },
    [notify, setPendingBoth, t]
  );

  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      e.preventDefault(); // never let the browser navigate to a dropped file
      depth = 0;
      setDragging(false);
      if (hasFiles(e)) addFiles(Array.from(e.dataTransfer!.files));
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [addFiles]);

  // ---- finish a stream ----
  const finalize = useCallback((s: Stream) => {
    const id = s.id;
    const hasOutput = s.text.length > 0 || s.reasoning.length > 0;
    streamRef.current = emptyStream();

    if (s.error && !hasOutput) {
      const err = s.error;
      setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, error: err } : m)));
      setBusy(false);
      return;
    }

    const seconds = s.firstAt !== null && s.lastAt !== null ? (s.lastAt - s.firstAt) / 1000 : 0;
    const isEstimated = !s.usage;
    const prompt = s.usage?.prompt ?? s.promptEstimate;
    const completion = s.usage?.completion ?? estimateTokens(s.text + s.reasoning);

    setCtxUsed(prompt + completion);
    setSessionTotal((n) => n + prompt + completion);
    setEstimated(isEstimated);
    if (seconds > 0.2 && completion > 0) setTokPerSec(completion / seconds);

    const err = s.error ?? undefined;
    setMessages((ms) =>
      ms.map((m) =>
        m.id === id
          ? { ...m, error: err, stats: { tokens: completion, seconds, estimated: isEstimated }, changes: computeChanges(ms, id) }
          : m
      )
    );
    setBusy(false);
  }, []);

  // ---- smooth reveal: runs every frame while a response is streaming ----
  const tick = useCallback(() => {
    const s = streamRef.current;
    if (!s.id) return;

    const backlog = s.text.length - s.shown;
    if (backlog > 0) s.shown = Math.min(s.text.length, s.shown + Math.max(2, Math.ceil(backlog / 12)));

    if (s.shown !== s.lastShown || s.reasoning.length !== s.lastReasoning) {
      s.lastShown = s.shown;
      s.lastReasoning = s.reasoning.length;
      const id = s.id;
      const content = s.text.slice(0, s.shown);
      const reasoning = s.reasoning || undefined;
      setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, content, reasoning } : m)));
    }

    if (s.finished && s.shown >= s.text.length) {
      finalize(s);
      return;
    }
    s.raf = requestAnimationFrame(tick);
  }, [finalize]);

  // ---- events from the main process ----
  useEffect(() => {
    return window.api.onChatEvent((ev) => {
      const s = streamRef.current;
      if (ev.id !== s.id) return;
      const now = performance.now();

      if (ev.type === 'delta' || ev.type === 'reasoning') {
        if (s.firstAt === null) s.firstAt = now;
        s.lastAt = now;
        if (ev.type === 'delta') s.text += ev.text;
        else s.reasoning += ev.text;
      } else if (ev.type === 'usage') {
        s.usage = { prompt: ev.prompt, completion: ev.completion };
      } else if (ev.type === 'done') {
        s.finished = true;
        if (ev.aborted) s.shown = s.text.length;
      } else if (ev.type === 'error') {
        s.finished = true;
        s.error = ev.message;
        s.shown = s.text.length;
      }
    });
  }, []);

  // ---- autoscroll (only while the user is at the bottom) ----
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const resetChat = useCallback(() => {
    setMessages([]);
    setCtxUsed(0);
    setSessionTotal(0);
    setTokPerSec(null);
    setPendingBoth([]);
  }, [setPendingBoth]);

  // ---- /diff: a real comparison ----
  const runDiff = useCallback(() => {
    const files = pendingRef.current.filter((a) => a.kind === 'text' && a.text !== undefined);
    const blocks = allBlocks(messages);
    const last = blocks[blocks.length - 1];
    let pair: { label: string; a: string; b: string; note: string } | null = null;

    if (files.length >= 2) {
      pair = { label: `${files[0].name} → ${files[1].name}`, a: files[0].text!, b: files[1].text!, note: t('diff_note_files') };
    } else if (files.length === 1 && last) {
      pair = { label: `${files[0].name} → ${blockLabel(last)}`, a: files[0].text!, b: last.code, note: t('diff_note_file_vs_code') };
    } else if (last) {
      const prev = blocks.slice(0, -1).reverse().find((b) => blockKey(b) === blockKey(last));
      if (prev) pair = { label: blockLabel(last), a: prev.code, b: last.code, note: t('diff_note_versions') };
    }

    setPendingBoth([]);
    if (!pair) {
      setMessages((ms) => [...ms, { id: uid(), role: 'system-note', content: t('diff_usage') }]);
      return;
    }
    const change = diffText(pair.label, pair.a, pair.b);
    setMessages((ms) => [
      ...ms,
      change
        ? { id: uid(), role: 'system-note', content: pair!.note, changes: [change], expand: true }
        : { id: uid(), role: 'system-note', content: `${pair!.note}: ${t('diff_same')}` },
    ]);
  }, [messages, setPendingBoth, t]);

  // ---- send ----
  const send = useCallback(() => {
    const text = input.trim();
    const atts = pendingRef.current;
    if ((!text && atts.length === 0) || busy || loading > 0) return;

    if (text === '/clear') {
      setInput('');
      resetChat();
      return;
    }
    if (text === '/diff') {
      setInput('');
      runDiff();
      return;
    }
    if (!settings.model) {
      setMessages((ms) => [...ms, { id: uid(), role: 'system-note', content: t('note_no_model') }]);
      return;
    }
    setInput('');
    setPendingBoth([]);

    const userMsg: UiMessage = { id: uid(), role: 'user', content: text, attachments: atts.length ? atts : undefined };
    const asstId = uid();
    const thread = [...messages, userMsg];

    const entries = thread
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && (m.content || m.attachments?.length))
      .map((m) => ({ m, content: m.role === 'user' ? buildContent(m.content, m.attachments) : m.content }));
    const history: ChatMessage[] = entries.map(({ m, content }) => ({ role: m.role as 'user' | 'assistant', content }));

    const hasFiles = thread.some((m) => m.attachments?.some((a) => a.kind === 'text'));
    const sys = [settings.systemPrompt.trim(), hasFiles ? FILE_HINT : ''].filter(Boolean).join('\n\n');
    const apiMessages: ChatMessage[] = sys ? [{ role: 'system', content: sys }, ...history] : history;

    const s = emptyStream();
    s.id = asstId;
    const est = entries.reduce((n, { m, content }) => n + estimateContent(content, m.attachments) + 4, 0);
    s.promptEstimate = est + estimateTokens(sys);
    streamRef.current = s;
    stick.current = true;

    setMessages((ms) => [...ms, userMsg, { id: asstId, role: 'assistant', content: '' }]);
    setBusy(true);
    window.api.startChat(asstId, {
      baseUrl: settings.baseUrl,
      model: settings.model,
      messages: apiMessages,
      temperature: settings.temperature,
    });
    s.raf = requestAnimationFrame(tick);
  }, [input, busy, loading, messages, settings, tick, t, resetChat, runDiff, setPendingBoth]);

  const stop = useCallback(() => {
    const id = streamRef.current.id;
    if (id) window.api.stopChat(id);
  }, []);

  useEffect(() => () => cancelAnimationFrame(streamRef.current.raf), []);

  // ---- shortcuts ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSettings) setShowSettings(false);
        else if (busy) stop();
      } else if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        setShowSettings((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l' && !busy) {
        e.preventDefault();
        resetChat();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showSettings, busy, stop, resetChat]);

  const lastIdx = messages.length - 1;
  let lastAssistant = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'assistant') {
      lastAssistant = i;
      break;
    }
  }

  return (
    <I18nProvider value={t}>
      <div className="app">
        <header className={`top ${isMac ? 'mac' : ''}`}>
          <div className="brand">
            <span className="logo" aria-hidden />
            Moolvy Code
          </div>
          <span className="grow" />
          <button className="ghost icon" onClick={() => setShowSettings(true)} title={t('tip_settings')} aria-label={t('settings')}>
            <IconGear />
          </button>
          <button className="ghost icon" onClick={() => patch({ theme: settings.theme === 'dark' ? 'light' : 'dark' })} title={t('tip_theme')} aria-label={t('tip_theme')}>
            {settings.theme === 'dark' ? <IconSun /> : <IconMoon />}
          </button>
          {!isMac && <WindowControls maximized={maximized} />}
        </header>

        <main className="log" ref={scrollRef} onScroll={onScroll}>
          <div className="col">
            {messages.length === 0 && (
              <div className="empty">
                <div className="empty-title">Moolvy Code</div>
                <div className="empty-line">
                  <span className={online ? 'good' : 'bad'}>●</span> {PRESETS[settings.backend].label} <span className="dim">· {connText(conn)}</span>
                </div>
                <div className="empty-line"><span className="k">{t('empty_model')}</span>{settings.model || '—'}</div>
                <div className="empty-line"><span className="k">{t('empty_context')}</span>{contextMax ? t('ctx_tokens', { n: contextMax.toLocaleString('en-US') }) : t('ctx_unknown')}</div>
                <div className="empty-tips">{t('tips')}</div>
              </div>
            )}

            {messages.map((m, i) => {
              const streaming = busy && i === lastIdx;
              const prevHasImages = !!messages[i - 1]?.attachments?.some((a) => a.kind === 'image');
              return (
                <div key={m.id} className={`msg ${m.role}`}>
                  {m.role === 'user' && (
                    <div className="user-box">
                      {m.attachments && <AttachmentList items={m.attachments} />}
                      {m.content && <div className="user-text">{m.content}</div>}
                    </div>
                  )}

                  {m.role === 'assistant' && (
                    <div className={`asst ${streaming && m.content ? 'streaming' : ''}`}>
                      {m.reasoning && <Reasoning text={m.reasoning} live={streaming && !m.content} />}
                      {!m.content && !m.reasoning && streaming && <Thinking />}
                      {m.content && <Markdown text={m.content} />}
                      {!streaming && m.changes?.map((c, j) => <ChangeCard key={j} change={c} />)}
                      {m.error && <div className="errline">✕ {m.error}</div>}
                      {m.error && prevHasImages && <div className="dim">{t('img_hint')}</div>}
                      {m.stats && i === lastAssistant && !streaming && (
                        <div className="meta">
                          {m.stats.estimated ? '~' : ''}{m.stats.tokens} tok · {m.stats.seconds.toFixed(1)}s
                          {m.stats.seconds > 0.2 && ` · ${(m.stats.tokens / m.stats.seconds).toFixed(1)} tok/s`}
                        </div>
                      )}
                    </div>
                  )}

                  {m.role === 'system-note' && (
                    <div className="note">
                      <div className="dim">{m.content}</div>
                      {m.changes?.map((c, j) => <ChangeCard key={j} change={c} defaultOpen={m.expand} />)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </main>

        <div className="dock">
          <div className="col">
            {toast && <div className="toast" role="status">{toast}</div>}
            <Composer
              value={input}
              onChange={setInput}
              onSend={send}
              onStop={stop}
              busy={busy}
              model={settings.model}
              models={models}
              online={online}
              backend={PRESETS[settings.backend].label}
              attachments={pending}
              loading={loading > 0}
              onFiles={addFiles}
              onRemoveAttachment={(id) => setPendingBoth(pendingRef.current.filter((a) => a.id !== id))}
              onPickModel={(m) => patch({ model: m })}
              onOpenSettings={() => setShowSettings(true)}
            />
            <StatusBar contextMax={contextMax} contextUsed={ctxUsed} sessionTotal={sessionTotal} tokPerSec={tokPerSec} estimated={estimated} />
          </div>
        </div>

        {dragging && <div className="dropzone"><span>{t('drop_hint')}</span></div>}

        {showSettings && (
          <SettingsPanel settings={settings} onChange={patch} onClose={() => setShowSettings(false)} onRefresh={refreshModels} status={connText(conn)} online={online} />
        )}
      </div>
    </I18nProvider>
  );
}
