export interface CodeBlock {
  lang: string;
  file?: string;
  code: string;
}

/** "python:main.py", "ts title=\"a.ts\"" → { lang, file } */
export function parseInfo(info: string) {
  const [lang = '', ...rest] = info.trim().split(/[\s:]+/);
  const file = rest.join(' ').replace(/^(title|file(name)?)=/, '').replace(/["']/g, '').trim();
  return { lang: lang.toLowerCase(), file: file || undefined };
}

export function extractBlocks(md: string): CodeBlock[] {
  const out: CodeBlock[] = [];
  const re = /```([^\n`]*)\n([\s\S]*?)(```|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md))) {
    const { lang, file } = parseInfo(m[1]);
    out.push({ lang, file, code: m[2].replace(/\n$/, '') });
    if (m[0].length === 0) re.lastIndex++;
  }
  return out;
}

const ALIAS: Record<string, string> = {
  py: 'python', python: 'python', js: 'javascript', javascript: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
  ts: 'typescript', typescript: 'typescript', tsx: 'typescript', sh: 'bash', bash: 'bash', shell: 'bash', zsh: 'bash',
  yml: 'yaml', yaml: 'yaml', md: 'markdown', markdown: 'markdown', rs: 'rust', rust: 'rust', rb: 'ruby', ruby: 'ruby',
  go: 'go', golang: 'go', 'c++': 'cpp', cpp: 'cpp', cc: 'cpp', hpp: 'cpp', c: 'c', h: 'c', cs: 'csharp', csharp: 'csharp',
  kt: 'kotlin', kotlin: 'kotlin', htm: 'html', html: 'html', json: 'json', css: 'css', sql: 'sql', java: 'java',
  php: 'php', lua: 'lua', toml: 'toml', txt: 'text', text: 'text',
};

export const normLang = (l: string) => ALIAS[l.toLowerCase()] ?? l.toLowerCase();
export const baseName = (p: string) => p.split(/[\\/]/).pop() ?? p;
export const extOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');
export const sameLang = (a: string, b: string) => !!a && !!b && normLang(a) === normLang(b);
