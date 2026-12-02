import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { A11yMenu } from '../src/components/A11yMenu';
import { Layout } from '../src/components/Layout';
import { ChatBubble } from '../src/components/ChatBubble';
import { PrefsProvider } from '../src/context/Prefs';
import Home from '../src/pages/Home';
import Privacy from '../src/pages/Privacy';
import { Route, Routes } from 'react-router-dom';

const wrap = (ui: React.ReactNode, path = '/') => (
  <PrefsProvider>
    <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
  </PrefsProvider>
);

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-contrast');
  document.documentElement.style.fontSize = '';
});

describe('estrutura acessível', () => {
  it('tem ligação para saltar ao conteúdo, landmarks e navegação principal', () => {
    render(
      wrap(
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
          </Route>
        </Routes>,
      ),
    );
    expect(screen.getByRole('link', { name: /saltar para o conteúdo/i })).toHaveAttribute('href', '#conteudo');
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeInTheDocument();
  });

  it('a página inicial tem um único h1 e as três ações pedidas', () => {
    render(wrap(<Home />));
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('A tecnologia é para todos.');
    for (const name of ['Perguntar à ADA', 'Começar a aprender', 'Praticar conhecimentos']) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument();
    }
  });

  it('todos os botões e ligações têm nome acessível', () => {
    render(
      wrap(
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
          </Route>
        </Routes>,
      ),
    );
    for (const el of [...screen.getAllByRole('button'), ...screen.getAllByRole('link')]) {
      expect((el.textContent ?? '').trim() || el.getAttribute('aria-label')).toBeTruthy();
    }
  });
});

describe('menu de acessibilidade', () => {
  it('é um diálogo modal, fecha com Esc e aplica texto maior, alto contraste e tema escuro', () => {
    let closed = false;
    render(wrap(<A11yMenu open onClose={() => (closed = true)} />));
    expect(screen.getByRole('dialog', { name: /acessibilidade/i })).toHaveAttribute('aria-modal', 'true');

    fireEvent.click(screen.getByRole('button', { name: /aumentar texto/i }));
    expect(document.documentElement.style.fontSize).toBe('110%');

    fireEvent.click(screen.getByLabelText(/alto contraste/i));
    expect(document.documentElement.dataset.contrast).toBe('high');

    fireEvent.change(screen.getByLabelText(/aspeto/i), { target: { value: 'dark' } });
    expect(document.documentElement.dataset.theme).toBe('dark');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(closed).toBe(true);
  });
});

describe('privacidade (RGPD)', () => {
  it('apaga os dados locais da ADA e confirma ao utilizador', () => {
    localStorage.setItem('ada.history', '{"items":[]}');
    localStorage.setItem('outra.app', 'fica');
    render(wrap(<Privacy />));
    fireEvent.click(screen.getByRole('button', { name: /apagar todos os dados locais/i }));
    expect(screen.getByRole('status')).toHaveTextContent('Dados locais apagados.');
    expect(localStorage.getItem('ada.history')).toBeNull();
    expect(localStorage.getItem('outra.app')).toBe('fica');
  });
});

describe('respostas da ADA', () => {
  it('mostra as fontes (módulo, secção, página) e distingue "sem informação" por texto, não só por cor', () => {
    render(
      <ul>
        <ChatBubble
          m={{
            id: '1',
            role: 'assistant',
            text: 'Não encontrei informação suficiente.',
            kind: 'no-info',
            createdAt: 0,
            sources: [{ chunkId: 'a', doc: 'cd-a-1', moduleTitle: 'Pesquisa', section: 'Realização 1', pageStart: 4, pageEnd: 9 }],
          }}
        />
      </ul>,
    );
    expect(screen.getByText('Sem informação suficiente')).toBeInTheDocument();
    expect(screen.getByText(/Pesquisa · Realização 1 · pp\. 4–9/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /copiar/i })).toBeInTheDocument();
  });
});
