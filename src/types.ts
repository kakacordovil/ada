export interface Chunk {
  id: string;
  doc: string;
  module_title?: string;
  category?: string;
  section: string;
  page_start: number;
  page_end: number;
  text: string;
  hash: string;
}

export interface KnowledgeDoc {
  id: string;
  file: string;
  sha256: string;
  pages: number;
  chunks: number;
}

export interface Knowledge {
  schema: number;
  generated: string;
  docs: KnowledgeDoc[];
  chunks: Chunk[];
}

export interface ModuleInfo {
  id: string;
  title: string;
  category: string;
  hours?: number;
  [key: string]: unknown;
}

export interface Modules {
  schema: number;
  modules: ModuleInfo[];
}

export interface Embeddings {
  model: string;
  trained_from?: string;
  dim: number;
  normalized: boolean;
  passage_prefix: string;
  query_prefix: string;
  ids: string[];
  hashes: string[];
  vectors: number[][];
}

export interface Source {
  chunkId: string;
  doc: string;
  moduleTitle: string;
  section: string;
  pageStart: number;
  pageEnd: number;
}

export interface SearchHit {
  chunk: Chunk;
  /** Pontuação normalizada 0–1 (cosseno ou BM25 normalizado). */
  score: number;
}

export type SearchMode = 'semantic' | 'lexical';

export interface SearchResult {
  hits: SearchHit[];
  mode: SearchMode;
  /** true se há pelo menos um excerto acima do limiar. */
  relevant: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: Source[];
  /** 'ai' = resposta gerada; 'excerpts' = só excertos (sem IA); 'no-info' = sem informação; 'error'. */
  kind?: 'ai' | 'excerpts' | 'no-info' | 'error';
  createdAt: number;
}
