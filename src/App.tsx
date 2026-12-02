import { lazy, Suspense } from 'react';
import { HashRouter, Route, Routes, Link } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Placeholder } from './pages/Placeholder';
import About from './pages/About';
const Ask = lazy(() => import('./pages/Ask'));
import Home from './pages/Home';
const Library = lazy(() => import('./pages/Library'));
import Privacy from './pages/Privacy';

function NotFound() {
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-3 text-3xl font-bold">Página não encontrada</h1>
      <p className="mb-4">Esta página não existe.</p>
      <Link to="/" className="btn btn-primary">
        Voltar ao início
      </Link>
    </div>
  );
}

// HashRouter: funciona no GitHub Pages sem configuração de servidor (não há rewrite para /rota).
export default function App() {
  return (
    <HashRouter>
      <Suspense fallback={<p role="status" className="p-6">A carregar…</p>}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="perguntar" element={<Ask />} />
          <Route path="biblioteca" element={<Library />} />
          <Route
            path="glossario"
            element={<Placeholder title="Glossário" phase="fase 2">Definições simples dos termos digitais, com ligação às fontes da formação.</Placeholder>}
          />
          <Route
            path="exercicios"
            element={<Placeholder title="Exercícios" phase="fase 3">Exercícios de prática com correção explicada, baseados nos materiais.</Placeholder>}
          />
          <Route
            path="flashcards"
            element={<Placeholder title="Flashcards" phase="fase 3">Cartões para memorizar conceitos, com repetição espaçada.</Placeholder>}
          />
          <Route
            path="simulador"
            element={<Placeholder title="Simulador de avaliação" phase="fase 3">Simulação de avaliação com tempo e resultados por tema.</Placeholder>}
          />
          <Route
            path="progresso"
            element={<Placeholder title="O meu progresso" phase="fase 3">O teu percurso, guardado apenas neste dispositivo.</Placeholder>}
          />
          <Route path="sobre" element={<About />} />
          <Route path="privacidade" element={<Privacy />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      </Suspense>
    </HashRouter>
  );
}
