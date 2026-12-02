import type { AskBody } from './prompt';

export const LIMITS = {
  maxBodyBytes: 24_000,
  maxQuestion: 800,
  maxChunks: 6,
  maxChunkText: 1_300,
  maxField: 200,
  maxHistory: 8,
  maxHistoryText: 1_300,
} as const;

export type Validation = { ok: true; body: AskBody } | { ok: false; status: number; error: string };

const LEVELS = new Set(['iniciante', 'intermedio', 'avancado']);
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/g;

const clean = (s: string, max: number) => s.replace(CONTROL, '').trim().slice(0, max);
const isStr = (v: unknown): v is string => typeof v === 'string';

/** Valida e normaliza o corpo do pedido. Nunca confia no que vem do cliente. */
export function validateBody(raw: unknown): Validation {
  const bad = (error: string, status = 400): Validation => ({ ok: false, status, error });
  if (typeof raw !== 'object' || raw === null) return bad('Corpo inválido.');
  const o = raw as Record<string, unknown>;

  if (!isStr(o.question) || !clean(o.question, LIMITS.maxQuestion)) return bad('Pergunta em falta.');
  if (o.question.length > LIMITS.maxQuestion * 2) return bad('Pergunta demasiado longa.', 413);
  if (!isStr(o.level) || !LEVELS.has(o.level)) return bad('Nível inválido.');
  if (!Array.isArray(o.chunks) || o.chunks.length === 0) return bad('Sem excertos.');
  if (o.chunks.length > LIMITS.maxChunks) return bad('Excertos a mais.', 413);

  const chunks: AskBody['chunks'] = [];
  for (const c of o.chunks) {
    if (typeof c !== 'object' || c === null) return bad('Excerto inválido.');
    const x = c as Record<string, unknown>;
    if (![x.id, x.module, x.section, x.pages, x.text].every(isStr)) return bad('Excerto inválido.');
    const text = clean(x.text as string, LIMITS.maxChunkText);
    if (!text) return bad('Excerto vazio.');
    chunks.push({
      id: clean(x.id as string, 40),
      module: clean(x.module as string, LIMITS.maxField),
      section: clean(x.section as string, LIMITS.maxField),
      pages: clean(x.pages as string, 20),
      text,
    });
  }

  const history: AskBody['history'] = [];
  if (o.history !== undefined) {
    if (!Array.isArray(o.history)) return bad('Histórico inválido.');
    for (const h of o.history.slice(-LIMITS.maxHistory)) {
      if (typeof h !== 'object' || h === null) return bad('Histórico inválido.');
      const x = h as Record<string, unknown>;
      if ((x.role !== 'user' && x.role !== 'assistant') || !isStr(x.text)) return bad('Histórico inválido.');
      const text = clean(x.text, LIMITS.maxHistoryText);
      if (text) history.push({ role: x.role, text });
    }
  }

  return {
    ok: true,
    body: {
      question: clean(o.question, LIMITS.maxQuestion),
      level: o.level as AskBody['level'],
      chunks,
      history,
    },
  };
}
