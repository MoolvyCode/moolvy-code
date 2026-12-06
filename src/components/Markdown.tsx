import { CodeWindow } from './CodeWindow';
import Tex from './Tex';
import { parseInfo } from '../lib/blocks';

// inline code | bold | \( math \) | $math$ (not currency: no space inside the dollars, not followed by a digit)
const INLINE = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\\\([^\n]+?\\\)|(?<![\\$\w])\$(?!\s)[^$\n]*?[^\s$\\]\$(?![\d$]))/g;

function Inline({ text }: { text: string }) {
  const parts = text.split(INLINE);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={i} className="ic">{p.slice(1, -1)}</code>;
        if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>;
        if (p.startsWith('\\(') && p.endsWith('\\)')) return <Tex key={i} tex={p.slice(2, -2)} />;
        if (p.length > 2 && p.startsWith('$') && p.endsWith('$')) return <Tex key={i} tex={p.slice(1, -1)} />;
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

function Prose({ text }: { text: string }) {
  const trimmed = text.replace(/^\n+|\n+$/g, '');
  if (!trimmed) return null;
  return (
    <div className="prose">
      {trimmed.split('\n').map((line, i) => {
        let m: RegExpMatchArray | null;
        if (!line.trim()) return <div key={i} className="sp" />;
        if ((m = line.match(/^#{1,4}\s+(.*)/))) return <div key={i} className="h"><Inline text={m[1]} /></div>;
        if ((m = line.match(/^(\s*)[-*]\s+(.*)/))) return <div key={i} className="li" style={{ paddingLeft: `${m[1].length}ch` }}><span className="bul">•</span><span><Inline text={m[2]} /></span></div>;
        if ((m = line.match(/^(\s*)(\d+)[.)]\s+(.*)/))) return <div key={i} className="li" style={{ paddingLeft: `${m[1].length}ch` }}><span className="bul">{m[2]}.</span><span><Inline text={m[3]} /></span></div>;
        return <div key={i} className="pl"><Inline text={line} /></div>;
      })}
    </div>
  );
}

/** Split a text chunk into prose and display-math ($$…$$ or \[…\]). An unterminated $$ stays raw while streaming. */
function TextWithMath({ text }: { text: string }) {
  const re = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]/g;
  const out: JSX.Element[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(<Prose key={k++} text={text.slice(last, m.index)} />);
    out.push(<Tex key={k++} tex={(m[1] ?? m[2]).trim()} display />);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(<Prose key={k++} text={text.slice(last)} />);
  return <>{out}</>;
}

/** Fenced code → code window, headings, lists, inline code, bold, LaTeX. Streaming-safe. */
export default function Markdown({ text }: { text: string }) {
  // hide a half-typed fence opener ("```py" before the newline arrives)
  const src = text.replace(/```[^\n`]*$/, '');
  const chunks: { type: 'text' | 'code'; info?: string; body: string }[] = [];
  const re = /```([^\n`]*)\n([\s\S]*?)(```|$)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m.index > last) chunks.push({ type: 'text', body: src.slice(last, m.index) });
    chunks.push({ type: 'code', info: m[1], body: m[2].replace(/\n$/, '') });
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (last < src.length) chunks.push({ type: 'text', body: src.slice(last) });

  return (
    <>
      {chunks.map((c, i) => {
        if (c.type === 'text') return <TextWithMath key={i} text={c.body} />;
        const { lang, file } = parseInfo(c.info ?? '');
        return <CodeWindow key={i} lang={lang} file={file} code={c.body} />;
      })}
    </>
  );
}
