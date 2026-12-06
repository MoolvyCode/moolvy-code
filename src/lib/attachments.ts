import type { Attachment, ChatMessage, ContentPart } from '../types';
import { estimateTokens } from './tokens';

export const MAX_FILES = 10;
export const MAX_BYTES = 20 * 1024 * 1024;
const MAX_TEXT_CHARS = 1_000_000;
const MAX_IMAGE_SIDE = 1568;

const BINARY_EXT = new Set(
  'pdf zip gz tgz tar 7z rar xz bz2 exe dll so dylib bin dmg iso doc docx xls xlsx ppt pptx odt ods mp3 mp4 m4a mov avi mkv wav flac ogg webm woff woff2 ttf otf sqlite db class jar pyc'.split(' ')
);

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const extOf = (n: string) => (n.includes('.') ? n.split('.').pop()!.toLowerCase() : '');

export type ReadResult = Attachment | { error: 'binary' | 'big' };

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

async function readImage(file: File): Promise<Attachment | null> {
  try {
    const bmp = await createImageBitmap(file);
    const { width, height } = bmp;
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(width, height));
    const keepOriginal = scale === 1 && /^image\/(png|jpeg)$/.test(file.type) && file.size <= 1.5 * 1024 * 1024;

    let dataUrl: string;
    let w = width;
    let h = height;
    if (keepOriginal) {
      dataUrl = await readDataUrl(file);
    } else {
      w = Math.max(1, Math.round(width * scale));
      h = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      const lossless = /^image\/(png|webp|gif)$/.test(file.type);
      if (!lossless) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(bmp, 0, 0, w, h);
      dataUrl = canvas.toDataURL(lossless ? 'image/png' : 'image/jpeg', 0.9);
    }
    bmp.close();
    return {
      id: uid(), name: file.name || 'image', size: file.size, mime: file.type, kind: 'image', dataUrl, width: w, height: h,
    };
  } catch {
    return null;
  }
}

export async function readAttachment(file: File): Promise<ReadResult> {
  if (file.size > MAX_BYTES) return { error: 'big' };

  if (/^image\/(png|jpe?g|webp|gif|bmp)$/.test(file.type)) {
    const img = await readImage(file);
    if (img) return img;
    return { error: 'binary' };
  }

  if (BINARY_EXT.has(extOf(file.name))) return { error: 'binary' };

  // sniff: NUL bytes or lots of invalid UTF-8 → binary
  const head = new Uint8Array(await file.slice(0, 8192).arrayBuffer());
  if (head.includes(0)) return { error: 'binary' };
  const sample = new TextDecoder('utf-8').decode(head);
  const bad = (sample.match(/\uFFFD/g) ?? []).length;
  if (sample.length > 0 && bad / sample.length > 0.02) return { error: 'binary' };

  let text = await file.text();
  let truncated = false;
  if (text.length > MAX_TEXT_CHARS) {
    text = text.slice(0, MAX_TEXT_CHARS);
    truncated = true;
  }
  return { id: uid(), name: file.name || 'file.txt', size: file.size, mime: file.type || 'text/plain', kind: 'text', text, truncated };
}

/** Build the OpenAI-style content for a user turn: text files go inline, images become image parts. */
export function buildContent(text: string, atts?: Attachment[]): ChatMessage['content'] {
  if (!atts || atts.length === 0) return text;

  const files = atts
    .filter((a) => a.kind === 'text')
    .map((a) => `<attached_file name="${a.name.replace(/"/g, "'")}">\n${a.text ?? ''}${a.truncated ? '\n[…truncated]' : ''}\n</attached_file>`);
  const body = [...files, text].filter(Boolean).join('\n\n');

  const images = atts.filter((a) => a.kind === 'image' && a.dataUrl);
  if (images.length === 0) return body;

  const parts: ContentPart[] = [];
  if (body) parts.push({ type: 'text', text: body });
  for (const im of images) parts.push({ type: 'image_url', image_url: { url: im.dataUrl! } });
  return parts;
}

/** Rough token estimate for a message (images ≈ w*h/750, capped). */
export function estimateContent(c: ChatMessage['content'], atts?: Attachment[]): number {
  if (typeof c === 'string') return estimateTokens(c);
  let n = 0;
  for (const p of c) n += p.type === 'text' ? estimateTokens(p.text) : 0;
  for (const a of atts ?? []) if (a.kind === 'image') n += Math.min(1600, Math.ceil(((a.width ?? 512) * (a.height ?? 512)) / 750));
  return n;
}

export const fmtSize = (b: number) => (b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
