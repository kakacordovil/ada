"""Extração e limpeza de texto de PDFs, preservando o número de página."""
from __future__ import annotations

import re
import unicodedata
from pathlib import Path

from pypdf import PdfReader

# Glifos de ícones/marcadores que aparecem como lixo na extração de slides.
_JUNK_CHARS = re.compile("[■▪●-�​­]")


def clean_text(raw: str) -> str:
    """Normaliza Unicode, remove glifos de ícones e colapsa espaços."""
    text = unicodedata.normalize("NFC", raw)
    text = _JUNK_CHARS.sub(" ", text)
    text = text.replace("\r", "\n")
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in text.split("\n")]
    lines = [ln for ln in lines if ln]
    return "\n".join(lines)


def extract_pdf(path: Path) -> list[dict]:
    """Devolve [{page, text}] (páginas a partir de 1). Páginas sem texto ficam com ''."""
    reader = PdfReader(str(path))
    pages: list[dict] = []
    for index, page in enumerate(reader.pages, start=1):
        try:
            raw = page.extract_text() or ""
        except Exception as exc:  # PDF malformado: não bloquear o resto
            print(f"  aviso: página {index} de {path.name} ilegível ({exc})")
            raw = ""
        pages.append({"page": index, "text": clean_text(raw)})
    return pages


if __name__ == "__main__":
    import sys

    for p in sys.argv[1:]:
        result = extract_pdf(Path(p))
        empty = [x["page"] for x in result if len(x["text"]) < 15]
        print(f"{p}: {len(result)} páginas; sem texto útil: {empty}")
