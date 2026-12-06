import type { FileChange, UiMessage } from '../types';
import { baseName, extractBlocks, extOf, normLang, sameLang, type CodeBlock } from './blocks';
import { diffText } from './diff';

/** A block without a file name goes to an attached file only if it is the only one with that language. */
function fileFor(b: CodeBlock, versions: Map<string, string>): string | undefined {
  if (b.file) return baseName(b.file);
  const c = [...versions.keys()].filter((f) => sameLang(extOf(f), b.lang));
  return c.length === 1 ? c[0] : undefined;
}

/**
 * "Edited charges.ts +9 -3" cards for one assistant message: each code block that is a new version
 * of a file attached earlier or produced earlier in the conversation.
 */
export function computeChanges(ms: UiMessage[], id: string): FileChange[] {
  const idx = ms.findIndex((m) => m.id === id);
  if (idx < 0) return [];

  const versions = new Map<string, string>();
  for (let i = 0; i < idx; i++) {
    const m = ms[i];
    if (m.role === 'user') {
      m.attachments?.forEach((a) => {
        if (a.kind === 'text' && a.text !== undefined) versions.set(baseName(a.name), a.text);
      });
    } else if (m.role === 'assistant') {
      for (const b of extractBlocks(m.content)) {
        const f = fileFor(b, versions);
        if (!f) continue;
        const prev = versions.get(f);
        if (!b.file && prev !== undefined && (diffText(f, prev, b.code)?.similarity ?? 1) < 0.3) continue;
        versions.set(f, b.code);
      }
    }
  }

  const out: FileChange[] = [];
  for (const b of extractBlocks(ms[idx].content)) {
    const f = fileFor(b, versions);
    if (!f) continue;
    const prev = versions.get(f);
    if (prev === undefined) {
      versions.set(f, b.code);
      continue;
    }
    const ch = diffText(f, prev, b.code);
    if (ch && (b.file || (ch.similarity ?? 0) >= 0.3)) {
      out.push(ch);
      versions.set(f, b.code);
    }
  }
  return out;
}

export const allBlocks = (ms: UiMessage[]): CodeBlock[] =>
  ms.flatMap((m) => (m.role === 'assistant' ? extractBlocks(m.content) : []));

export const blockKey = (b: CodeBlock) => (b.file ? baseName(b.file) : normLang(b.lang) || 'text');
export const blockLabel = (b: CodeBlock) => (b.file ? baseName(b.file) : b.lang || 'code');
