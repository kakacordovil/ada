import { CONFIG } from '../config';

export default function About() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-3xl font-bold">Sobre o projeto</h1>
      <p>
        <strong>ADA — Autonomia Digital Adaptada</strong> é uma plataforma educativa de código aberto para ajudar
        pessoas de qualquer idade a ganhar autonomia no mundo digital, ao seu ritmo.
      </p>
      <h2 className="text-xl font-bold">Como a ADA responde</h2>
      <ol className="list-decimal space-y-1 pl-6">
        <li>Os PDFs da formação são processados e divididos em excertos, cada um com módulo, secção e página.</li>
        <li>Quando perguntas algo, a ADA procura os excertos mais parecidos com a pergunta.</li>
        <li>Se nenhum for suficientemente relevante, diz que não tem informação suficiente.</li>
        <li>Se houver excertos relevantes, mostra-os com as fontes e, se aceitares, pede a uma IA que escreva a resposta apenas com base neles.</li>
      </ol>
      <h2 className="text-xl font-bold">Limitações</h2>
      <p>
        A ADA pode errar. Confirma sempre nas fontes indicadas. Não substitui o formador nem aconselhamento
        profissional.
      </p>
      <p>
        <a href={CONFIG.repoUrl} target="_blank" rel="noopener noreferrer">
          Ver o código no GitHub<span className="sr-only"> (abre num novo separador)</span>
        </a>
        . Licença MIT.
      </p>
    </div>
  );
}
