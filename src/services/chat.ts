import { CONFIG, type Level } from '../config';
import type { SearchHit } from '../types';

export interface AskPayload {
  question: string;
  level: Level;
  chunks: { id: string; module: string; section: string; pages: string; text: string }[];
  history: { role: 'user' | 'assistant'; text: string }[];
}

export class ChatError extends Error {
  constructor(
    message: string,
    public code: 'not-configured' | 'rate-limited' | 'network' | 'server' | 'bad-request',
  ) {
    super(message);
  }
}

export function buildPayload(
  question: string,
  level: Level,
  hits: SearchHit[],
  history: AskPayload['history'],
): AskPayload {
  return {
    question,
    level,
    chunks: hits.map(({ chunk }) => ({
      id: chunk.id,
      module: chunk.module_title ?? chunk.doc,
      section: chunk.section,
      pages:
        chunk.page_start === chunk.page_end
          ? `${chunk.page_start}`
          : `${chunk.page_start}-${chunk.page_end}`,
      text: chunk.text.slice(0, CONFIG.limits.maxChunkCharsSent),
    })),
    history: history.slice(-CONFIG.limits.maxHistoryTurns * 2).map((m) => ({
      role: m.role,
      text: m.text.slice(0, CONFIG.limits.maxChunkCharsSent),
    })),
  };
}

/** Envia a pergunta + excertos já recuperados ao Worker, que chama o Gemini. */
/** Devolve o texto da resposta, ou null se a IA concluiu que os excertos não chegam para responder. */
export async function askWorker(payload: AskPayload, signal?: AbortSignal): Promise<string | null> {
  if (!CONFIG.workerUrl) throw new ChatError('Assistente de IA não configurado.', 'not-configured');

  let res: Response;
  try {
    res = await fetch(CONFIG.workerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ChatError('Sem ligação ao serviço de IA.', 'network');
  }

  if (res.status === 429) throw new ChatError('Demasiados pedidos. Tenta de novo daqui a pouco.', 'rate-limited');
  if (res.status === 400 || res.status === 413) throw new ChatError('Pedido inválido.', 'bad-request');
  if (!res.ok) throw new ChatError('O serviço de IA não está disponível agora.', 'server');

  const data = (await res.json()) as { answer?: unknown; noInfo?: unknown };
  if (data.noInfo === true) return null;
  if (typeof data.answer !== 'string' || !data.answer.trim()) {
    throw new ChatError('Resposta vazia do serviço de IA.', 'server');
  }
  return data.answer;
}
