import { CONFIG } from '../config';
import type { Chunk, Embeddings, SearchResult, Source } from '../types';
import { buildBm25, searchBm25, type Bm25Index } from './bm25';
import { embeddingsUsable, searchVectors } from './vector';

export interface SearchDeps {
  chunks: Chunk[];
  embeddings: Embeddings | null;
  /** Função que devolve o vetor da pergunta; pode lançar erro (modelo indisponível). */
  embed?: (q: string) => Promise<number[]>;
  semanticThreshold?: number;
  lexicalThreshold?: number;
  topK?: number;
}

const bm25Cache = new WeakMap<Chunk[], Bm25Index>();

function lexical(deps: SearchDeps, query: string): SearchResult {
  let index = bm25Cache.get(deps.chunks);
  if (!index) {
    index = buildBm25(deps.chunks);
    bm25Cache.set(deps.chunks, index);
  }
  const topK = deps.topK ?? CONFIG.search.topK;
  const threshold = deps.lexicalThreshold ?? CONFIG.search.lexicalThreshold;
  const { hits, matchedTerms, queryTerms } = searchBm25(index, query, topK);

  // Perguntas com 2+ termos exigem que pelo menos 2 coincidam: uma só palavra em comum
  // (ex.: "excel" em "exportar um excel") não prova que o material responde à pergunta.
  const needed = queryTerms.length >= 2 ? 2 : CONFIG.search.minLexicalHits;
  const good = hits.filter((h, i) => h.score >= threshold && matchedTerms[i] >= needed);
  return { hits: good, mode: 'lexical', relevant: good.length > 0 };
}

/**
 * Pesquisa semântica (cosseno) quando há vetores e o modelo carrega;
 * caso contrário, pesquisa lexical BM25. Só devolve excertos acima do limiar.
 */
export async function searchKnowledge(deps: SearchDeps, query: string): Promise<SearchResult> {
  if (deps.embed && embeddingsUsable(deps.embeddings, deps.chunks)) {
    try {
      const qv = await deps.embed(query);
      const topK = deps.topK ?? CONFIG.search.topK;
      const threshold = deps.semanticThreshold ?? CONFIG.search.semanticThreshold;
      const hits = searchVectors(qv, deps.embeddings, deps.chunks, topK).filter(
        (h) => h.score >= threshold,
      );
      return { hits, mode: 'semantic', relevant: hits.length > 0 };
    } catch {
      // modelo indisponível → pesquisa lexical
    }
  }
  return lexical(deps, query);
}

export function toSource(chunk: Chunk): Source {
  return {
    chunkId: chunk.id,
    doc: chunk.doc,
    moduleTitle: chunk.module_title ?? chunk.doc,
    section: chunk.section,
    pageStart: chunk.page_start,
    pageEnd: chunk.page_end,
  };
}

export function formatPages(s: { pageStart: number; pageEnd: number }): string {
  return s.pageStart === s.pageEnd ? `p. ${s.pageStart}` : `pp. ${s.pageStart}–${s.pageEnd}`;
}
