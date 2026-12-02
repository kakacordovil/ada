"""Divisão de páginas em fragmentos semanticamente coerentes.

Os PDFs desta formação são apresentações: cada página é uma ideia curta.
Estratégia: agrupar páginas consecutivas da mesma secção até ~MAX_CHARS,
nunca atravessando o início de uma nova sessão/realização, e guardar o
intervalo de páginas de cada fragmento para citar a fonte.
"""
from __future__ import annotations

import hashlib
import re

MAX_CHARS = 900
MIN_CHARS = 250

# Cabeçalhos que iniciam uma nova secção (ex.: "SESSÃO 3", "REALIZAÇÃO 2").
_SECTION_RE = re.compile(
    r"^\s*(SESS[ÃA]O\s*\d+|REALIZA[ÇC][ÃA]O\s*\d+|B[ÓO]NUS FORMATIVO)\s*$",
    re.IGNORECASE,
)
_SENTENCE_SPLIT = re.compile(r"(?<=[.!?])\s+")


def _section_label(text: str) -> str | None:
    # O cabeçalho de secção é sempre a primeira linha da página (ou da página seguinte à capa).
    match = _SECTION_RE.match(text.split("\n", 1)[0])
    if not match:
        return None
    label = re.sub(r"\s+", " ", match.group(1)).strip()
    return label.title()


def _split_long(text: str) -> list[str]:
    """Parte um texto muito longo por frases, respeitando MAX_CHARS."""
    parts, current = [], ""
    for sentence in _SENTENCE_SPLIT.split(text):
        if current and len(current) + len(sentence) + 1 > MAX_CHARS:
            parts.append(current.strip())
            current = ""
        current += sentence + " "
    if current.strip():
        parts.append(current.strip())
    return parts


def chunk_pages(pages: list[dict], doc_id: str) -> list[dict]:
    chunks: list[dict] = []
    buffer: list[dict] = []
    section = "Introdução"
    buffer_section = section

    def flush() -> None:
        nonlocal buffer
        if not buffer:
            return
        text = "\n".join(p["text"] for p in buffer).strip()
        if text:
            for piece in _split_long(text) if len(text) > MAX_CHARS * 1.3 else [text]:
                chunks.append(
                    {
                        "doc": doc_id,
                        "section": buffer_section,
                        "page_start": buffer[0]["page"],
                        "page_end": buffer[-1]["page"],
                        "text": piece,
                    }
                )
        buffer = []

    for page in pages:
        text = page["text"]
        # A secção é detetada antes de descartar páginas curtas: as capas de
        # secção ("SESSÃO 6") têm pouquíssimo texto.
        new_section = _section_label(text) if text else None
        if new_section:
            flush()
            section = new_section
            buffer_section = section
        if len(text) < 15 and not new_section:  # página só com imagem/ícones
            continue
        size = sum(len(p["text"]) for p in buffer)
        if buffer and size + len(text) > MAX_CHARS and size >= MIN_CHARS:
            flush()
            buffer_section = section
        if not buffer:
            buffer_section = section
        buffer.append(page)
    flush()

    for n, chunk in enumerate(chunks, start=1):
        chunk["id"] = f"{doc_id}-{n:03d}"
        chunk["hash"] = hashlib.sha1(chunk["text"].encode("utf-8")).hexdigest()[:12]
    return chunks
