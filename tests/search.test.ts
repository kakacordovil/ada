import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cosine, embeddingsUsable, searchVectors } from '../src/services/vector';
import { searchKnowledge } from '../src/services/search';
import type { Chunk, Embeddings, Knowledge } from '../src/types';

const root = join(__dirname, '..');
const knowledge: Knowledge = JSON.parse(readFileSync(join(root, 'public/data/knowledge.json'), 'utf8'));
const evalSet: { questions: { q: string; expect: string[]; knownLexicalMiss?: boolean }[] } = JSON.parse(
  readFileSync(join(__dirname, 'rag-eval/questions.json'), 'utf8'),
);

const mk = (id: string, text: string): Chunk => ({
  id,
  doc: 'd',
  section: 's',
  page_start: 1,
  page_end: 1,
  text,
  hash: id,
});

describe('vetores e cosseno', () => {
  it('cosseno de vetores iguais é 1 e de ortogonais é 0', () => {
    expect(cosine([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosine([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosine([0, 0], [1, 0])).toBe(0);
  });

  it('ordena por semelhança e respeita o limiar semântico', async () => {
    const chunks = [mk('a', 'x'), mk('b', 'y'), mk('c', 'z')];
    const emb: Embeddings = {
      model: 'm',
      dim: 2,
      normalized: true,
      passage_prefix: '',
      query_prefix: '',
      ids: ['a', 'b', 'c'],
      hashes: ['a', 'b', 'c'],
      vectors: [
        [1, 0],
        [0.9, 0.436],
        [0, 1],
      ],
    };
    expect(embeddingsUsable(emb, chunks)).toBe(true);
    expect(searchVectors([1, 0], emb, chunks, 3).map((h) => h.chunk.id)).toEqual(['a', 'b', 'c']);

    const res = await searchKnowledge(
      { chunks, embeddings: emb, embed: async () => [1, 0], semanticThreshold: 0.8 },
      'qualquer',
    );
    expect(res.mode).toBe('semantic');
    expect(res.hits.map((h) => h.chunk.id)).toEqual(['a', 'b']);

    const none = await searchKnowledge(
      { chunks, embeddings: emb, embed: async () => [0.6, -0.8], semanticThreshold: 0.8 },
      'qualquer',
    );
    expect(none.relevant).toBe(false);
  });

  it('cai para pesquisa lexical se o modelo falhar ou não houver vetores', async () => {
    const chunks = [mk('a', 'As aspas permitem pesquisar uma expressão exata')];
    const failing = await searchKnowledge(
      {
        chunks,
        embeddings: { model: 'm', dim: 1, normalized: true, passage_prefix: '', query_prefix: '', ids: ['a'], hashes: ['a'], vectors: [[1]] },
        embed: async () => {
          throw new Error('sem modelo');
        },
      },
      'aspas expressão exata',
    );
    expect(failing.mode).toBe('lexical');
    expect(failing.relevant).toBe(true);

    const empty = await searchKnowledge({ chunks, embeddings: null }, 'aspas expressão exata');
    expect(empty.mode).toBe('lexical');
  });

  it('rejeita embeddings que não correspondem aos excertos', () => {
    const chunks = [mk('a', 'x')];
    const emb = { model: 'm', dim: 1, normalized: true, passage_prefix: '', query_prefix: '', ids: ['zzz'], hashes: ['h'], vectors: [[1]] };
    expect(embeddingsUsable(emb, chunks)).toBe(false);
  });
});

describe('avaliação RAG (pesquisa lexical sobre os PDFs reais)', () => {
  const deps = { chunks: knowledge.chunks, embeddings: null };
  const answerable = evalSet.questions.filter((x) => x.expect.length > 0);
  const unanswerable = evalSet.questions.filter((x) => x.expect.length === 0 && !x.knownLexicalMiss);

  it.each(answerable.map((x) => [x.q, x.expect] as const))('encontra a fonte para: %s', async (q, expected) => {
    const res = await searchKnowledge(deps, q);
    const ids = res.hits.map((h) => h.chunk.id);
    expect(res.relevant, `sem resultados para "${q}"`).toBe(true);
    expect(ids.some((id) => expected.includes(id)), `obtido ${ids.join(', ')}`).toBe(true);
  });

  it.each(unanswerable.map((x) => [x.q] as const))('não inventa fontes para: %s', async (q) => {
    const res = await searchKnowledge(deps, q);
    expect(res.relevant).toBe(false);
  });

  it('regista taxas globais (recall@4 e rejeição correta)', async () => {
    let hit = 0;
    for (const x of answerable) {
      const r = await searchKnowledge(deps, x.q);
      if (r.hits.some((h) => x.expect.includes(h.chunk.id))) hit++;
    }
    let rejected = 0;
    for (const x of unanswerable) if (!(await searchKnowledge(deps, x.q)).relevant) rejected++;
    console.log(`RAG lexical: recall@4 ${hit}/${answerable.length}, rejeições corretas ${rejected}/${unanswerable.length}`);
    expect(hit / answerable.length).toBeGreaterThanOrEqual(0.8);
    expect(rejected).toBe(unanswerable.length);
  });
});

describe('integridade dos dados publicados', () => {
  it('ids únicos e intervalos de páginas válidos', () => {
    const ids = new Set(knowledge.chunks.map((c) => c.id));
    expect(ids.size).toBe(knowledge.chunks.length);
    for (const c of knowledge.chunks) {
      expect(c.page_start).toBeGreaterThan(0);
      expect(c.page_end).toBeGreaterThanOrEqual(c.page_start);
      expect(c.text.length).toBeGreaterThan(0);
    }
  });
});
