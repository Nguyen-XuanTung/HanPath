#!/usr/bin/env python3
"""
M00: Extract exact official HSK 3.0 (Nov 2025) Recognition Hanzi, Writing Hanzi,
Grammar Syllabus items, Topics, and Tasks directly from 新版HSK考试大纲1219.pdf.
Outputs structured reference JSON in .cache/raw-sources/official_hsk30_parsed.json.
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
OUT_PATH = CACHE_DIR / "official_hsk30_parsed.json"


def is_hanzi(ch: str) -> bool:
    cp = ord(ch)
    return (
        0x4E00 <= cp <= 0x9FFF
        or 0x3400 <= cp <= 0x4DBF
        or 0x20000 <= cp <= 0x2A6DF
        or 0xF900 <= cp <= 0xFAFF
    )


def strip_watermark_blocks(page: pymupdf.Page) -> list[dict[str, Any]]:
    # Get words with coordinates to cleanly skip diagonal/large watermark text or footer page nums
    words = page.get_text("words")  # (x0, y0, x1, y1, word, block_no, line_no, word_no)
    clean = []
    page_h = page.rect.height
    for x0, y0, x1, y1, w, bno, lno, wno in words:
        s = w.strip()
        if not s:
            continue
        if s in {"汉考国际", "汉", "考", "国", "际"} and (x1 - x0 > 22 or y1 - y0 > 22):
            continue
        # Bottom footer page number
        if y0 > page_h - 55 and re.fullmatch(r"\d{1,3}", s):
            continue
        clean.append({"x0": x0, "y0": y0, "x1": x1, "y1": y1, "text": s, "b": bno, "l": lno})
    return clean


def extract_numbered_hanzi_range(doc: pymupdf.Document, start_pdf_page: int, end_pdf_page: int) -> list[dict[str, Any]]:
    """Extract '1. 爱' or '169.四' items from multi-column Hanzi pages."""
    items: list[dict[str, Any]] = []
    full_tokens: list[str] = []
    for pno in range(start_pdf_page - 1, end_pdf_page):
        txt = doc[pno].get_text("text")
        for line in txt.splitlines():
            s = line.strip()
            if not s or s in {"汉考国际", "汉", "考", "国", "际"}:
                continue
            if s.startswith("HSK（") or re.fullmatch(r"\d{1,3}", s):
                continue
            full_tokens.append(s)

    joined = " ".join(full_tokens)
    # Match patterns like "1. 爱" or "169.四" or "12. 爸（ba）"
    matches = re.findall(r"(\d+)\s*\.\s*([^\d\s\.]+)", joined)
    seen_nums: set[int] = set()
    for num_str, raw_val in matches:
        num = int(num_str)
        if num in seen_nums:
            continue
        # First CJK character in raw_val
        chars = [c for c in raw_val if is_hanzi(c)]
        if not chars:
            continue
        seen_nums.add(num)
        items.append({"index": num, "char": chars[0], "raw": raw_val, "page_range": f"{start_pdf_page}-{end_pdf_page}"})
    items.sort(key=lambda x: x["index"])
    return items


def extract_grammar_pages(doc: pymupdf.Document, start_pdf_page: int, end_pdf_page: int, level: int) -> list[dict[str, Any]]:
    """Extract grammar rows from table pages using PyMuPDF find_tables() or text fallback."""
    rows: list[dict[str, Any]] = []
    for pno in range(start_pdf_page - 1, end_pdf_page):
        page = doc[pno]
        try:
            tabs = page.find_tables()
            if tabs and tabs.tables:
                for tab in tabs.tables:
                    extracted = tab.extract()
                    for r in extracted:
                        cells = [re.sub(r"\s+", " ", (c or "")).strip() for c in r]
                        # Clean watermark artifacts inside cells
                        cells = [c.replace("汉考国际", "").strip() for c in cells]
                        if not any(cells):
                            continue
                        if cells[0] == "类别" or "类别名称" in cells:
                            continue
                        rows.append({"level": level, "pdf_page": pno + 1, "cells": cells})
        except Exception as exc:
            print(f"Table parse fallback on p.{pno + 1}: {exc}")
    return rows


def extract_topics_by_level(doc: pymupdf.Document) -> dict[str, list[str]]:
    # Topics pages: pdf pages 59..75 (printed 56..72)
    level_pages = {
        "1": (59, 60),
        "2": (61, 62),
        "3": (63, 65),
        "4": (66, 68),
        "5": (69, 71),
        "6": (72, 74),
    }
    topics: dict[str, list[str]] = {}
    for lv, (sp, ep) in level_pages.items():
        lines: list[str] = []
        for pno in range(sp - 1, ep):
            for raw in doc[pno].get_text("text").splitlines():
                s = raw.strip()
                if not s or s in {"汉考国际", "汉", "考", "国", "际"} or re.fullmatch(r"\d{1,3}", s):
                    continue
                lines.append(s)
        topics[lv] = lines
    return topics


def main() -> None:
    doc = pymupdf.open(PDF_PATH)

    # Exact physical page ranges from our tail_headers output:
    # Recognition Hanzi:
    # L1: 356..357
    # L2: 358..358
    # L3: 359..360
    # L4: 361..363
    # L5: 364..366
    # L6: 367..369
    rec_ranges = {
        "1": (356, 357),
        "2": (358, 358),
        "3": (359, 360),
        "4": (361, 363),
        "5": (364, 366),
        "6": (367, 369),
    }
    recognition: dict[str, list[dict[str, Any]]] = {}
    cum_rec = 0
    for lv, (sp, ep) in rec_ranges.items():
        items = extract_numbered_hanzi_range(doc, sp, ep)
        recognition[lv] = items
        cum_rec += len(items)
        print(f"[recognition] HSK {lv}: +{len(items)} chars (cum={cum_rec})")

    # Writing Hanzi:
    # L1-2: 377..377
    # L3: 378..378
    # L4: 379..379
    # L5: 380..380
    # L6: 381..381
    write_ranges = {
        "2": (377, 377),
        "3": (378, 378),
        "4": (379, 379),
        "5": (380, 380),
        "6": (381, 381),
    }
    writing: dict[str, list[dict[str, Any]]] = {"1": []}
    cum_write = 0
    for lv, (sp, ep) in write_ranges.items():
        items = extract_numbered_hanzi_range(doc, sp, ep)
        writing[lv] = items
        cum_write += len(items)
        print(f"[writing] HSK {lv}: +{len(items)} chars (cum={cum_write})")

    # Grammar tables:
    # L1: 386..388
    # L2: 389..391
    # L3: 392..394
    # L4: 395..397
    # L5: 398..400
    # L6: 401..402
    gram_ranges = {
        1: (386, 388),
        2: (389, 391),
        3: (392, 394),
        4: (395, 397),
        5: (398, 400),
        6: (401, 402),
    }
    grammar: dict[str, list[dict[str, Any]]] = {}
    total_gram_rows = 0
    for lv, (sp, ep) in gram_ranges.items():
        rows = extract_grammar_pages(doc, sp, ep, lv)
        grammar[str(lv)] = rows
        total_gram_rows += len(rows)
        print(f"[grammar] HSK {lv}: {len(rows)} extracted rows")

    topics = extract_topics_by_level(doc)

    out = {
        "source_pdf": "新版HSK考试大纲1219.pdf",
        "recognition_hanzi": recognition,
        "writing_hanzi": writing,
        "grammar_rows": grammar,
        "topics_lines": topics,
    }
    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {OUT_PATH} ({OUT_PATH.stat().st_size:,} bytes), total_gram_rows={total_gram_rows}")


if __name__ == "__main__":
    main()
