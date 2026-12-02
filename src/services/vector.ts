import type { Chunk, Embeddings, SearchHit } from '../types';

/** Produto interno. Com vetores L2-normalizados equivale à semelhança de cosseno. */
export function dot(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}

export function norm(a: ArrayLike<number>): number {
  return Math.sqrt(dot(a, a));
}

export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const d = norm(a) * norm(b);
  return d === 0 ? 0 : dot(a, b) / d;
}

/** true se o ficheiro de embeddings tem vetores utilizáveis para estes excertos. */
export function embeddingsUsable(emb: Embeddings | null, chunks: Chunk[]): emb is Embeddings {
  if (!emb || emb.dim <= 0 || emb.vectors.length === 0) return false;
  if (emb.vectors.length !== emb.ids.length) return false;
  const ids = new Set(chunks.map((c) => c.id));
  return emb.ids.every((id) => ids.has(id));
}

/** Pesquisa por semelhança de cosseno sobre os vetores pré-calculados. */
export function searchVectors(
  query: ArrayLike<number>,
  emb: Embeddings,
  chunks: Chunk[],
  topK: number,
): SearchHit[] {
  const byId = new Map(chunks.map((c) => [c.id, c]));
  const scored: SearchHit[] = [];
  emb.vectors.forEach((v, i) => {
    const chunk = byId.get(emb.ids[i]);
    if (chunk) scored.push({ chunk, score: cosine(query, v) });
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
