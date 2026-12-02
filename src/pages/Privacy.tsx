import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { usePrefs } from '../context/Prefs';

export default function Privacy() {
  const { eraseAll } = usePrefs();
  const [done, setDone] = useState(false);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-3xl font-bold">Privacidade e acessibilidade</h1>

      <h2 className="text-xl font-bold">Que dados são tratados</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Não existem contas nem registo de utilizadores.</li>
        <li>As tuas preferências de acessibilidade e o teu nível ficam guardados <strong>só neste dispositivo</strong> (LocalStorage).</li>
        <li>O histórico da conversa só é guardado se o autorizares, também só neste dispositivo.</li>
        <li>
          A pesquisa nos materiais é feita no teu navegador. Na primeira utilização da pesquisa semântica, o navegador
          descarrega um modelo de linguagem do Hugging Face, que fica em cache.
        </li>
      </ul>

      <h2 className="text-xl font-bold">Quando as perguntas saem do teu dispositivo</h2>
      <p>
        Só se aceitares respostas de IA: a tua pergunta e os excertos relevantes seguem para um serviço intermédio
        (Cloudflare Worker) e daí para a <strong>Google Gemini API</strong>. Não escrevas dados pessoais nas perguntas.
        O intermédio não guarda as perguntas; o fornecedor de IA aplica as suas próprias condições. O ditado por voz,
        quando disponível, pode ser processado pelo fornecedor do teu navegador.
      </p>

      <h2 className="text-xl font-bold">Apagar os teus dados</h2>
      <button
        className="btn btn-ghost"
        onClick={() => {
          eraseAll();
          setDone(true);
        }}
      >
        <Trash2 aria-hidden="true" size={18} /> Apagar todos os dados locais
      </button>
      <p role="status" className="min-h-6">
        {done && 'Dados locais apagados.'}
      </p>

      <h2 className="text-xl font-bold">Acessibilidade</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Objetivo: WCAG 2.2 nível AA.</li>
        <li>Navegação completa por teclado, ligação “Saltar para o conteúdo” e foco sempre visível.</li>
        <li>Menu de acessibilidade: tamanho do texto, tema claro/escuro, alto contraste e movimento reduzido.</li>
        <li>Tipo de letra Atkinson Hyperlegible, desenhado para máxima legibilidade.</li>
        <li>A informação nunca depende só da cor. Respostas podem ser ouvidas e a pergunta pode ser ditada (quando o navegador o permite).</li>
      </ul>
      <p>
        Encontraste uma barreira? Abre uma <em>issue</em> no repositório do projeto, no GitHub.
      </p>
    </div>
  );
}
