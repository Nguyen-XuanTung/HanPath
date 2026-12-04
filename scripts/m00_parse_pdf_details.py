#!/usr/bin/env python3
"""
Parse exact HSK 3.0 (Nov 2025) character recognition lists, handwriting lists,
grammar syllabus items, topics, and tasks from .cache/raw-sources/新版HSK考试大纲1219.pdf.
Outputs .cache/raw-sources/hsk30_official_extracted.json.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import pymupdf

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / ".cache" / "raw-sources"
PDF_PATH = CACHE_DIR / "新版HSK考试大纲1219.pdf"
OUT_PATH = CACHE_DIR / "hsk30_official_extracted.json"


def clean_watermark(text: str) -> str:
    # Remove floating watermark fragments "汉考国际" / single stray "汉" / "际" / page numbers
    lines = []
    for raw in text.splitlines():
        s = raw.strip()
        if not s:
            continue
        if s in {"汉考国际", "汉", "考", "国", "际"}:
            continue
        if re.fullmatch(r"\d{1,3}", s):
            continue
        lines.append(s)
    return "\n".join(lines)


def is_cjk_char(ch: str) -> bool:
    cp = ord(ch)
    return (
        0x4E00 <= cp <= 0x9FFF
        or 0x3400 <= cp <= 0x4DBF
        or 0xF900 <= cp <= 0xFAFF
    )


def main() -> None:
    doc = pymupdf.open(PDF_PATH)
    # Print pages 2-3 TOC completely and find exact physical page boundaries for Hanzi & Grammar
    toc_pages = [clean_watermark(doc[i].get_text("text")) for i in (1, 2)]

    # Scan pages 348 to 406 (1-indexed: 349..406) headers
    tail_headers: list[dict[str, Any]] = []
    for pno in range(345, len(doc)):
        txt = clean_watermark(doc[pno].get_text("text"))
        first_lines = txt.splitlines()[:6]
        tail_headers.append({"pdf_page": pno + 1, "head": first_lines})

    # Extract full text of pages 354..406 into structured buckets
    hanzi_pages: dict[int, str] = {}
    for pno in range(352, len(doc)):
        hanzi_pages[pno + 1] = clean_watermark(doc[pno].get_text("text"))

    # Also extract Topics (printed 55..75 -> pdf pages ~58..78)
    topics_pages: dict[int, str] = {}
    for pno in range(57, 79):
        topics_pages[pno + 1] = clean_watermark(doc[pno].get_text("text"))

    result = {
        "toc_text": toc_pages,
        "tail_headers": tail_headers,
        "hanzi_and_grammar_pages": hanzi_pages,
        "topics_pages": topics_pages,
    }
    OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {OUT_PATH} ({OUT_PATH.stat().st_size:,} bytes)")
    print("TOC pages:\n" + "\n---\n".join(toc_pages))
    print("\nTail headers:")
    for item in tail_headers:
        print(f"p.{item['pdf_page']}: {item['head'][:3]}")


if __name__ == "__main__":
    main()
