export type BackendKind = 'ollama' | 'lmstudio' | 'llamacpp' | 'custom';
export type Theme = 'dark' | 'light';
export type Lang = 'en' | 'ru';

export type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | ContentPart[];
}

export interface ChatRequest {
  baseUrl: string;
  model: string;
  messages: ChatMessage[];
  temperature: number;
}

export type ChatEvent =
  | { id: string; type: 'delta'; text: string }
  | { id: string; type: 'reasoning'; text: string }
  | { id: string; type: 'usage'; prompt: number; completion: number }
  | { id: string; type: 'done'; aborted?: boolean }
  | { id: string; type: 'error'; message: string };

export interface ModelsResult {
  ok: boolean;
  models: string[];
  error?: string;
}

export interface Attachment {
  id: string;
  name: string;
  size: number;
  mime: string;
  kind: 'image' | 'text';
  text?: string; // text files: the content
  dataUrl?: string; // images: data URL (already downscaled)
  width?: number;
  height?: number;
  truncated?: boolean;
}

export interface DiffLine {
  kind: 'add' | 'del' | 'ctx' | 'hunk';
  text: string;
  oldNo?: number;
  newNo?: number;
}

export interface FileChange {
  file: string;
  added: number;
  removed: number;
  similarity?: number; // 0..1, share of unchanged lines
  lines: DiffLine[];
}

export interface UiMessage {
  id: string;
  role: 'user' | 'assistant' | 'system-note';
  content: string;
  attachments?: Attachment[];
  reasoning?: string;
  changes?: FileChange[];
  expand?: boolean; // open the change cards by default
  error?: string;
  stats?: { tokens: number; seconds: number; estimated: boolean };
}

export interface Settings {
  backend: BackendKind;
  baseUrl: string;
  model: string;
  theme: Theme;
  lang: Lang;
  temperature: number;
  systemPrompt: string;
  manualContext: number; // 0 = auto
}
