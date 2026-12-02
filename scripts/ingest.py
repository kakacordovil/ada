#!/usr/bin/env python3
"""Pipeline de ingestão da ADA.

Uso típico:
    python scripts/ingest.py                 # extrai + fragmenta + valida (sem embeddings)
    python scripts/ingest.py --embed         # idem + gera/atualiza embeddings
    python scripts/ingest.py --check         # só valida os ficheiros em public/data

Coloque os PDFs em documents/ (pasta ignorada pelo git). O script:
  * deteta PDFs duplicados (mesmo conteúdo) e fragmentos repetidos;
  * preserva o intervalo de páginas de cada fragmento;
  * reaproveita embeddings de fragmentos que não mudaram (hash do texto);
  * valida a coerência de knowledge.json / embeddings.json / modules.json.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from chunk import chunk_pages  # noqa: E402
from embeddings import MODEL_NAME, embed_chunks, empty_embeddings, load_existing  # noqa: E402
from extract import extract_pdf  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SCHEMA_VERSION = 1


def file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for block in iter(lambda: fh.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "documento"


def load_catalog(path: Path) -> list[dict]:
    if not path.exists():
        return []
    return json.loads(path.read_text(encoding="utf-8")).get("modules", [])


def module_for(pdf: Path, catalog: list[dict]) -> dict:
    for entry in catalog:
        if re.search(entry["match"], pdf.name):
            return entry
    stem = pdf.stem
    return {
        "id": slugify(stem),
        "code": stem,
        "title": stem,
        "short": stem,
        "category": "Sem categoria",
        "hours": None,
    }


def build(documents_dir: Path, catalog_path: Path):
    catalog = load_catalog(catalog_path)
    pdfs = sorted(documents_dir.glob("*.pdf"))
    if not pdfs:
        sys.exit(f"Nenhum PDF encontrado em {documents_dir}")

    seen_files: dict[str, str] = {}
    modules, chunks, docs = [], [], []
    seen_chunk_hashes: dict[str, str] = {}

    for pdf in pdfs:
        digest = file_sha256(pdf)
        if digest in seen_files:
            print(f"! Duplicado ignorado: {pdf.name} == {seen_files[digest]}")
            continue
        seen_files[digest] = pdf.name
        meta = module_for(pdf, catalog)
        print(f"- {pdf.name} -> {meta['id']}")
        pages = extract_pdf(pdf)
        doc_chunks = chunk_pages(pages, meta["id"])
        kept = []
        for c in doc_chunks:
            if c["hash"] in seen_chunk_hashes:
                continue  # texto repetido noutro módulo
            seen_chunk_hashes[c["hash"]] = c["id"]
            kept.append(c)
        for c in kept:
            c["module_title"] = meta["short"]
            c["category"] = meta["category"]
        chunks.extend(kept)
        docs.append(
            {
                "id": meta["id"],
                "file": pdf.name,
                "sha256": digest,
                "pages": len(pages),
                "chunks": len(kept),
            }
        )
        modules.append({**{k: v for k, v in meta.items() if k != "match"}, "pages": len(pages)})
        print(f"  {len(pages)} páginas, {len(kept)} fragmentos")

    knowledge = {
        "schema": SCHEMA_VERSION,
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "docs": docs,
        "chunks": chunks,
    }
    return knowledge, {"schema": SCHEMA_VERSION, "modules": modules}


def build_embeddings(chunks: list[dict], existing: dict | None, do_embed: bool) -> dict:
    if not do_embed:
        if existing and existing.get("vectors"):
            print("! Embeddings existentes mantidos (use --embed para os atualizar).")
            return existing
        return empty_embeddings()

    cache: dict[str, list[float]] = {}
    if existing and existing.get("trained_from") == MODEL_NAME:
        for h, v in zip(existing.get("hashes", []), existing.get("vectors", [])):
            cache[h] = v
    missing = [c for c in chunks if c["hash"] not in cache]
    print(f"Embeddings: {len(chunks) - len(missing)} reaproveitados, {len(missing)} novos")
    result = embed_chunks(missing) if missing else None
    if result:
        for h, v in zip(result["hashes"], result["vectors"]):
            cache[h] = v
        base = result
    else:
        base = existing or empty_embeddings()
    base = {**base}
    base["ids"] = [c["id"] for c in chunks]
    base["hashes"] = [c["hash"] for c in chunks]
    base["vectors"] = [cache[c["hash"]] for c in chunks]
    base["dim"] = len(base["vectors"][0]) if base["vectors"] else 0
    return base


def validate(data_dir: Path) -> list[str]:
    errors: list[str] = []

    def load(name: str):
        p = data_dir / name
        if not p.exists():
            errors.append(f"{name}: ficheiro em falta")
            return None
        try:
            return json.loads(p.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            errors.append(f"{name}: JSON inválido ({exc})")
            return None

    knowledge = load("knowledge.json")
    embeddings = load("embeddings.json")
    modules = load("modules.json")
    for name in ("glossary.json", "quizzes.json", "flashcards.json"):
        load(name)

    if knowledge:
        ids = [c.get("id") for c in knowledge.get("chunks", [])]
        if len(ids) != len(set(ids)):
            errors.append("knowledge.json: ids de fragmentos repetidos")
        module_ids = {m["id"] for m in (modules or {}).get("modules", [])}
        for c in knowledge.get("chunks", []):
            if not c.get("text", "").strip():
                errors.append(f"{c.get('id')}: texto vazio")
            ps, pe = c.get("page_start"), c.get("page_end")
            if not (isinstance(ps, int) and isinstance(pe, int) and 1 <= ps <= pe):
                errors.append(f"{c.get('id')}: intervalo de páginas inválido ({ps}-{pe})")
            if modules and c.get("doc") not in module_ids:
                errors.append(f"{c.get('id')}: módulo '{c.get('doc')}' não existe em modules.json")
        if embeddings and embeddings.get("vectors"):
            if embeddings["ids"] != ids:
                errors.append("embeddings.json: ids não coincidem com knowledge.json (execute --embed)")
            dims = {len(v) for v in embeddings["vectors"]}
            if dims != {embeddings.get("dim")}:
                errors.append(f"embeddings.json: dimensões inconsistentes {dims}")
    return errors


def main() -> None:
    ap = argparse.ArgumentParser(description="Ingestão de PDFs da ADA")
    ap.add_argument("--documents", type=Path, default=ROOT / "documents")
    ap.add_argument("--data-dir", type=Path, default=ROOT / "public" / "data")
    ap.add_argument("--catalog", type=Path, default=ROOT / "scripts" / "catalog.json")
    ap.add_argument("--embed", action="store_true", help="gerar/atualizar embeddings")
    ap.add_argument("--check", action="store_true", help="apenas validar")
    args = ap.parse_args()

    args.data_dir.mkdir(parents=True, exist_ok=True)

    if not args.check:
        knowledge, modules = build(args.documents, args.catalog)
        existing = load_existing(args.data_dir / "embeddings.json")
        embeddings = build_embeddings(knowledge["chunks"], existing, args.embed)
        write = lambda name, obj: (args.data_dir / name).write_text(  # noqa: E731
            json.dumps(obj, ensure_ascii=False, separators=(",", ":") if name == "embeddings.json" else None,
                       indent=None if name == "embeddings.json" else 1) + "\n",
            encoding="utf-8",
        )
        write("knowledge.json", knowledge)
        write("modules.json", modules)
        write("embeddings.json", embeddings)
        print(f"\nTotal: {len(knowledge['chunks'])} fragmentos, {len(modules['modules'])} módulos")
        print(
            "AVISO: public/data/ é público no GitHub Pages. Só publique texto de que tem "
            "autorização para divulgar."
        )

    errors = validate(args.data_dir)
    if errors:
        print("\nErros de validação:")
        for e in errors:
            print(f"  - {e}")
        sys.exit(1)
    print("Validação OK.")


if __name__ == "__main__":
    main()
