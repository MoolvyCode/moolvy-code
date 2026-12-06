import type { DiffLine, FileChange } from '../types';

type Op = { t: 'eq' | 'del' | 'add'; text: string };

/** Myers O(ND) line diff. Returns null when the inputs are too different (caller falls back). */
function myers(a: string[], b: string[], maxD = 1500): Op[] | null {
  const N = a.length;
  const M = b.length;
  if (N === 0) return b.map((text) => ({ t: 'add', text }));
  if (M === 0) return a.map((text) => ({ t: 'del', text }));

  const max = Math.min(N + M, maxD);
  const off = max + 1;
  const v = new Int32Array(2 * max + 3);
  const trace: Int32Array[] = [];

  for (let d = 0; d <= max; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x: number;
      if (k === -d || (k !== d && v[off + k - 1] < v[off + k + 1])) x = v[off + k + 1];
      else x = v[off + k - 1] + 1;
      let y = x - k;
      while (x < N && y < M && a[x] === b[y]) {
        x++;
        y++;
      }
      v[off + k] = x;
      if (x >= N && y >= M) return backtrack(trace, a, b, off);
    }
  }
  return null;
}

function backtrack(trace: Int32Array[], a: string[], b: string[], off: number): Op[] {
  const ops: Op[] = [];
  let x = a.length;
  let y = b.length;
  for (let d = trace.length - 1; d >= 0; d--) {
    const v = trace[d];
    const k = x - y;
    const prevK = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? k + 1 : k - 1;
    const prevX = v[off + prevK];
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      ops.push({ t: 'eq', text: a[x - 1] });
      x--;
      y--;
    }
    if (d > 0) {
      if (x === prevX) ops.push({ t: 'add', text: b[prevY] });
      else ops.push({ t: 'del', text: a[prevX] });
    }
    x = prevX;
    y = prevY;
  }
  return ops.reverse();
}

const norm = (s: string) => s.replace(/\r\n?/g, '\n').replace(/\n$/, '');

/** Line diff between two texts, trimmed to changed hunks with context. Null when identical. */
export function diffText(file: string, before: string, after: string, context = 3): FileChange | null {
  const A = norm(before).split('\n');
  const B = norm(after).split('\n');

  let s = 0;
  while (s < A.length && s < B.length && A[s] === B[s]) s++;
  let e = 0;
  while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;

  const midA = A.slice(s, A.length - e);
  const midB = B.slice(s, B.length - e);
  if (midA.length === 0 && midB.length === 0) return null;

  const mid: Op[] =
    myers(midA, midB) ?? [...midA.map((text) => ({ t: 'del' as const, text })), ...midB.map((text) => ({ t: 'add' as const, text }))];

  const all: Op[] = [
    ...A.slice(0, s).map((text) => ({ t: 'eq' as const, text })),
    ...mid,
    ...A.slice(A.length - e).map((text) => ({ t: 'eq' as const, text })),
  ];

  // number the lines
  let o = 1;
  let n = 1;
  const numbered = all.map((op) => {
    const row = { ...op, oldNo: op.t === 'add' ? undefined : o, newNo: op.t === 'del' ? undefined : n };
    if (op.t !== 'add') o++;
    if (op.t !== 'del') n++;
    return row;
  });

  // keep only changed lines ± context
  const keep = new Array<boolean>(numbered.length).fill(false);
  numbered.forEach((r, i) => {
    if (r.t === 'eq') return;
    for (let j = Math.max(0, i - context); j <= Math.min(numbered.length - 1, i + context); j++) keep[j] = true;
  });

  const lines: DiffLine[] = [];
  let skipped = 0;
  let added = 0;
  let removed = 0;
  let same = 0;
  numbered.forEach((r, i) => {
    if (r.t === 'eq') same++;
    if (!keep[i]) {
      skipped++;
      return;
    }
    if (skipped > 0) {
      lines.push({ kind: 'hunk', text: `@@ ${skipped} @@` });
      skipped = 0;
    }
    if (r.t === 'add') {
      added++;
      lines.push({ kind: 'add', text: r.text, newNo: r.newNo });
    } else if (r.t === 'del') {
      removed++;
      lines.push({ kind: 'del', text: r.text, oldNo: r.oldNo });
    } else lines.push({ kind: 'ctx', text: r.text, oldNo: r.oldNo, newNo: r.newNo });
  });
  if (skipped > 0) lines.push({ kind: 'hunk', text: `@@ ${skipped} @@` });

  return { file, added, removed, similarity: same / Math.max(A.length, B.length, 1), lines };
}
