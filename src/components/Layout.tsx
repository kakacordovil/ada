import {
  Accessibility,
  BookOpen,
  BookText,
  ClipboardCheck,
  Dumbbell,
  Home,
  Layers,
  LineChart,
  Menu,
  MessageCircle,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { CONFIG } from '../config';
import { A11yMenu } from './A11yMenu';
import { AdaAvatar } from './AdaAvatar';

const NAV = [
  { to: '/', label: 'Início', icon: Home, end: true },
  { to: '/perguntar', label: 'Perguntar à ADA', icon: MessageCircle },
  { to: '/biblioteca', label: 'Biblioteca digital', icon: BookOpen },
  { to: '/glossario', label: 'Glossário', icon: BookText },
  { to: '/exercicios', label: 'Exercícios', icon: Dumbbell },
  { to: '/flashcards', label: 'Flashcards', icon: Layers },
  { to: '/simulador', label: 'Simulador de avaliação', icon: ClipboardCheck },
  { to: '/progresso', label: 'O meu progresso', icon: LineChart },
];

export function Layout() {
  const [a11yOpen, setA11yOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);

  // A cada mudança de página: fechar menu, levar o foco ao conteúdo e atualizar o título (leitores de ecrã).
  useEffect(() => {
    setNavOpen(false);
    const h1 = main.current?.querySelector('h1');
    const label = h1?.textContent?.trim();
    document.title = label && pathname !== '/' ? `${label} — ADA` : 'ADA — Autonomia Digital Adaptada';
    main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a className="skip-link" href="#conteudo" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>
        Saltar para o conteúdo
      </a>

      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-3 no-underline" aria-label="ADA — página inicial">
            <AdaAvatar size={44} />
            <span className="leading-tight text-fg">
              <span className="block text-xl font-bold">ADA</span>
              <span className="hidden text-sm text-muted sm:block">Autonomia Digital Adaptada</span>
            </span>
          </Link>

          <div className="ml-auto flex items-center gap-2">
            <button className="btn btn-ghost" onClick={() => setA11yOpen(true)} aria-haspopup="dialog">
              <Accessibility aria-hidden="true" size={20} />
              <span className="hidden sm:inline">Acessibilidade</span>
              <span className="sr-only sm:hidden">Acessibilidade</span>
            </button>
            <button
              className="btn btn-ghost lg:hidden"
              onClick={() => setNavOpen((o) => !o)}
              aria-expanded={navOpen}
              aria-controls="menu-principal"
            >
              {navOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
              <span>Menu</span>
            </button>
          </div>
        </div>

        <nav
          id="menu-principal"
          aria-label="Principal"
          className={`${navOpen ? 'block' : 'hidden'} border-t border-line lg:block`}
        >
          <ul className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-2 lg:flex-row lg:flex-wrap">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 font-bold no-underline ${
                      isActive ? 'bg-brand text-brandfg' : 'text-fg hover:bg-surface2'
                    }`
                  }
                >
                  <Icon aria-hidden="true" size={18} />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main id="conteudo" ref={main} tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-5 text-sm text-muted">
          <p className="font-bold text-fg">{CONFIG.slogan}</p>
          <Link to="/sobre">Sobre o projeto</Link>
          <Link to="/privacidade">Privacidade e acessibilidade</Link>
          <a href={CONFIG.repoUrl} target="_blank" rel="noopener noreferrer">
            Código aberto (GitHub)<span className="sr-only"> — abre num novo separador</span>
          </a>
        </div>
      </footer>

      <A11yMenu open={a11yOpen} onClose={() => setA11yOpen(false)} />
    </div>
  );
}
