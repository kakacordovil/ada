import type { Embeddings, Knowledge, Modules } from '../types';

const base = import.meta.env.BASE_URL;

async function getJson<T>(file: string): Promise<T> {
  const res = await fetch(`${base}data/${file}`);
  if (!res.ok) throw new Error(`Não foi possível carregar ${file} (${res.status}).`);
  return (await res.json()) as T;
}

let knowledgeP: Promise<Knowledge> | null = null;
let modulesP: Promise<Modules> | null = null;
let embeddingsP: Promise<Embeddings | null> | null = null;

export const loadKnowledge = () => (knowledgeP ??= getJson<Knowledge>('knowledge.json'));
export const loadModules = () => (modulesP ??= getJson<Modules>('modules.json'));
export const loadEmbeddings = () =>
  (embeddingsP ??= getJson<Embeddings>('embeddings.json').catch(() => null));
