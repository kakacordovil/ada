import { Accessibility, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { usePrefs } from '../context/Prefs';

export function A11yMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { a11y, setA11y, resetA11y } = usePrefs();
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      // Prender o foco dentro do painel
      if (e.key === 'Tab' && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>('button, select, input, a[href]');
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const step = (d: number) => setA11y({ textScale: Math.min(200, Math.max(80, a11y.textScale + d)) });

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="a11y-title"
        className="card h-full w-full max-w-sm overflow-y-auto rounded-none p-5 shadow-xl sm:rounded-l-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="a11y-title" className="flex items-center gap-2 text-xl font-bold">
            <Accessibility aria-hidden="true" /> Acessibilidade
          </h2>
          <button ref={closeBtn} className="btn btn-ghost" onClick={onClose} aria-label="Fechar menu de acessibilidade">
            <X aria-hidden="true" />
          </button>
        </div>

        <fieldset className="mb-5">
          <legend className="mb-2 font-bold">Tamanho do texto: {a11y.textScale}%</legend>
          <div className="flex items-center gap-2">
            <button className="btn btn-ghost" onClick={() => step(-10)} aria-label="Diminuir texto" disabled={a11y.textScale <= 80}>
              <Minus aria-hidden="true" />
            </button>
            <button className="btn btn-ghost" onClick={() => step(10)} aria-label="Aumentar texto" disabled={a11y.textScale >= 200}>
              <Plus aria-hidden="true" />
            </button>
            <button className="btn btn-ghost" onClick={() => setA11y({ textScale: 100 })}>
              Normal
            </button>
          </div>
        </fieldset>

        <div className="mb-5">
          <label htmlFor="theme" className="mb-2 block font-bold">
            Aspeto
          </label>
          <select
            id="theme"
            className="card w-full px-3 py-2"
            value={a11y.theme}
            onChange={(e) => setA11y({ theme: e.target.value as 'auto' | 'light' | 'dark' })}
          >
            <option value="auto">Automático (do dispositivo)</option>
            <option value="light">Claro</option>
            <option value="dark">Escuro</option>
          </select>
        </div>

        <div className="mb-3 flex items-start gap-3">
          <input
            id="contrast"
            type="checkbox"
            className="mt-1.5 h-5 w-5 accent-[var(--accent)]"
            checked={a11y.contrast}
            onChange={(e) => setA11y({ contrast: e.target.checked })}
          />
          <label htmlFor="contrast">
            <span className="font-bold">Alto contraste</span>
            <span className="block text-sm text-muted">Preto e branco com bordas mais fortes.</span>
          </label>
        </div>

        <div className="mb-6 flex items-start gap-3">
          <input
            id="motion"
            type="checkbox"
            className="mt-1.5 h-5 w-5 accent-[var(--accent)]"
            checked={a11y.reduceMotion}
            onChange={(e) => setA11y({ reduceMotion: e.target.checked })}
          />
          <label htmlFor="motion">
            <span className="font-bold">Reduzir movimento</span>
            <span className="block text-sm text-muted">Remove animações e transições.</span>
          </label>
        </div>

        <button className="btn btn-ghost w-full" onClick={resetA11y}>
          <RotateCcw aria-hidden="true" size={18} /> Repor predefinições
        </button>
        <p className="mt-4 text-sm text-muted">
          Estas definições ficam apenas neste dispositivo. Também podes navegar só com o teclado: usa Tab, Shift+Tab, Enter e Esc.
        </p>
      </div>
    </div>
  );
}
