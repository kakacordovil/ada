import { describe, expect, it } from 'vitest';
import { cleanUserInput, stem, terms } from '../src/lib/text';
import { buildPayload } from '../src/services/chat';
import { formatPages, toSource } from '../src/services/search';
import type { Chunk } from '../src/types';

const chunk: Chunk = {
  id: 'cd-a-1-003',
  doc: 'cd-a-1',
  module_title: 'Pesquisa',
  section: 'Realização 1',
  page_start: 10,
  page_end: 13,
  text: 'x'.repeat(3000),
  hash: 'h',
};

describe('texto', () => {
  it('normaliza acentos, plurais e remove palavras vazias', () => {
    expect(terms('As Informações são importantes?')).toEqual(['informacao', 'importante']);
    expect(stem('imagens')).toBe('imagem');
  });

  it('limpa caracteres de controlo e limita o tamanho da pergunta', () => {
    expect(cleanUserInput('  olá\u0007   ‮mundo  ', 100)).toBe('olá mundo');
    expect(cleanUserInput('a'.repeat(1000), 600)).toHaveLength(600);
  });
});

describe('pedido ao Worker', () => {
  it('envia só os campos necessários e limita o tamanho dos excertos', () => {
    const p = buildPayload('pergunta', 'iniciante', [{ chunk, score: 0.9 }], []);
    expect(Object.keys(p).sort()).toEqual(['chunks', 'history', 'level', 'question']);
    expect(p.chunks[0].text.length).toBeLessThanOrEqual(1200);
    expect(p.chunks[0].pages).toBe('10-13');
    expect(JSON.stringify(p)).not.toContain('hash');
  });

  it('limita o histórico enviado', () => {
    const h = Array.from({ length: 30 }, (_, i) => ({ role: 'user' as const, text: `m${i}` }));
    expect(buildPayload('q', 'iniciante', [], h).history.length).toBe(8);
  });
});

describe('fontes', () => {
  it('formata páginas únicas e intervalos', () => {
    expect(formatPages({ pageStart: 5, pageEnd: 5 })).toBe('p. 5');
    expect(toSource(chunk)).toMatchObject({ moduleTitle: 'Pesquisa', pageStart: 10, pageEnd: 13 });
    expect(formatPages(toSource(chunk))).toBe('pp. 10–13');
  });
});
