import { CONFIG } from '../config';

type Extractor = (
  input: string,
  opts: { pooling: 'mean'; normalize: boolean },
) => Promise<{ data: Float32Array | number[] }>;

export type EmbedderState = { status: 'idle' | 'loading' | 'ready' | 'error'; progress: number };

let state: EmbedderState = { status: 'idle', progress: 0 };
let extractor: Extractor | null = null;
let promise: Promise<Extractor> | null = null;
const listeners = new Set<() => void>();

function set(next: Partial<EmbedderState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export const getEmbedderState = () => state;
export const isEmbedderReady = () => state.status === 'ready' && extractor !== null;
export function subscribeEmbedder(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * Descarrega o modelo EM SEGUNDO PLANO (não bloqueia perguntas: enquanto não estiver pronto, usa-se a pesquisa lexical).
 * Usa a versão quantizada (q8, bem mais leve) e fica em cache do navegador nas visitas seguintes.
 */
export function preloadEmbedder(): Promise<Extractor> {
  if (promise) return promise;
  set({ status: 'loading', progress: 0 });
  const files = new Map<string, { loaded: number; total: number }>();

  promise = (async () => {
    const { pipeline } = await import('@huggingface/transformers');
    const ex = (await pipeline('feature-extraction', CONFIG.embeddings.browserModel, {
      dtype: 'q8',
      progress_callback: (p: { status?: string; file?: string; loaded?: number; total?: number }) => {
        if (p.status === 'progress' && p.file && p.total) {
          files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
          let l = 0;
          let t = 0;
          files.forEach((f) => {
            l += f.loaded;
            t += f.total;
          });
          set({ progress: t ? Math.min(99, Math.round((l / t) * 100)) : 0 });
        }
      },
    })) as unknown as Extractor;
    extractor = ex;
    set({ status: 'ready', progress: 100 });
    return ex;
  })();

  promise.catch(() => {
    promise = null; // permite nova tentativa
    set({ status: 'error' });
  });
  return promise;
}

/** Vetor normalizado da pergunta, com o prefixo "query: " exigido pelo modelo E5. Só deve ser chamado com o modelo pronto. */
export async function embedQuery(text: string): Promise<number[]> {
  if (!extractor) throw new Error('Modelo ainda não carregado.');
  const out = await extractor(CONFIG.embeddings.queryPrefix + text, { pooling: 'mean', normalize: true });
  return Array.from(out.data);
}
