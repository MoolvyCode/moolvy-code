/** Rough fallback when the server does not report usage. ~3.5 chars per token. */
export const estimateTokens = (text: string) => Math.ceil(text.length / 3.5);

export const fmt = (n: number) =>
  n >= 10000 ? `${(n / 1000).toFixed(1)}k` : n.toLocaleString('en-US');
