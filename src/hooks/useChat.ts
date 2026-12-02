import { useCallback, useEffect, useRef, useState } from 'react';
import { CONFIG, NO_INFO_MESSAGE } from '../config';
import { usePrefs } from '../context/Prefs';
import { cleanUserInput } from '../lib/text';
import { readJson, remove, writeJson } from '../lib/storage';
import { askWorker, buildPayload, ChatError } from '../services/chat';
import { embedQuery, isEmbedderReady, preloadEmbedder } from '../services/embedder';
import { embeddingsUsable } from '../services/vector';
import { loadEmbeddings, loadKnowledge } from '../services/knowledge';
import { searchKnowledge, toSource } from '../services/search';
import type { ChatMessage, Chunk, Embeddings } from '../types';

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

type Status = 'loading' | 'ready' | 'error';

function excerptsText(hits: { chunk: Chunk }[]): string {
  const lines = hits.slice(0, 2).map(({ chunk }) => {
    // Os PDFs são diapositivos: as quebras de linha são ruído, por isso juntamos o texto.
    const flat = chunk.text.replace(/\s+/g, ' ').trim();
    const t = flat.length > 380 ? `${flat.slice(0, 380).trimEnd()}…` : flat;
    return `• ${t}`;
  });
  return `Encontrei estes excertos nos materiais da formação:\n\n${lines.join('\n\n')}`;
}

export function useChat() {
  const { consent, level } = usePrefs();
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    readJson<{ items: ChatMessage[] }>(CONFIG.storageKeys.history, { items: [] }).items ?? [],
  );
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>('loading');
  const [searchMode, setSearchMode] = useState<'semantic' | 'lexical' | null>(null);
  const data = useRef<{ chunks: Chunk[]; embeddings: Embeddings | null } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const lastQuestion = useRef('');
  // Respostas repetidas na mesma sessão não voltam a chamar a IA (mais rápido e poupa quota).
  const cache = useRef(new Map<string, string>());

  useEffect(() => {
    let alive = true;
    Promise.all([loadKnowledge(), loadEmbeddings()])
      .then(([k, e]) => {
        if (!alive) return;
        data.current = { chunks: k.chunks, embeddings: e };
        setStatus('ready');
        // Só vale a pena descarregar o modelo se existirem vetores; corre em segundo plano.
        if (embeddingsUsable(e, k.chunks)) void preloadEmbedder().catch(() => undefined);
      })
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
      abort.current?.abort();
    };
  }, []);

  // Histórico só é guardado com consentimento explícito.
  useEffect(() => {
    if (consent.history) writeJson(CONFIG.storageKeys.history, { items: messages.slice(-60) });
  }, [messages, consent.history]);

  const push = (m: Omit<ChatMessage, 'id' | 'createdAt'>) =>
    setMessages((prev) => [...prev, { ...m, id: uid(), createdAt: Date.now() }]);

  /**
   * @param text      o que o utilizador escreveu
   * @param instruction ação rápida opcional (ex.: "Explica de forma mais simples") aplicada à última pergunta
   */
  const ask = useCallback(
    async (text: string, instruction?: string) => {
      const cleaned = cleanUserInput(text, CONFIG.limits.maxQuestionChars);
      if (!cleaned || busy || !data.current) return;
      const searchText = instruction ? lastQuestion.current || cleaned : cleaned;
      if (!instruction) lastQuestion.current = cleaned;

      push({ role: 'user', text: instruction ? instruction : cleaned });
      setBusy(true);
      abort.current = new AbortController();

      try {
        const result = await searchKnowledge(
          {
            chunks: data.current.chunks,
            embeddings: data.current.embeddings,
            // Sem modelo pronto, não esperar: pesquisa lexical imediata.
            embed: isEmbedderReady() ? embedQuery : undefined,
          },
          searchText,
        );
        setSearchMode(result.mode);

        // Abaixo do limiar: resposta honesta, SEM chamar a IA.
        if (!result.relevant) {
          push({ role: 'assistant', text: NO_INFO_MESSAGE, kind: 'no-info' });
          return;
        }

        const sources = result.hits.map((h) => toSource(h.chunk));

        const cacheKey = `${level}|${instruction ?? ''}|${searchText.toLowerCase()}`;
        const cached = cache.current.get(cacheKey);
        if (cached) {
          push({ role: 'assistant', text: cached, sources, kind: 'ai' });
          return;
        }

        if (CONFIG.workerUrl && consent.ai) {
          const history = messages
            .filter((m) => m.kind !== 'error' && m.kind !== 'no-info')
            .map((m) => ({ role: m.role, text: m.text }));
          const question = instruction ? `${instruction}. Pergunta: ${searchText}` : cleaned;
          try {
            const answer = await askWorker(
              buildPayload(question.slice(0, CONFIG.limits.maxQuestionChars + 120), level, result.hits, history),
              abort.current.signal,
            );
            if (answer === null) {
              // A IA disse que os excertos não respondem: não mostrar fontes enganadoras.
              push({ role: 'assistant', text: NO_INFO_MESSAGE, kind: 'no-info' });
              return;
            }
            cache.current.set(cacheKey, answer);
            push({ role: 'assistant', text: answer, sources, kind: 'ai' });
            return;
          } catch (e) {
            if ((e as Error).name === 'AbortError') return;
            const msg = e instanceof ChatError ? e.message : 'Ocorreu um erro inesperado.';
            // Falha da IA: continuar a ser útil com os excertos encontrados.
            push({
              role: 'assistant',
              text: `${msg} Mostro em vez disso os excertos mais relevantes.\n\n${excerptsText(result.hits)}`,
              sources,
              kind: 'error',
            });
            return;
          }
        }

        push({ role: 'assistant', text: excerptsText(result.hits), sources, kind: 'excerpts' });
      } finally {
        setBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [busy, consent.ai, level, messages],
  );

  const clear = useCallback(() => {
    abort.current?.abort();
    setMessages([]);
    remove(CONFIG.storageKeys.history);
    lastQuestion.current = '';
  }, []);

  return { messages, busy, status, searchMode, ask, clear, canUseAi: Boolean(CONFIG.workerUrl) };
}
