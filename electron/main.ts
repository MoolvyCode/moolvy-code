import { app, BrowserWindow, ipcMain, session, shell } from 'electron';
import path from 'path';
import { pathToFileURL } from 'url';

type BackendKind = 'ollama' | 'lmstudio' | 'llamacpp' | 'custom';
type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | Part[];
}
interface ChatRequest {
  baseUrl: string;
  model: string;
  messages: ChatMessage[];
  temperature: number;
}

const devUrl = process.env.VITE_DEV_SERVER_URL;
const controllers = new Map<string, AbortController>();
let win: BrowserWindow | null = null;
app.enableSandbox();

const distUrl = pathToFileURL(path.join(__dirname, '..', 'dist')).href;
const isTrustedUrl = (url: string) => (devUrl ? url.startsWith(devUrl) : url.startsWith(distUrl));
const trusted = (e: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) => !!e.senderFrame && isTrustedUrl(e.senderFrame.url);

function openExternalSafe(raw: string) {
  try {
    const u = new URL(raw);
    if (['http:', 'https:', 'mailto:'].includes(u.protocol)) shell.openExternal(u.toString());
  } catch {
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
}

app.on('web-contents-created', (_e, contents) => {
  contents.on('will-navigate', (ev, url) => {
    if (!isTrustedUrl(url)) ev.preventDefault();
  });
  contents.on('will-attach-webview', (ev) => ev.preventDefault());
  contents.setWindowOpenHandler(({ url }) => {
    openExternalSafe(url);
    return { action: 'deny' };
  });
});

function createWindow() {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'clipboard-sanitized-write'));
  ses.setPermissionCheckHandler((_wc, permission) => permission === 'clipboard-sanitized-write');

  win = new BrowserWindow({
    width: 1100,
    height: 780,
    minWidth: 720,
    minHeight: 520,
    title: 'Moolvy Code',
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' as const } : { frame: false }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });

  const notify = () => {
    if (win && !win.isDestroyed()) win.webContents.send('win:state', win.isMaximized() || win.isFullScreen());
  };
  win.on('maximize', notify);
  win.on('unmaximize', notify);
  win.on('enter-full-screen', notify);
  win.on('leave-full-screen', notify);
  win.on('closed', () => {
    win = null;
  });

  if (devUrl) win.loadURL(devUrl);
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
const winOf = (e: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) => BrowserWindow.fromWebContents(e.sender);
ipcMain.on('win:minimize', (e) => trusted(e) && winOf(e)?.minimize());
ipcMain.on('win:toggleMaximize', (e) => {
  if (!trusted(e)) return;
  const w = winOf(e);
  if (!w) return;
  if (w.isMaximized()) w.unmaximize();
  else w.maximize();
});
ipcMain.on('win:close', (e) => trusted(e) && winOf(e)?.close());
ipcMain.handle('win:isMaximized', (e) => {
  if (!trusted(e)) return false;
  const w = winOf(e);
  return !!w && (w.isMaximized() || w.isFullScreen());
});

const trimSlash = (s: string) => s.replace(/\/+$/, '');
const originOf = (baseUrl: string) => trimSlash(baseUrl).replace(/\/v1$/, '');

function cleanBaseUrl(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length > 512) throw new Error('invalid base URL');
  const u = new URL(raw.trim());
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('base URL must be http(s)');
  return trimSlash(u.toString());
}

function cleanMessages(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 2000) throw new Error('invalid messages');
  return raw.map((m: any) => {
    if (!m || !['system', 'user', 'assistant'].includes(m.role)) throw new Error('invalid role');
    if (typeof m.content === 'string') return { role: m.role, content: m.content };
    if (!Array.isArray(m.content)) throw new Error('invalid content');
    const parts: Part[] = m.content.map((p: any) => {
      if (p?.type === 'text' && typeof p.text === 'string') return { type: 'text', text: p.text };
      if (p?.type === 'image_url' && typeof p.image_url?.url === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,/.test(p.image_url.url))
        return { type: 'image_url', image_url: { url: p.image_url.url } };
      throw new Error('invalid content part');
    });
    return { role: m.role, content: parts };
  });
}

async function getJson(url: string, init?: RequestInit, timeoutMs = 4000): Promise<any> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}


ipcMain.handle('backend:models', async (e, baseUrl: unknown) => {
  if (!trusted(e)) return { ok: false, models: [], error: 'untrusted sender' };
  try {
    const data = await getJson(`${cleanBaseUrl(baseUrl)}/models`);
    const list: string[] = (data.data ?? []).map((m: any) => m.id).filter((x: unknown) => typeof x === 'string');
    return { ok: true, models: list };
  } catch (err: any) {
    return { ok: false, models: [], error: err?.message ?? String(err) };
  }
});

ipcMain.handle('backend:context', async (e, kind: BackendKind, baseUrl: unknown, model: unknown): Promise<number | null> => {
  if (!trusted(e) || typeof model !== 'string') return null;
  try {
    const origin = originOf(cleanBaseUrl(baseUrl));
    if (kind === 'ollama') {
      const data = await getJson(`${origin}/api/show`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model }),
      });
      const info = data.model_info ?? {};
      const key = Object.keys(info).find((k) => k.endsWith('.context_length'));
      return key ? Number(info[key]) : null;
    }
    if (kind === 'lmstudio') {
      const data = await getJson(`${origin}/api/v0/models`);
      const m = (data.data ?? []).find((x: any) => x.id === model);
      return m ? Number(m.loaded_context_length ?? m.max_context_length) || null : null;
    }
    if (kind === 'llamacpp') {
      const data = await getJson(`${origin}/props`);
      return Number(data?.default_generation_settings?.n_ctx) || null;
    }
  } catch {
  }
  return null;
});


ipcMain.on('chat:start', async (e, id: unknown, req: ChatRequest) => {
  if (!trusted(e) || typeof id !== 'string' || id.length > 64) return;
  const send = (payload: object) => {
    if (!e.sender.isDestroyed()) e.sender.send('chat:event', { id, ...payload });
  };
  const ctrl = new AbortController();
  controllers.get(id)?.abort();
  controllers.set(id, ctrl);

  try {
    const baseUrl = cleanBaseUrl(req?.baseUrl);
    const messages = cleanMessages(req?.messages);
    if (typeof req.model !== 'string' || req.model.length > 256) throw new Error('invalid model');
    const temperature = Math.min(2, Math.max(0, Number(req.temperature) || 0));

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: req.model,
        messages,
        temperature,
        stream: true,
        stream_options: { include_usage: true },
      }),
    });

    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} ${text.slice(0, 300)}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') continue;
        try {
          const json = JSON.parse(data);
          const d = json.choices?.[0]?.delta;
          const think = d?.reasoning_content ?? d?.reasoning;
          if (think) send({ type: 'reasoning', text: think });
          if (d?.content) send({ type: 'delta', text: d.content });
          if (json.usage) {
            send({
              type: 'usage',
              prompt: json.usage.prompt_tokens ?? 0,
              completion: json.usage.completion_tokens ?? 0,
            });
          }
        } catch {
        }
      }
    }
    send({ type: 'done' });
  } catch (err: any) {
    if (err?.name === 'AbortError') send({ type: 'done', aborted: true });
    else send({ type: 'error', message: err?.message ?? String(err) });
  } finally {
    controllers.delete(id);
  }
});

ipcMain.on('chat:stop', (e, id: unknown) => {
  if (trusted(e) && typeof id === 'string') controllers.get(id)?.abort();
});
