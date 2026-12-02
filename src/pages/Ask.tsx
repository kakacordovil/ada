import { Eraser, Mic, MicOff, Send, ShieldAlert } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { getEmbedderState, subscribeEmbedder } from '../services/embedder';
import { Link } from 'react-router-dom';
import { ChatBubble } from '../components/ChatBubble';
import { CONFIG, LEVELS } from '../config';
import { usePrefs } from '../context/Prefs';
import { useChat } from '../hooks/useChat';
import { canListen, listen } from '../lib/speech';

const SUGGESTIONS = [
  'Para que servem as aspas numa pesquisa?',
  'Como posso detetar enviesamentos numa notícia?',
  'O que é o texto alternativo numa imagem?',
  'Qual é a diferença entre RGB e CMYK?',
];

const QUICK_ACTIONS = [
  'Explica de forma mais simples',
  'Mostra um exemplo',
  'Resume em passos',
  'Dá-me uma dica para memorizar',
];

export default function Ask() {
  const { consent, setConsent, level, setLevel } = usePrefs();
  const { messages, busy, status, searchMode, ask, clear, canUseAi } = useChat();
  const emb = useSyncExternalStore(subscribeEmbedder, getEmbedderState);
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const stopListen = useRef<(() => void) | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, busy]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    void ask(text);
    setText('');
  };

  const toggleMic = () => {
    if (listening) {
      stopListen.current?.();
      return;
    }
    setListening(true);
    stopListen.current = listen(
      (t) => setText((prev) => `${prev} ${t}`.trim()),
      () => setListening(false),
    );
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-2 text-3xl font-bold">Perguntar à ADA</h1>
      <p className="mb-5 text-muted">
        A ADA responde com base nos materiais da formação e diz-te de onde vem a informação.
      </p>

      {/* Aviso de privacidade / modo de funcionamento */}
      {canUseAi && !consent.ai && (
        <section className="card mb-5 border-2 p-4" aria-labelledby="ai-consent">
          <h2 id="ai-consent" className="mb-1 flex items-center gap-2 text-lg font-bold">
            <ShieldAlert aria-hidden="true" /> Queres respostas geradas por IA?
          </h2>
          <p className="mb-3">
            Para escrever a resposta, a tua pergunta e os excertos encontrados são enviados a um serviço externo de
            IA (Google Gemini, através de um intermediário seguro). Não envies dados pessoais. Sem aceitar, a ADA
            mostra apenas os excertos dos materiais.{' '}
            <Link to="/privacidade">Saber mais</Link>
          </p>
          <button className="btn btn-primary" onClick={() => setConsent({ ai: true })}>
            Aceitar e usar IA
          </button>
        </section>
      )}
      {!canUseAi && (
        <p className="card mb-5 p-4" role="note">
          <strong>Modo sem IA:</strong> nesta instalação o assistente de IA não está configurado. A ADA pesquisa
          nos materiais e mostra os excertos mais relevantes, com a fonte.
        </p>
      )}
      {canUseAi && consent.ai && (
        <p className="mb-3 text-sm text-muted">
          As perguntas são enviadas a um serviço externo de IA.{' '}
          <button className="underline" onClick={() => setConsent({ ai: false })}>
            Deixar de usar IA
          </button>
        </p>
      )}

      {status === 'error' && (
        <p role="alert" className="card mb-4 border-2 p-4 text-danger">
          Não foi possível carregar a base de conhecimento. Verifica a ligação e recarrega a página.
        </p>
      )}

      <fieldset className="mb-4">
        <legend className="mb-1 font-bold">O teu nível</legend>
        <div className="flex flex-wrap gap-2">
          {LEVELS.map((l) => (
            <label
              key={l.id}
              className={`btn cursor-pointer ${level === l.id ? 'btn-primary' : 'btn-ghost'}`}
              title={l.hint}
            >
              <input
                type="radio"
                name="nivel"
                className="sr-only"
                checked={level === l.id}
                onChange={() => setLevel(l.id)}
              />
              {l.label}
            </label>
          ))}
        </div>
      </fieldset>

      {/* Conversa */}
      <div className="card mb-3 min-h-64 p-4">
        {messages.length === 0 ? (
          <div>
            <p className="mb-3 font-bold">Experimenta perguntar:</p>
            <ul className="flex flex-col gap-2">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button className="btn btn-ghost w-full justify-start text-left" onClick={() => void ask(s)} disabled={status !== 'ready' || busy}>
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ol className="flex flex-col gap-4" role="log" aria-live="polite" aria-label="Conversa com a ADA">
            {messages.map((m) => (
              <ChatBubble key={m.id} m={m} />
            ))}
          </ol>
        )}
        <div role="status" className="mt-3 text-muted">
          {busy && (
            <span>
              A pesquisar nos materiais
              <span className="typing-dot">.</span>
              <span className="typing-dot" style={{ animationDelay: '0.2s' }}>.</span>
              <span className="typing-dot" style={{ animationDelay: '0.4s' }}>.</span>
            </span>
          )}
        </div>
        <div ref={endRef} />
      </div>

      {messages.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Ações rápidas">
          {QUICK_ACTIONS.map((a) => (
            <button key={a} className="btn btn-ghost px-3 py-1 text-sm" disabled={busy} onClick={() => void ask(a, a)}>
              {a}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={submit} className="mb-4">
        <label htmlFor="pergunta" className="mb-1 block font-bold">
          A tua pergunta
        </label>
        <div className="flex gap-2">
          <textarea
            id="pergunta"
            className="card min-h-14 flex-1 resize-y px-3 py-2"
            rows={2}
            maxLength={CONFIG.limits.maxQuestionChars}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            aria-describedby="pergunta-ajuda"
          />
          <div className="flex flex-col gap-2">
            <button type="submit" className="btn btn-primary" disabled={busy || status !== 'ready' || !text.trim()}>
              <Send aria-hidden="true" size={18} /> Enviar
            </button>
            {canListen() && (
              <button type="button" className="btn btn-ghost" onClick={toggleMic} aria-pressed={listening}>
                {listening ? <MicOff aria-hidden="true" size={18} /> : <Mic aria-hidden="true" size={18} />}
                {listening ? 'Parar' : 'Falar'}
              </button>
            )}
          </div>
        </div>
        <p id="pergunta-ajuda" className="mt-1 text-sm text-muted">
          Enter envia · Shift+Enter muda de linha · máximo {CONFIG.limits.maxQuestionChars} caracteres.
          {canListen() && ' O ditado por voz pode ser processado pelo fornecedor do teu navegador.'}
        </p>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex items-start gap-3">
          <input
            id="hist"
            type="checkbox"
            className="mt-1.5 h-5 w-5 accent-[var(--accent)]"
            checked={consent.history}
            onChange={(e) => setConsent({ history: e.target.checked })}
          />
          <label htmlFor="hist" className="text-sm">
            Guardar o histórico <strong>só neste dispositivo</strong>
          </label>
        </div>
        <button className="btn btn-ghost" onClick={clear} disabled={messages.length === 0}>
          <Eraser aria-hidden="true" size={18} /> Limpar conversa
        </button>
      </div>

      <p role="status" className="mt-3 text-sm text-muted">
        {emb.status === 'loading' && `A preparar a pesquisa avançada… ${emb.progress}% (podes perguntar já; usa-se a pesquisa básica até estar pronta).`}
        {emb.status === 'error' && 'Não foi possível carregar a pesquisa avançada; a usar a pesquisa básica.'}
      </p>

      {searchMode && (
        <p className="mt-3 text-xs text-muted">
          Pesquisa: {searchMode === 'semantic' ? 'semântica (embeddings)' : 'por palavras-chave (modo básico)'}.
        </p>
      )}
    </div>
  );
}
