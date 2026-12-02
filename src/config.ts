/**
 * Configuração central da ADA.
 * Os valores do modelo de embeddings TÊM de coincidir com scripts/embeddings.py.
 */
export const CONFIG = {
  appName: 'ADA — Autonomia Digital Adaptada',
  slogan: 'Tecnologia para todos. Aprendizagem ao teu ritmo.',
  repoUrl: 'https://github.com/kakacordovil/ada',

  /** URL do Cloudflare Worker (sem segredos). Vazio = modo "só excertos", sem IA externa. */
  workerUrl: (import.meta.env.VITE_WORKER_URL as string | undefined)?.trim() ?? '',

  embeddings: {
    browserModel: 'Xenova/multilingual-e5-small',
    queryPrefix: 'query: ',
    passagePrefix: 'passage: ',
  },

  search: {
    /** Quantos excertos recuperar. */
    topK: 4,
    /** Semelhança de cosseno mínima (0–1) para considerar um excerto relevante. Configurável. */
    semanticThreshold: 0.8,
    /** Pontuação BM25 normalizada mínima (0–1) no modo lexical. */
    lexicalThreshold: 0.15,
    /** Nº mínimo de termos da pergunta que têm de aparecer no excerto (modo lexical). */
    minLexicalHits: 1,
  },

  limits: {
    maxQuestionChars: 600,
    maxChunkCharsSent: 1200,
    maxHistoryTurns: 4,
  },

  storageKeys: {
    a11y: 'ada.a11y',
    consent: 'ada.consent',
    history: 'ada.history',
    level: 'ada.level',
  },
} as const;

export const NO_INFO_MESSAGE =
  'Não encontrei informação suficiente nos materiais da formação para responder a esta pergunta com segurança. ' +
  'Podes reformular a pergunta, usar outras palavras ou consultar a Biblioteca digital.';

export type Level = 'iniciante' | 'intermedio' | 'avancado';

export const LEVELS: { id: Level; label: string; hint: string }[] = [
  { id: 'iniciante', label: 'Iniciante', hint: 'Passos simples, sem termos técnicos.' },
  { id: 'intermedio', label: 'Intermédio', hint: 'Explicação equilibrada com exemplos.' },
  { id: 'avancado', label: 'Avançado', hint: 'Mais detalhe e vocabulário técnico.' },
];
