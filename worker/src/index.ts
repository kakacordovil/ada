/**
 * Cloudflare Worker da ADA — proxy para a Gemini API.
 *
 * Recebe a pergunta + excertos JÁ recuperados no navegador, valida, limita pedidos,
 * e chama o Gemini com a chave guardada como SECRET (nunca no frontend nem no repositório).
 */
import { buildUserMessage, SYSTEM_PROMPT } from './prompt';
import { SlidingWindowLimiter } from './ratelimit';
import { LIMITS, validateBody } from './validate';

export interface Env {
  GEMINI_API_KEY: string;
  GEMINI_MODEL?: string;
  /** Origens permitidas, separadas por vírgula. Ex.: https://kakacordovil.github.io */
  ALLOWED_ORIGINS?: string;
  /** Binding opcional de rate limiting nativo da Cloudflare. */
  RATE_LIMITER?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
}

const DEFAULT_ORIGIN = 'https://kakacordovil.github.io';
const MAX_OUTPUT_TOKENS = 500;
const limiter = new SlidingWindowLimiter(10, 60_000); // 10 pedidos/minuto/IP por isolate

function allowedOrigins(env: Env): string[] {
  return (env.ALLOWED_ORIGINS ?? DEFAULT_ORIGIN)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function cors(origin: string | null, env: Env): Record<string, string> {
  const ok = origin !== null && allowedOrigins(env).includes(origin);
  return ok
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' };
}

function json(data: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const headers = cors(origin, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: headers['Access-Control-Allow-Origin'] ? 204 : 403, headers });
    }
    if (request.method !== 'POST') return json({ error: 'Método não permitido.' }, 405, headers);
    // Só aceita pedidos vindos da origem autorizada (o CORS sozinho não impede chamadas fora do navegador).
    if (!headers['Access-Control-Allow-Origin']) return json({ error: 'Origem não autorizada.' }, 403, headers);
    if (!env.GEMINI_API_KEY) return json({ error: 'Serviço não configurado.' }, 500, headers);

    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const native = env.RATE_LIMITER ? (await env.RATE_LIMITER.limit({ key: ip })).success : true;
    if (!native || !limiter.allow(ip)) {
      return json({ error: 'Demasiados pedidos.' }, 429, { ...headers, 'Retry-After': '60' });
    }

    if (!(request.headers.get('Content-Type') ?? '').includes('application/json')) {
      return json({ error: 'Content-Type inválido.' }, 415, headers);
    }
    const declared = Number(request.headers.get('Content-Length') ?? 0);
    if (declared > LIMITS.maxBodyBytes) return json({ error: 'Pedido demasiado grande.' }, 413, headers);

    const text = await request.text();
    if (new TextEncoder().encode(text).length > LIMITS.maxBodyBytes) {
      return json({ error: 'Pedido demasiado grande.' }, 413, headers);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return json({ error: 'JSON inválido.' }, 400, headers);
    }
    const v = validateBody(parsed);
    if (!v.ok) return json({ error: v.error }, v.status, headers);

    const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
    const contents = [
      ...v.body.history.map((h) => ({
        role: h.role === 'user' ? 'user' : 'model',
        parts: [{ text: h.text }],
      })),
      { role: 'user', parts: [{ text: buildUserMessage(v.body) }] },
    ];

    let res: Response;
    try {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents,
            generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS, temperature: 0.2 },
          }),
        },
      );
    } catch {
      return json({ error: 'Falha ao contactar o fornecedor de IA.' }, 502, headers);
    }

    if (!res.ok) {
      // Não reencaminhar o corpo do erro do fornecedor (pode conter detalhes internos).
      return json({ error: 'O fornecedor de IA devolveu um erro.' }, res.status === 429 ? 429 : 502, headers);
    }

    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const answer = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim();
    if (!answer) return json({ error: 'Resposta vazia do fornecedor de IA.' }, 502, headers);

    // A IA sinaliza que os excertos não chegam: o cliente mostra "sem informação" e não lista fontes.
    if (/^\s*SEM_INFORMACAO/i.test(answer)) return json({ noInfo: true }, 200, headers);

    return json({ answer: answer.slice(0, 2500) }, 200, headers);
  },
};
