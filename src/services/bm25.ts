import type { Chunk, SearchHit } from '../types';
import { terms } from '../lib/text';

const K1 = 1.4;
const B = 0.75;

export interface Bm25Index {
  chunks: Chunk[];
  docTerms: Map<string, number>[];
  docLen: number[];
  avgLen: number;
  df: Map<string, number>;
}

export function buildBm25(chunks: Chunk[]): Bm25Index {
  const docTerms: Map<string, number>[] = [];
  const docLen: number[] = [];
  const df = new Map<string, number>();

  for (const c of chunks) {
    // O módulo e a secção também ajudam a encontrar o excerto.
    const toks = terms(`${c.text} ${c.section} ${c.module_title ?? ''}`);
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
    docTerms.push(tf);
    docLen.push(toks.length);
    for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  }
  const avgLen = docLen.reduce((a, b) => a + b, 0) / Math.max(1, docLen.length);
  return { chunks, docTerms, docLen, avgLen, df };
}

function idf(index: Bm25Index, term: string): number {
  const n = index.chunks.length;
  const f = index.df.get(term) ?? 0;
  return Math.log(1 + (n - f + 0.5) / (f + 0.5));
}

/**
 * Pesquisa BM25. A pontuação é normalizada pelo máximo teórico da própria pergunta
 * (cada termo com tf muito elevado), para ficar em 0–1 e ser comparável com um limiar.
 */
export function searchBm25(
  index: Bm25Index,
  query: string,
  topK: number,
): { hits: SearchHit[]; matchedTerms: number[]; queryTerms: string[] } {
  const q = [...new Set(terms(query))];
  if (q.length === 0 || index.chunks.length === 0) return { hits: [], matchedTerms: [], queryTerms: q };

  const maxPossible = q.reduce((sum, t) => sum + idf(index, t) * (K1 + 1), 0) || 1;
  const scored: { i: number; score: number; matched: number }[] = [];

  index.docTerms.forEach((tf, i) => {
    let s = 0;
    let matched = 0;
    for (const t of q) {
      const f = tf.get(t) ?? 0;
      if (!f) continue;
      matched++;
      const norm = 1 - B + B * (index.docLen[i] / index.avgLen);
      s += idf(index, t) * ((f * (K1 + 1)) / (f + K1 * norm));
    }
    if (s > 0) scored.push({ i, score: s / maxPossible, matched });
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, topK);
  return {
    hits: top.map((s) => ({ chunk: index.chunks[s.i], score: Math.min(1, s.score) })),
    matchedTerms: top.map((s) => s.matched),
    queryTerms: q,
  };
}
