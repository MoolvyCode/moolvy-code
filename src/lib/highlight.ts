export interface Tok { t: string; c?: 'c' | 's' | 'n' | 'k' | 'f' | 't' }

const HASH = new Set(['py', 'python', 'sh', 'bash', 'shell', 'zsh', 'yaml', 'yml', 'toml', 'rb', 'ruby', 'r', 'dockerfile', 'ini', 'conf', 'makefile', 'perl', 'pl']);
const DASH = new Set(['sql', 'lua', 'hs', 'haskell']);

const KW = new Set(
  (
    'abstract as async await break case catch class const continue debugger def default defer del delete do elif else enum except ' +
    'export extends False final finally fn for from func function go if impl implements import in instanceof interface is lambda let ' +
    'loop match mod mut namespace new None not null nil of or package pass private protected pub public raise readonly return self ' +
    'static struct super switch this throw trait True true false try type typeof undefined use var void while with yield ' +
    'int string bool float double char long short unsigned signed i32 i64 u32 u64 usize str'
  ).split(/\s+/)
);

const STR = String.raw`"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|` + '`(?:\\\\.|[^`\\\\])*`?';

/** Tiny language-agnostic highlighter. Returns tokens grouped per line. */
export function highlight(code: string, lang: string): Tok[][] {
  const lines: Tok[][] = [[]];
  const push = (text: string, c?: Tok['c']) => {
    text.split('\n').forEach((part, i) => {
      if (i > 0) lines.push([]);
      if (!part) return;
      const line = lines[lines.length - 1];
      const last = line[line.length - 1];
      if (last && last.c === c) last.t += part;
      else line.push({ t: part, c });
    });
  };

  if (code.length > 30000) {
    push(code);
    return lines;
  }

  const l = lang.toLowerCase();
  const comment = HASH.has(l)
    ? String.raw`#[^\n]*`
    : DASH.has(l)
      ? String.raw`--[^\n]*`
      : String.raw`\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)`;
  const re = new RegExp(`(${comment})|(${STR})|(\\b\\d[\\w.]*)|([A-Za-z_$][\\w$]*)|([\\s\\S])`, 'g');

  let m: RegExpExecArray | null;
  while ((m = re.exec(code))) {
    if (m[1] !== undefined) push(m[1], 'c');
    else if (m[2] !== undefined) push(m[2], 's');
    else if (m[3] !== undefined) push(m[3], 'n');
    else if (m[4] !== undefined) {
      const w = m[4];
      if (KW.has(w)) push(w, 'k');
      else if (code[re.lastIndex] === '(') push(w, 'f');
      else if (w.length > 1 && /^[A-Z]/.test(w)) push(w, 't');
      else push(w);
    } else push(m[5]);
  }
  return lines;
}
