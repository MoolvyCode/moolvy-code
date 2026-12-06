import { useMemo } from 'react';
import katex from 'katex';

/** LaTeX via KaTeX. trust:false + size/expansion limits: untrusted model output can't inject HTML or blow up the renderer. */
export default function Tex({ tex, display }: { tex: string; display?: boolean }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: !!display,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
        output: 'htmlAndMathml',
        maxSize: 20,
        maxExpand: 500,
      });
    } catch {
      return null;
    }
  }, [tex, display]);

  if (html === null) return <code className="ic">{tex}</code>;
  return display ? (
    <div className="math-block" dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span className="math-inline" dangerouslySetInnerHTML={{ __html: html }} />
  );
}
