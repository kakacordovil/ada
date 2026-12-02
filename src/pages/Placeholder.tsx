import { Construction } from 'lucide-react';
import { Link } from 'react-router-dom';

/** Página ainda não implementada (planeada para as fases 2–4). Não contém conteúdo inventado. */
export function Placeholder({ title, phase, children }: { title: string; phase: string; children: string }) {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-3 text-3xl font-bold">{title}</h1>
      <div className="card p-5" role="note">
        <p className="mb-2 flex items-center gap-2 font-bold">
          <Construction aria-hidden="true" /> Em desenvolvimento ({phase})
        </p>
        <p className="mb-4">{children}</p>
        <Link to="/perguntar" className="btn btn-primary">
          Perguntar à ADA
        </Link>
      </div>
    </div>
  );
}
