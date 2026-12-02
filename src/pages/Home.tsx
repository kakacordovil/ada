import { BookOpen, Dumbbell, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AdaAvatar } from '../components/AdaAvatar';
import { CONFIG } from '../config';

const ACTIONS = [
  { to: '/perguntar', label: 'Perguntar à ADA', text: 'Tira dúvidas e vê de onde vem a resposta.', icon: MessageCircle, cls: 'btn-primary' },
  { to: '/biblioteca', label: 'Começar a aprender', text: 'Explora os módulos da formação.', icon: BookOpen, cls: 'btn-accent' },
  { to: '/exercicios', label: 'Praticar conhecimentos', text: 'Exercícios para treinar ao teu ritmo.', icon: Dumbbell, cls: 'btn-ghost' },
];

export default function Home() {
  return (
    <div>
      <section className="mb-10 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
        <AdaAvatar size={88} />
        <div>
          <h1 className="text-4xl font-bold sm:text-5xl">A tecnologia é para todos.</h1>
          <p className="mt-3 max-w-2xl text-xl text-muted">{CONFIG.slogan}</p>
        </div>
      </section>

      <ul className="grid gap-4 md:grid-cols-3">
        {ACTIONS.map(({ to, label, text, icon: Icon, cls }) => (
          <li key={to} className="card flex flex-col gap-3 p-5">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Icon aria-hidden="true" /> {label}
            </h2>
            <p className="flex-1 text-muted">{text}</p>
            <Link to={to} className={`btn ${cls}`}>
              {label}
            </Link>
          </li>
        ))}
      </ul>

      <section className="card mt-10 p-5" aria-labelledby="como">
        <h2 id="como" className="mb-2 text-xl font-bold">
          Como funciona
        </h2>
        <p>
          A ADA é um projeto de código aberto. Quando fazes uma pergunta, procura nos materiais da formação, mostra-te
          as fontes (módulo, secção e página) e, se não encontrar informação suficiente, diz-to com honestidade em vez
          de inventar.
        </p>
      </section>
    </div>
  );
}
