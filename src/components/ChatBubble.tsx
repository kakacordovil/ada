import { AlertTriangle, Check, Copy, FileText, Info, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { canSpeak, speak, stopSpeaking } from '../lib/speech';
import { formatPages } from '../services/search';
import type { ChatMessage } from '../types';
import { AdaAvatar } from './AdaAvatar';

const KIND_LABEL: Record<NonNullable<ChatMessage['kind']>, { text: string; icon: typeof Info } | null> = {
  ai: null,
  excerpts: { text: 'Excertos dos materiais (sem IA)', icon: FileText },
  'no-info': { text: 'Sem informação suficiente', icon: Info },
  error: { text: 'Serviço de IA indisponível', icon: AlertTriangle },
};

export function ChatBubble({ m }: { m: ChatMessage }) {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  if (m.role === 'user') {
    return (
      <li className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-4 py-3 text-brandfg">
          <p className="sr-only">Tu:</p>
          <p className="whitespace-pre-wrap break-words">{m.text}</p>
        </div>
      </li>
    );
  }

  const label = m.kind ? KIND_LABEL[m.kind] : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(m.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard indisponível */
    }
  };

  const toggleSpeak = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
    } else {
      speak(m.text);
      setSpeaking(true);
      // Fim da leitura: repor o botão
      const t = setInterval(() => {
        if (!window.speechSynthesis.speaking) {
          setSpeaking(false);
          clearInterval(t);
        }
      }, 500);
    }
  };

  return (
    <li className="flex gap-3">
      <div className="mt-1 shrink-0">
        <AdaAvatar size={36} />
      </div>
      <div className="card min-w-0 max-w-[90%] px-4 py-3">
        <p className="sr-only">ADA:</p>
        {label && (
          <p className="mb-2 flex items-center gap-2 text-sm font-bold text-muted">
            <label.icon aria-hidden="true" size={16} /> {label.text}
          </p>
        )}
        <p className="whitespace-pre-wrap break-words">{m.text}</p>

        {m.sources && m.sources.length > 0 && (
          <div className="mt-3 border-t border-line pt-3">
            <p className="mb-1 text-sm font-bold">Fontes</p>
            <ul className="space-y-1 text-sm text-muted">
              {m.sources.map((s) => (
                <li key={s.chunkId}>
                  <FileText aria-hidden="true" size={14} className="mr-1 inline" />
                  {s.moduleTitle} · {s.section} · {formatPages(s)}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn btn-ghost px-3 py-1 text-sm" onClick={copy}>
            {copied ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
            {copied ? 'Copiado' : 'Copiar'}
            <span className="sr-only"> resposta</span>
          </button>
          {canSpeak() && (
            <button className="btn btn-ghost px-3 py-1 text-sm" onClick={toggleSpeak} aria-pressed={speaking}>
              {speaking ? <VolumeX aria-hidden="true" size={16} /> : <Volume2 aria-hidden="true" size={16} />}
              {speaking ? 'Parar leitura' : 'Ouvir'}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
