"""Geração de embeddings.

IMPORTANTE: o modelo, o prefixo e a normalização têm de ser IGUAIS aos usados
no browser (src/config.ts). Se alterar um, altere o outro e regenere tudo.
"""
from __future__ import annotations

import json
from pathlib import Path

MODEL_NAME = "intfloat/multilingual-e5-small"  # 384 dimensões, multilingue (inclui PT)
BROWSER_MODEL = "Xenova/multilingual-e5-small"  # mesma arquitetura/pesos em ONNX
PASSAGE_PREFIX = "passage: "
QUERY_PREFIX = "query: "
DECIMALS = 4


def embed_chunks(chunks: list[dict]) -> dict:
    # Importado aqui para que o resto do pipeline funcione sem sentence-transformers.
    from sentence_transformers import SentenceTransformer

    model = SentenceTransformer(MODEL_NAME)
    texts = [PASSAGE_PREFIX + c["text"] for c in chunks]
    vectors = model.encode(texts, normalize_embeddings=True, show_progress_bar=True)
    return {
        "model": BROWSER_MODEL,
        "trained_from": MODEL_NAME,
        "dim": int(vectors.shape[1]),
        "normalized": True,
        "passage_prefix": PASSAGE_PREFIX,
        "query_prefix": QUERY_PREFIX,
        "ids": [c["id"] for c in chunks],
        "hashes": [c["hash"] for c in chunks],
        "vectors": [[round(float(x), DECIMALS) for x in v] for v in vectors],
    }


def empty_embeddings() -> dict:
    """Ficheiro válido sem vetores: a aplicação usa pesquisa lexical (BM25)."""
    return {
        "model": BROWSER_MODEL,
        "trained_from": MODEL_NAME,
        "dim": 0,
        "normalized": True,
        "passage_prefix": PASSAGE_PREFIX,
        "query_prefix": QUERY_PREFIX,
        "ids": [],
        "hashes": [],
        "vectors": [],
    }


def load_existing(path: Path) -> dict | None:
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return None
