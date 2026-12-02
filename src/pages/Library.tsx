import { useEffect, useState } from 'react';
import { formatPages } from '../services/search';
import { loadKnowledge, loadModules } from '../services/knowledge';
import type { Knowledge, Modules } from '../types';

export default function Library() {
  const [data, setData] = useState<{ k: Knowledge; m: Modules } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    Promise.all([loadKnowledge(), loadModules()])
      .then(([k, m]) => setData({ k, m }))
      .catch(() => setError(true));
  }, []);

  return (
    <div>
      <h1 className="mb-2 text-3xl font-bold">Biblioteca digital</h1>
      <p className="mb-6 text-muted">Os módulos da formação e as secções que a ADA consegue consultar.</p>

      {error && <p role="alert" className="text-danger">Não foi possível carregar a biblioteca.</p>}
      {!data && !error && <p role="status">A carregar…</p>}

      {data && (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.m.modules.map((mod) => {
            const chunks = data.k.chunks.filter((c) => c.doc === mod.id);
            const sections = new Map<string, { start: number; end: number }>();
            for (const c of chunks) {
              const s = sections.get(c.section);
              sections.set(c.section, {
                start: Math.min(s?.start ?? c.page_start, c.page_start),
                end: Math.max(s?.end ?? c.page_end, c.page_end),
              });
            }
            return (
              <li key={mod.id} className="card p-5">
                <p className="text-sm font-bold text-muted">{mod.category}</p>
                <h2 className="mb-1 text-xl font-bold">{mod.title}</h2>
                {mod.hours ? <p className="mb-3 text-sm text-muted">{mod.hours} horas de formação</p> : null}
                <h3 className="mb-1 font-bold">Secções</h3>
                <ul className="space-y-1 text-sm">
                  {[...sections.entries()].map(([name, p]) => (
                    <li key={name}>
                      {name} <span className="text-muted">· {formatPages({ pageStart: p.start, pageEnd: p.end })}</span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
