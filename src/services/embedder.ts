import { CONFIG } from '../config';

type Extractor = (
  input: string,
  opts: { pooling: 'mean'; normalize: boolean },
) => Promise<{ data: Float32Array | number[] }>;

let extractorPromise: Promise<Extractor> | null = null;

/**
 * Carrega o modelo de embeddings no navegador (Transformers.js, carregado só quando preciso).
 * O modelo é descarregado do Hugging Face na primeira utilização e fica em cache do navegador.
 * Lança erro se falhar (o chamador cai para a pesquisa lexical).
 */
export function loadEmbedder(): Promise<Extractor> {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      const { pipeline } = await import('@huggingface/transformers');
      const extractor = await pipeline('feature-extraction', CONFIG.embeddings.browserModel);
      return extractor as unknown as Extractor;
    })();
    // Se falhar, permite nova tentativa mais tarde.
    extractorPromise.catch(() => {
      extractorPromise = null;
    });
  }
  return extractorPromise;
}

/** Vetor normalizado da pergunta, com o prefixo "query: " exigido pelo modelo E5. */
export async function embedQuery(text: string): Promise<number[]> {
  const extractor = await loadEmbedder();
  const out = await extractor(CONFIG.embeddings.queryPrefix + text, {
    pooling: 'mean',
    normalize: true,
  });
  return Array.from(out.data);
}
